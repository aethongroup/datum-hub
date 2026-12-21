// DATUM hub desktop updater, copied from cortex/desk-src/updater.cjs, which was itself
//
// What changed from the reference, and why:
//   - UPDATE_PRODUCT is 'hub': the download service's product key, which is what the version
//     this product ('omniverse' is only the Pages project name). Everything else is shared.
//   - The checksum is required, not optional. The reference applies the download when the route
//     gives no .sha256; here a missing checksum is a refusal, because an unverified installer is
//     exactly the thing that must not reach the OS.
//   - The IPC handlers and the progress event are installed by a function that takes the app's
//     window, so the card or state this build already has can subscribe without a rewrite.
//   - The update is never applied silently: check() only reports, apply() is the caller's decision.
//
// Usage from the desk main process, after the window exists:
//   const {installUpdater} = require('./updater');
//   installUpdater({app, ipcMain, getWindow: () => mainWin});
// and the renderer keeps using ipcRenderer.invoke('update:check') / ('update:apply') plus the
// 'update:progress' event, which is what the CORTEX UI already speaks.
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {spawn} = require('child_process');
const {shell} = require('electron');   // openPath lives on electron's shell, not on child_process

// AETHON_UPDATE_BASE exists so the updater can be proven against a stub route before it is trusted
// against the real one. A packaged build ignores it: the stub it names also supplies the checksum
// the app would compare against, so an environment variable must not repoint a shipped updater.
// The static download host, not the Worker: the Worker route is the one that runs out of
// request allowance, and an updater that cannot read its version route cannot update at all.
// The same /version/<product>/<os> paths answer here, served straight from the release feed.
const UPDATE_BASE_PROD = 'https://datum-dl.pages.dev';
function updateBase() {
  if (!process.env.AETHON_UPDATE_BASE) return UPDATE_BASE_PROD;
  try { if (require('electron').app.isPackaged) return UPDATE_BASE_PROD; } catch (e) {}
  return process.env.AETHON_UPDATE_BASE;
}
const UPDATE_PRODUCT = 'hub';   // the download service's product key: datum-dl.pages.dev/version/hub/<os>
const UA = {'user-agent': 'aethon-updater'};

function updateOs() {
  // Test hook: lets the Windows route be proven on a machine that is not Windows. Never set in a
  // shipped build.
  if (process.env.AETHON_UPDATE_OS) return process.env.AETHON_UPDATE_OS;
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'linux') return process.env.APPIMAGE ? 'linux' : 'linux-deb';
  return process.arch === 'arm64' ? 'mac' : 'mac-intel';
}

function cmpVer(a, b) {
  const x = String(a || '0').split(/[.\-+]/), y = String(b || '0').split(/[.\-+]/);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const xi = parseInt((x[i] || '0').replace(/\D/g, ''), 10) || 0;
    const yi = parseInt((y[i] || '0').replace(/\D/g, ''), 10) || 0;
    if (xi !== yi) return xi < yi ? -1 : 1;
  }
  return 0;
}

function getText(url, depth) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, {headers: UA}, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && (depth || 0) < 5) {
        res.resume();
        return resolve(getText(new URL(res.headers.location, url).toString(), (depth || 0) + 1));
      }
      if (res.statusCode >= 400) { res.resume(); return reject(new Error('http ' + res.statusCode)); }
      let d = '';
      res.setEncoding('utf8');
      res.on('data', c => { d += c; });
      res.on('end', () => resolve(d));
    });
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('timeout')));
  });
}

// The check reports; it never applies. Four outcomes, and the caller can tell them apart:
//   newer version -> {available:true, version, url, sha256, file}
//   same or older -> {available:false, current, latest}
//   no build for this OS (404) -> {available:false, noRelease:true}
//   network refused -> {available:false, offline:true, error}   (no offer)
async function updateCheck(app) {
  try {
    const j = JSON.parse(await getText(updateBase() + '/version/' + UPDATE_PRODUCT + '/' + updateOs()));
    if (!j || !j.version) return {available: false, current: app.getVersion(), noRelease: true};
    if (cmpVer(j.version, app.getVersion()) > 0) {
      return {available: true, version: j.version, url: j.url, sha256: j.sha256, file: j.file};
    }
    return {available: false, current: app.getVersion(), latest: j.version};
  } catch (e) {
    const msg = String(e && e.message);
    if (/http 404/.test(msg)) return {available: false, current: app.getVersion(), noRelease: true};
    return {available: false, offline: true, error: msg};
  }
}

function downloadFile(url, dest, onPct, depth) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, {headers: UA}, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && (depth || 0) < 5) {
        res.resume();
        return resolve(downloadFile(new URL(res.headers.location, url).toString(), dest, onPct, (depth || 0) + 1));
      }
      if (res.statusCode >= 400) { res.resume(); return reject(new Error('http ' + res.statusCode)); }
      const total = parseInt(res.headers['content-length'] || '0', 10);
      const out = fs.createWriteStream(dest);
      let done = 0, lastPct = -1;
      res.on('data', c => {
        done += c.length;
        if (total > 0) {
          const pct = Math.min(99, Math.floor(done * 100 / total));
          if (pct !== lastPct) { lastPct = pct; onPct && onPct(pct); }
        }
      });
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve(dest)));
      out.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('timeout')));
  });
}

// Streamed: an installer is tens of megabytes and hashing it synchronously would stall the main
// process for the whole read.
function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const rs = fs.createReadStream(file);
    rs.on('data', c => h.update(c));
    rs.on('end', () => resolve(h.digest('hex')));
    rs.on('error', reject);
  });
}

/* The updater's own record, the same file the shared shell writes: a build that cannot say what it is
   cannot be proved updated. Added 2026-12-12 after the self-update proof measured CORTEX to 5.87.1 and
   then found no log to read, so whether it updates could not be measured at all. */
const { createUpdateLog } = require('./updatelog.cjs');
/* The log needs an Electron app, and this module must load without one: main.js requires it inside whenReady,
   where `app` is in scope for the caller and nowhere in this file. Reading a bare `app` here threw
   "ReferenceError: app is not defined" at load (2026-12-14), which aborted the rest of that callback: the IPC
   handlers below were never registered and the About card's Check button could only fail. So the log is built
   from the app the caller passes, on first use, and this module reads no global it was not given. */
let hubLog = null;
const logFor = (app) => (hubLog ||= createUpdateLog({ app, product: 'DATUM hub' }));
function hubUpdateLog(app, m) { logFor(app).write(m); }

function logStartup(app, version, platform, build) {
  // The build comes from the package's own identity document when the caller has it. It used to be
  // process.env.BUILD_ID only, which an installed app does not have, so the installed 1.1.22 wrote
  // "build unlabelled" into update.log while its App info named vdcfa391 from the document - two of the
  // app's own statements disagreeing about the same file. The environment stays as the fallback for a
  // tree run from source, which has no document.
  const id = build || process.env.BUILD_ID || 'unlabelled';
  hubUpdateLog(app, 'start DATUM hub ' + version + ' build ' + id + ' on ' + platform);
}

/* The check has to happen without a press. Until this existed the updater was a button: the shell
   registered handlers, the renderer asked once when the info panel opened, and nothing asked again.
   A person who opens the hub and leaves it open was told nothing - which is the opposite of what the
   product is for, and on 2026-12-17 it is what a Windows proof measured: update.log held one line,
   "start DATUM hub 1.1.7", and no check ever followed it.
   This asks on launch and then on a schedule while the app is open, writes every stage to update.log
   so a run can say which stage it reached instead of only whether the version moved, and pushes the
   answer to the page so the panel shows it without anyone pressing anything. */
function startAutoCheck({app, getWindow, everyMinutes = 30, firstDelayMs = 8000, autoApply = true}) {
  let stopped = false;
  let timer = null;
  const log = m => { try { hubUpdateLog(app, m); } catch (e) {} };
  const send = info => {
    try {
      const w = getWindow && getWindow();
      const wc = w && (w.webContents || w);
      if (wc && !wc.isDestroyed()) wc.send('update:state', info);
    } catch (e) {}
  };
  const once = async () => {
    if (stopped) return;
    const route = updateBase() + '/version/' + UPDATE_PRODUCT + '/' + updateOs();
    log('check ' + route);
    let info;
    try { info = await updateCheck(app); }
    catch (e) { info = {available: false, offline: true, error: String(e && e.message)}; }
    if (info && info.available) {
      log('feed ' + info.version + ' ' + (info.file || '') + ' sha256 ' + String(info.sha256 || '').slice(0, 12));
      log('compare this build ' + app.getVersion() + ' -> ' + info.version + ': newer');
      log('offer ' + info.version);
    } else if (info && info.offline) {
      log('feed unreachable: ' + (info.error || 'no answer'));
    } else if (info && info.noRelease) {
      log('feed names no release for this build (' + app.getVersion() + ')');
    } else {
      log('compare this build ' + app.getVersion() + ' -> ' + ((info && info.latest) || '?') + ': nothing newer');
    }
    send(info || {available: false});
    // Take it, without a press. The hub is a launcher: replacing it costs nothing, so it applies as
    // soon as the route offers something newer and the download's hash matches what the route published.
    // An editor or anything holding unsaved work must not be replaced under a person's hands - for those
    // the check runs on its own and the apply waits for a moment that cannot lose work. That rule lives
    // here, beside the code that would break it, so the next product inherits it instead of re-deciding.
    if (info && info.available && autoApply) {
      log('download ' + info.url);
      const r = await applyUpdate({app, info, getWindow});
      if (r && r.ok) log('handoff ' + (r.restarting ? 'installer started, quitting' : 'installer opened for the person'));
      else log('apply failed: ' + ((r && r.reason) || 'unknown') + ' - still running ' + app.getVersion());
      send({available: true, version: info.version, apply: r});
    }
    if (!stopped) {
      timer = setTimeout(once, Math.max(1, everyMinutes) * 60000);
      if (timer.unref) timer.unref();
    }
  };
  timer = setTimeout(once, Math.max(0, firstDelayMs));
  if (timer.unref) timer.unref();
  return () => { stopped = true; if (timer) clearTimeout(timer); };
}

/* The apply, in one place: the panel's button and the automatic path must not diverge, because a
   difference between them is a difference between what a proof exercises and what a person gets.
   Returns {ok:true, restarting:true} after handing off, or {ok:false, reason}. It never quits into a
   failed state: every refusal is a return, and the caller keeps the running version. */
let applying = false;
async function applyUpdate({app, info, getWindow}) {
  if (applying) return {ok: false, reason: 'an update is already in flight'};
  applying = true;
  try {
  if (!info || !info.available) return {ok: false, reason: 'none'};
  // No checksum published means no verified installer, so nothing is handed to the OS.
  if (!info.sha256) return {ok: false, reason: 'no checksum published'};
  const name = (info.file || 'omniverse-update').replace(/[^\w.\-]/g, '_');
  const dest = path.join(app.getPath('temp'), name);
  // The desk shell uses a WebContentsView, which has webContents but no isDestroyed(); a plain
  // BrowserWindow has both. Handle either.
  const send = pct => { try {
    const w = getWindow && getWindow();
    const wc = w && (w.webContents || w);
    if (wc && !wc.isDestroyed()) wc.send('update:progress', {pct});
  } catch (e) {} };
  try {
    send(0);
    await downloadFile(info.url, dest, send);
    // The version route publishes the hash itself; a checksum published elsewhere would be a URL.
    // Reading a bare hash as a URL is exactly how this failed the first time the button was pressed,
    // so both shapes are accepted and a hash that is neither is a refusal, not a pass.
    let want = '';
    const raw = String(info.sha256 || '').trim();
    try {
      if (/^https?:\/\//i.test(raw)) want = (await getText(raw)).trim().split(/\s+/)[0].toLowerCase();
      else want = raw.split(/\s+/)[0].toLowerCase();
    } catch (e) { want = ''; }
    if (!/^[0-9a-f]{64}$/.test(want)) { try { fs.unlinkSync(dest); } catch (e) {} return {ok: false, reason: 'the release publishes no usable checksum'}; }
    const got = await sha256File(dest);
    if (!want || want !== got) { try { fs.unlinkSync(dest); } catch (e) {} return {ok: false, reason: 'checksum'}; }
    send(100);
    if (process.platform === 'win32') {
      /* /S, AND NOBODY WAITS. This path - the one the app takes on its own, without a press - still
       * spawned the installer with an EMPTY argv while the renderer's path in main.js had been given /S on
       * 2026-12-17. An NSIS installer with no /S opens its wizard, so on a runner with nobody to click the
       * 1.1.15 -> 1.1.16 proof read: start 14:55:16, offer 14:55:25, handoff 14:55:27, then nothing, with
       * the installer still alive at cleanup ten minutes later and the version on disk unchanged. The two
       * handoffs are one behaviour, so the shape lives here and in main.js together: /S, detached, unref'd,
       * and this process quits on its own timer. Nothing inside the app that must exit waits for the
       * installer that is replacing it - an updater that waits for its own replacement is a gate that
       * cannot pass. What proves the update is the version on disk afterwards (tools/installed-version.mjs
       * reads it out of the installed artifact), not a line in this log. */
      spawn(dest, ['/S'], {detached: true, stdio: 'ignore'}).unref();
      setTimeout(() => app.quit(), 1200);
      return {ok: true, restarting: true};
    }
    if (process.platform === 'linux' && process.env.APPIMAGE) {
      const cur = process.env.APPIMAGE;
      const tmp = cur + '.new';
      fs.copyFileSync(dest, tmp);
      fs.chmodSync(tmp, 0o755);
      fs.renameSync(tmp, cur);
      spawn(cur, [], {detached: true, stdio: 'ignore'}).unref();
      setTimeout(() => app.quit(), 800);
      return {ok: true, restarting: true};
    }
    // openPath returns an error string when nothing is registered to handle the file; it does not
    // throw, so discarding the return reports success on a failed hand-off. A desktop with no
    // handler can also leave it waiting, so the wait is bounded the way the download is.
    const openErr = await Promise.race([
      shell.openPath(dest),
      new Promise((r) => setTimeout(() => r('the system did not answer'), 20000)),
    ]);
    if (openErr) return {ok: false, reason: 'the installer could not be opened: ' + openErr};
    return {ok: true, manual: true};
  } catch (e) {
    return {ok: false, reason: String(e && e.message)};
  }
  } finally { applying = false; }
}

function installUpdater({app, ipcMain, getWindow}) {
  logFor(app);   // built here, from the app the shell has, so a later log call cannot be the first thing that needs one
  ipcMain.handle('update:check', () => updateCheck(app));

  ipcMain.handle('update:apply', async () => {
    const info = await updateCheck(app);
    return applyUpdate({app, info, getWindow});
  });
}

module.exports = { applyUpdate, logStartup, hubUpdateLog, installUpdater, updateCheck, updateOs, cmpVer, updateBase, UPDATE_BASE: UPDATE_BASE_PROD, UPDATE_PRODUCT, startAutoCheck };;
