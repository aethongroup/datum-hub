'use strict';
const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');
const FeedCore = require('./ui/feed-core.js');

const REGISTRY_URL = 'https://raw.githubusercontent.com/aethongroup/aethon-desktop/main/datum-hub/fleet.json';
const API = 'https://api.github.com/repos';
const MAX_PAGES = 6;

// The identity document the package ships (desktop-identity.mjs writes it before electron-builder packs
// the tree). A missing document is not an error here: a tree run from source has none, and the caller
// says which source it read the identity from so a reader is never guessing.
function readIdentity() {
  const candidates = [
    path.join(__dirname, 'ui', 'build-identity.json'),
    process.resourcesPath ? path.join(process.resourcesPath, 'app', 'ui', 'build-identity.json') : null
  ].filter(Boolean);
  for (const p of candidates) {
    try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { /* next candidate */ }
  }
  return null;
}
const MEM_TTL = 60 * 1000;

let win = null;
let webWin = null;
let feedCache = null;
let httpCache = null;
let rateNote = null;

const statePath = () => path.join(app.getPath('userData'), 'hub-state.json');
const cachePath = () => path.join(app.getPath('userData'), 'feed-http-cache.json');
// The last complete read, kept on disk: the day the network is not there, this is the truest
// thing the machine knows, and it carries the time it was taken.
const lastGoodPath = () => path.join(app.getPath('userData'), 'feed-last-good.json');

function readState() {
  try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return { installed: {} }; }
}
function writeState(s) {
  try { fs.mkdirSync(path.dirname(statePath()), { recursive: true }); fs.writeFileSync(statePath(), JSON.stringify(s, null, 2)); } catch (e) { console.error('state write failed', e); }
}
function bundledRegistry() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, 'fleet.json'), 'utf8'));
}
function loadHttpCache() {
  if (httpCache) return httpCache;
  try { httpCache = JSON.parse(fs.readFileSync(cachePath(), 'utf8')); } catch { httpCache = {}; }
  // Bodies cached before the hub kept a time per read carry none. The cache file's own last write is
  // when those bodies were last refreshed, so that is the age they get - an entry with no time at all
  // would put the bare number back on the panel, which is the thing this change exists to stop.
  let fallbackAt = null;
  try { fallbackAt = Math.round(fs.statSync(cachePath()).mtimeMs) || null; } catch (e) { fallbackAt = null; }
  if (fallbackAt) {
    for (const k of Object.keys(httpCache)) {
      if (httpCache[k] && !httpCache[k].at) httpCache[k].at = fallbackAt;
    }
  }
  return httpCache;
}
function saveHttpCache() {
  try { fs.mkdirSync(path.dirname(cachePath()), { recursive: true }); fs.writeFileSync(cachePath(), JSON.stringify(httpCache)); } catch (e) { /* cache is best effort */ }
}

// Conditional requests: a 304 is not charged against GitHub's hourly limit, so the
// hub can refresh on every open without burning the quota.
//
// The same request, but it also says whether the answer came off this machine's disk rather than the
// wire. A cached body served after a refusal is a real reading of a real feed - it is just older than
// now, and the panel has to be able to say how old. Without this the hub printed a bare number after
// a 403, which reads as "this is what is true now" (measured 2026-12-17: phone 10 / computer 9 with
// no date beside them, while GitHub refused every request this machine made).
async function getJsonMeta(url) {
  const cache = loadHttpCache();
  const hit = cache[url];
  const headers = { 'User-Agent': 'datum-hub', Accept: 'application/vnd.github+json' };
  if (hit && hit.etag) headers['If-None-Match'] = hit.etag;
  const res = await fetch(url, { headers });
  const remaining = res.headers.get('x-ratelimit-remaining');
  if (remaining != null) rateNote = Number(remaining);
  if (res.status === 304 && hit) return { body: hit.body, at: hit.at || null, stale: false };
  if ((res.status === 403 || res.status === 429) && hit) {
    return { body: hit.body, at: hit.at || null, stale: true, why: 'HTTP ' + res.status };
  }
  if (!res.ok) throw new Error('HTTP ' + res.status + ' from ' + url);
  const body = await res.json();
  cache[url] = { etag: res.headers.get('etag'), body, at: Date.now() };
  httpCache = cache; saveHttpCache();
  return { body, at: Date.now(), stale: false };
}

async function getJson(url) { return (await getJsonMeta(url)).body; }

const platformOf = FeedCore.platformOf;
const versionOf = FeedCore.versionOf;

async function loadRegistry() {
  try {
    const remote = await getJson(REGISTRY_URL);
    if (remote && Array.isArray(remote.products) && remote.products.length) return { registry: remote, from: 'remote' };
  } catch (e) { /* bundled copy below */ }
  return { registry: bundledRegistry(), from: 'bundled' };
}

async function loadFeed(force) {
  if (!force && feedCache && Date.now() - feedCache.at < MEM_TTL) return feedCache.data;
  const { registry, from } = await loadRegistry();
  const errors = [];
  const stale = [];
  const byRepo = {};
  for (const repo of registry.sources || []) {
    const list = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      let got;
      try { got = await getJsonMeta(`${API}/${repo}/releases?per_page=100&page=${page}`); }
      catch (e) { errors.push({ source: repo, message: String(e.message || e) }); break; }
      const data = got.body;
      if (got.stale) stale.push({ source: repo, at: got.at, why: got.why });
      if (!Array.isArray(data) || data.length === 0) break;
      for (const r of data) list.push({ ...r, repo });
      if (data.length < 100) break;
    }
    byRepo[repo] = list;
  }
  // One copy of the rules, shared with the phone build: ui/feed-core.js.
  const computed = FeedCore.computeProducts(registry, byRepo);
  const products = computed.products;
  const all = computed.all;
  const split = FeedCore.splitUnplaced(registry, all, computed.placed);
  const unplaced = split.unplaced;
  const excluded = split.excluded;

  const hubNewest = all.filter(r => String(r.tag_name || '').startsWith('hub-'))
    .sort((a, b) => ((a.published_at || '') < (b.published_at || '') ? 1 : -1))[0] || null;

  // A count is only as current as the oldest source behind it, so that is the time to show.
  let staleAt = null;
  for (const s of stale) if (s.at && (!staleAt || s.at < staleAt)) staleAt = s.at;

  const data = {
    products, unplaced, excluded, errors, stale, registryFrom: from,
    fetchedAt: new Date().toISOString(),
    staleAt: staleAt ? new Date(staleAt).toISOString() : null,
    remaining: rateNote,
    hub: { version: app.getVersion(), newest: hubNewest ? versionOf(hubNewest) : null, tag: hubNewest ? hubNewest.tag_name : null }
  };
  // A complete, fresh read is the one worth keeping for a day the network is not there.
  if (!errors.length && !stale.length) {
    try {
      fs.mkdirSync(path.dirname(lastGoodPath()), { recursive: true });
      fs.writeFileSync(lastGoodPath(), JSON.stringify({ at: data.fetchedAt, data }));
    } catch (e) { /* keeping it is best effort; the feed still works without it */ }
  }
  // Nothing could be read and nothing is on disk from this session: the last complete read is still
  // the truest thing this machine knows, and it goes out with the time it was taken.
  if (errors.length && !products.some(p => p.newest)) {
    try {
      const lg = JSON.parse(fs.readFileSync(lastGoodPath(), 'utf8'));
      if (lg && lg.data) {
        const kept = { ...lg.data, errors, stale: [], staleAt: lg.at || null };
        feedCache = { at: Date.now(), data: kept };
        return kept;
      }
    } catch (e) { /* nothing kept: the panel will say it could not read */ }
  }
  feedCache = { at: Date.now(), data };
  return data;
}

async function newestHubBuild(platform) {
  const feed = await loadFeed(false);
  const repo = 'aethongroup/aethon-desktop';
  const list = [];
  for (let page = 1; page <= 2; page++) {
    let data;
    try { data = await getJson(`${API}/${repo}/releases?per_page=100&page=${page}`); } catch (e) { break; }
    if (!Array.isArray(data) || !data.length) break;
    for (const r of data) if (String(r.tag_name || '').startsWith('hub-')) list.push(r);
  }
  const cands = [];
  for (const r of list) for (const a of r.assets || []) if (platformOf(a.name) === platform) cands.push({ version: versionOf(r), asset: a.name, size: a.size, url: a.browser_download_url, published_at: r.published_at });
  cands.sort((a, b) => (a.published_at < b.published_at ? 1 : -1));
  return cands[0] || null;
}

// Where a product's real program is, asked of the machine rather than of our own memory.
//
// This used to answer from statePath() alone, which only installBuild ever wrote - so a program installed from
// the release page, from a package manager, or by an older hub was invisible and its card could only open the
// website. resolve.mjs reads the operating system's own records; the state file stays only as one more
// candidate, and only when the file it names is still there.
async function probeInstalled(productId) {
  const product = (await loadFeed(false)).products.find(p => p.id === productId) || { id: productId, name: productId };
  const opts = { platform: process.platform };
  try {
    if (process.platform === 'win32') {
      const query = hive => {
        try { return execFileSync('reg', ['query', hive, '/s'], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }); }
        catch { return ''; }   // a hive with nothing under it exits non-zero, which is not an error here
      };
      opts.hives = [query('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall'),
                    query('HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall')];
      opts.root = 'C:\\';
    } else if (process.platform === 'darwin') {
      opts.applicationDirs = ['Applications'];
    } else {
      opts.desktopDirs = ['/usr/share/applications', '/usr/local/share/applications'];
      opts.appImageDirs = ['Applications'];
      opts.home = os.homedir();
    }
    const { resolveInstalled } = await import('./resolve.mjs');
    const answer = resolveInstalled(product, opts);
    // Our own record is a candidate, not the truth: it counts only while the file it names exists.
    const rec = (readState().installed || {})[productId];
    if (!answer.installed && rec && rec.path && fs.existsSync(rec.path)) {
      return { installed: true, version: rec.version || null, path: rec.path, pathSource: 'hub-record', versionSource: 'hub-record',
               searched: answer.searched, at: rec.at || null };
    }
    return answer;
  } catch (e) {
    return { installed: false, error: String((e && e.message) || e), searched: [] };
  }
}

async function download(url, filename, onProgress) {
  const res = await fetch(url, { headers: { 'User-Agent': 'datum-hub' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const total = Number(res.headers.get('content-length') || 0);
  const dir = path.join(os.homedir(), 'Downloads');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, filename);
  const chunks = [];
  let got = 0;
  for await (const chunk of res.body) {
    chunks.push(chunk); got += chunk.length;
    if (onProgress) onProgress({ got, total });
  }
  fs.writeFileSync(out, Buffer.concat(chunks));
  return out;
}

async function installBuild(evt, productId, platform) {
  const feed = await loadFeed(false);
  if (productId === 'hub') {
    const b = await newestHubBuild(platform);
    if (!b) throw new Error('no ' + platform + ' build of the hub yet');
    const send = payload => { try { evt.sender.send('install:progress', payload); } catch { /* window gone */ } };
    send({ productId, phase: 'downloading', version: b.version, got: 0, total: b.size || 0 });
    const file = await download(b.url, b.asset, ({ got, total }) => send({ productId, phase: 'downloading', version: b.version, got, total }));
    send({ productId, phase: 'downloaded', version: b.version, file });
    if (file.toLowerCase().endsWith('.appimage')) {
      fs.chmodSync(file, 0o755);
      spawn(file, [], { detached: true, stdio: 'ignore' }).unref();
      setTimeout(() => app.quit(), 1200);
      return { ok: true, installed: false, version: b.version, path: file, note: 'new hub started' };
    }
    /* THE HANDOFF HAS TO BE ABLE TO FAIL. Until 2026-12-17 this spawned the installer with an EMPTY argv -
     * no /S - and detached and unref'd it, so what ran was the interactive wizard: on a runner with nobody
     * to click, the install never completed, the app had already quit, and the machine still reported the old
     * version while this returned ok:true. The proof run's log reads "handoff installer started, quitting" and
     * then "version before '1.1.11', version after '1.1.11'". /S and nothing else: a custom install directory
     * would need /D, and /D's quoting differs between electron-builder 26.12.0 and earlier, so the flag we do
     * not need is the flag that cannot be parsed two ways. The exit code is waited for, and success is only
     * reported when the installed version on disk actually reads the new one. */
    /* /S, DETACHED, AND NO WAIT. The 2026-12-17 fix made two changes at once and only one was needed: /S
     * removed the wizard, and the await deadlocked the update. An NSIS installer run over a running copy of
     * the app it is replacing waits for that copy to close, so an app that awaits the installer's exit waits
     * for a process that is waiting for it - each holding the door. The app cannot be the one holding it:
     * the app quitting is what the installer is waiting for. So the handoff starts the installer and lets
     * this process go. The landing is proved afterwards by reading the version out of the installed artifact
     * (tools/installed-version.mjs), which is the only statement about the file that is worth anything. */
    spawn(file, ['/S'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 1200);
    return { ok: true, installed: false, manual: true, version: b.version, path: file,
             note: 'installer started with /S; the hub is quitting so it can replace these files' };
  }
  const p = feed.products.find(x => x.id === productId);
  if (!p) throw new Error('unknown product ' + productId);
  const b = p.builds[platform];
  if (!b) throw new Error('no ' + platform + ' build for ' + p.name);
  const send = payload => { try { evt.sender.send('install:progress', payload); } catch { /* window gone */ } };
  send({ productId, phase: 'downloading', version: b.version, got: 0, total: b.size || 0 });
  const file = await download(b.url, b.asset, ({ got, total }) => send({ productId, phase: 'downloading', version: b.version, got, total }));
  send({ productId, phase: 'downloaded', version: b.version, file });

  const st = readState();
  st.installed = st.installed || {};
  const lower = file.toLowerCase();
  if (lower.endsWith('.appimage')) {
    const apps = path.join(os.homedir(), 'Applications');
    fs.mkdirSync(apps, { recursive: true });
    const dest = path.join(apps, path.basename(file).replace(/\s+/g, '-'));
    fs.copyFileSync(file, dest);
    fs.chmodSync(dest, 0o755);
    st.installed[productId] = { version: b.version, path: dest, at: new Date().toISOString(), platform };
    writeState(st);
    send({ productId, phase: 'installed', version: b.version, file: dest });
    return { ok: true, installed: true, version: b.version, path: dest };
  }
  if (lower.endsWith('.deb') || lower.endsWith('.rpm')) {
    spawn('xdg-open', [file], { detached: true, stdio: 'ignore' }).unref();
    send({ productId, phase: 'handed-off', version: b.version, file });
    return { ok: true, installed: false, version: b.version, path: file, note: 'opened in the system installer' };
  }
  if (lower.endsWith('.exe') || lower.endsWith('.msi')) {
    /* NOT RECORDED AS INSTALLED, AND NOT RECORDED AS THE PROGRAM.
     * Until 2026-12-17 this stored `path: file`, and `file` is the downloaded installer in ~/Downloads - so the
     * card grew a Run button that relaunched the installer, wizard and all. A Run button that opens an installer
     * is worse than no Run button, because it looks like it worked. The installer is started, the handoff is
     * remembered as a handoff, and whether the program exists afterwards is the resolver's question - it reads
     * the registry, which is the only record that knows. */
    spawn(file, ['/S'], { detached: true, stdio: 'ignore' }).unref();
    st.handoffs = st.handoffs || {};
    st.handoffs[productId] = { version: b.version, installer: file, at: new Date().toISOString(), platform, watched: false };
    writeState(st);
    send({ productId, phase: 'handed-off', version: b.version, file });
    return { ok: true, installed: false, version: b.version, path: file, note: 'installer started; the program is looked up on the machine afterwards' };
  }
  if (lower.endsWith('.dmg')) {
    spawn('open', [file], { detached: true, stdio: 'ignore' }).unref();
    send({ productId, phase: 'handed-off', version: b.version, file });
    return { ok: true, installed: false, version: b.version, path: file, note: 'disk image opened' };
  }
  if (lower.endsWith('.apk')) {
    send({ productId, phase: 'saved', version: b.version, file });
    return { ok: true, installed: false, version: b.version, path: file, note: 'APK saved; install it on the phone' };
  }
  send({ productId, phase: 'saved', version: b.version, file });
  return { ok: true, installed: false, version: b.version, path: file };
}

// Run the installed build and watch it long enough to know it really started. A hub that
// silently launches yesterday's (or a broken) build is worse than one that says why it did not open.
function runInstalled(productId) {
  const rec = (readState().installed || {})[productId];
  if (!rec || !rec.path || !fs.existsSync(rec.path)) throw new Error('not installed');
  const child = spawn(rec.path, [], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', d => { if (stderr.length < 4000) stderr += d.toString(); });
  let exited = null;
  child.on('exit', code => { exited = code; });
  return new Promise(resolve => {
    setTimeout(() => {
      if (exited !== null && exited !== 0) {
        resolve({ ok: false, error: 'exited with code ' + exited + (stderr ? ': ' + stderr.trim().split('\n').slice(-3).join(' / ') : '') });
        return;
      }
      child.unref();
      if (win) win.minimize();
      resolve({ ok: true, path: rec.path, version: rec.version, pid: child.pid });
    }, 2500);
  });
}

function openWeb(productId, url) {
  if (!url) throw new Error('no web build');
  if (webWin) { webWin.close(); webWin = null; }
  const ses = session.fromPartition('datum-hub-web');
  ses.clearCache().catch(() => {});
  ses.webRequest.onBeforeSendHeaders((details, cb) => {
    details.requestHeaders['Cache-Control'] = 'no-cache';
    details.requestHeaders['Pragma'] = 'no-cache';
    cb({ requestHeaders: details.requestHeaders });
  });
  webWin = new BrowserWindow({
    fullscreen: true, frame: false, backgroundColor: '#000000',
    webPreferences: { partition: 'datum-hub-web', preload: path.join(__dirname, 'webbar-preload.js'), contextIsolation: true }
  });
  webWin.loadURL(url + (url.includes('?') ? '&' : '?') + 'datum_hub=' + Date.now());
  webWin.on('closed', () => { webWin = null; if (win) win.show(); });
  if (win) win.hide();
  return { ok: true };
}

function createWindow() {
  win = new BrowserWindow({
    fullscreen: true, frame: false, show: false, backgroundColor: '#08090c', title: 'DATUM',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
}

app.whenReady().then(() => {
  ipcMain.handle('feed:load', async (_e, force) => {
    try { return { ok: true, data: await loadFeed(!!force) }; }
    catch (e) { return { ok: false, error: String(e.message || e) }; }
  });
  ipcMain.handle('product:state', (_e, id) => probeInstalled(id));
  ipcMain.handle('product:run', async (_e, id) => {
    try { return await runInstalled(id); } catch (e) { return { ok: false, error: String(e.message || e) }; }
  });
  ipcMain.handle('product:install', async (e, id, platform) => { try { return await installBuild(e, id, platform); } catch (err) { return { ok: false, error: String(err.message || err) }; } });
  ipcMain.handle('product:web', (_e, id, url) => { try { return openWeb(id, url); } catch (e) { return { ok: false, error: String(e.message || e) }; } });
  ipcMain.on('web:back', () => { if (webWin) webWin.close(); });
  ipcMain.handle('hub:quit', () => app.quit());
  ipcMain.handle('hub:fullscreen', () => { if (win) win.setFullScreen(true); });
  // What this build is, read from the document the package carries.
  //
  // BUILD_ID in the build process's environment was the only source, and an installed app is not started
  // by the workflow that built it: the installed 1.1.21 wrote "start DATUM hub 1.1.21 build unlabelled on
  // linux-x64" into its own log, and the panel dropped the build row because there was nothing true to
  // put in it. The document is inside the package, so it is there whether or not anything set a variable,
  // and it names the source tree and the workflow separately because they are never the same fact.
  const identity = readIdentity();
  ipcMain.handle('hub:appinfo', () => ({
    platform: process.platform === 'darwin' ? 'macos' : process.platform,
    appId: 'group.datum.hub',
    version: app.getVersion(),
    build: (identity && identity.build) || process.env.BUILD_ID || null,
    source: (identity && identity.commit) || null,
    publisher: (identity && identity.publisher_commit) || null,
    runId: (identity && identity.runId) || null,
    builtAt: (identity && identity.builtAt) || null,
    identityFrom: identity ? 'package' : (process.env.BUILD_ID ? 'environment' : null)
  }));
  createWindow();
  // The catalogue is redrawn from the machine whenever the hub comes back to the front. A program can be
  // installed, updated or removed while the hub is in the background, and a card that keeps saying what it said
  // before is the same lie the state file told, with a shorter life.
  win.on('focus', () => { try { win.webContents.send('hub:focus'); } catch { /* window closing */ } });
  // In-app updates, the same shape every desktop product here uses: check the shared version route,
  // require the checksum, then hand off. The module reports and this process decides; it never
  // applies on its own. Copied from cortex/desk-src/updater.cjs rather than written again, because
  // six products once grew six updaters and four of them could not say what they had done.
  const updater = require('./updater.cjs');
  updater.installUpdater({ app, ipcMain, getWindow: () => win });
  try { updater.logStartup(app, app.getVersion(), process.platform + '-' + process.arch, identity && identity.build); } catch (e) {}
  // Ask on launch, then on a schedule while the app is open. Without this the hub never learns about a
  // new build unless someone opens the info panel, and "runs its latest live build without him pressing
  // update anywhere" is not true. Every stage goes to update.log, so a proof can name the stage it reached.
  try { updater.startAutoCheck({ app, getWindow: () => win, everyMinutes: 30, firstDelayMs: 8000 }); } catch (e) {}
  // Test hook: run the real check in the real app process, print what it reports, exit.
  if (process.env.AETHON_UPDATE_SELFTEST) {
    const fake = process.env.AETHON_UPDATE_SELFTEST === '1' ? null : process.env.AETHON_UPDATE_SELFTEST;
    updater.updateCheck(fake ? { getVersion: () => fake } : app).then(v => {
      console.log('update-selftest ' + JSON.stringify(v));
      setTimeout(() => app.exit(0), 300);
    }).catch(e => { console.log('update-selftest error ' + String(e && e.message)); app.exit(1); });
  }
  if (process.argv.includes('--shot')) shotMode();
  if (process.argv.includes('--selftest')) selftest();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

// End-to-end check of the install and run path against the real releases, not a stub.
async function selftest() {
  const out = [];
  const stub = { sender: { send: () => {} } };
  try {
    const feed = await loadFeed(true);
    const p = feed.products.find(x => x.id === 'ferry');
    for (const plat of ['android', 'linux']) {
      const b = p && p.builds[plat];
      if (!b) { out.push({ plat, skipped: 'no build' }); continue; }
      const t0 = Date.now();
      const r = await installBuild(stub, 'ferry', plat);
      let magic = null, size = null;
      if (r.path && fs.existsSync(r.path)) {
        const buf = fs.readFileSync(r.path).subarray(0, 4);
        magic = buf.toString('hex');
        size = fs.statSync(r.path).size;
      }
      out.push({ plat, expected: b.version, ok: r.ok, installed: !!r.installed, path: r.path, magic, size, note: r.note || null, ms: Date.now() - t0 });
    }
    const run = await runInstalled('ferry');
    let alive = false;
    if (run.ok) { try { process.kill(run.pid, 0); alive = true; } catch (e) { alive = false; } }
    out.push({ run, processAlive: alive });
    if (alive) { try { process.kill(run.pid, 'SIGKILL'); } catch (e) {} }
    out.push({ installedState: await probeInstalled('ferry') });
  } catch (e) {
    out.push({ fatal: String(e.message || e) });
  }
  console.log('SELFTEST ' + JSON.stringify(out, null, 2));
  app.quit();
}

// Screenshot pass: draws the running app, not a mockup, so a build can be checked before it ships.
async function shotMode() {
  const out = process.env.HUB_SHOT_DIR || path.join(os.tmpdir(), 'hub-shots');
  fs.mkdirSync(out, { recursive: true });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const snap = async (name) => {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(out, name + '.png'), img.toPNG());
    console.log('shot', name, img.getSize());
  };
  const mode = process.env.HUB_SHOT_MODE || 'all';
  win.webContents.once('did-finish-load', async () => {
    await wait(9000);
    try { fs.writeFileSync(path.join(out, 'feed.json'), JSON.stringify(feedCache ? feedCache.data : null, null, 2)); } catch {}
    if (mode === 'all') await snap('01-entry');
    await win.webContents.executeJavaScript("document.getElementById('pick-computer').click()");
    await wait(4000);
    await snap('02-computer');
    await win.webContents.executeJavaScript("document.getElementById('back').click(); document.getElementById('pick-mobile').click()");
    await wait(3500);
    await snap('03-mobile');
    if (mode === 'catalogue') { app.quit(); return; }
    await win.webContents.executeJavaScript("document.getElementById('lang').click()");
    await wait(1200);
    await snap('04-mobile-arabic');
    await win.webContents.executeJavaScript("document.getElementById('lang').click(); document.getElementById('back').click(); document.getElementById('pick-computer').click()");
    await wait(2500);
    await win.webContents.executeJavaScript("document.querySelector('button[data-act=\"web\"]').click()");
    await wait(9000);
    if (webWin) {
      const img2 = await webWin.webContents.capturePage();
      fs.writeFileSync(path.join(out, '05-web-quick-look.png'), img2.toPNG());
      console.log('shot 05-web-quick-look', img2.getSize());
    }
    app.quit();
  });
}

app.on('window-all-closed', () => app.quit());
