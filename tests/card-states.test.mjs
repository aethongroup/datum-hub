// What each card would show, for every machine in the fixtures - the last gate before a build goes near him.
//
// This is not a mock of the card: it loads ui/app.js, hands it the resolver's own answer for each fixture as the
// product state, and prints the two lines the card draws. If the words here are wrong, the words on his screen
// are wrong.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { resolveInstalled } from '../resolve.mjs';

const dir = path.resolve(new URL('./fixtures/installed/', import.meta.url).pathname);
const answers = JSON.parse(readFileSync(path.join(dir, 'answers.json'), 'utf8'));
const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8');

function boot() {
  const nodes = new Map();
  const el = id => {
    if (!nodes.has(id)) nodes.set(id, {
      id, classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); return this._s.has(c); }, contains(c) { return this._s.has(c); } },
      textContent: '', innerHTML: '', style: {}, dataset: {}, addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
    });
    return nodes.get(id);
  };
  const sandbox = {
    window: { hub: { platform: 'linux', loadFeed: async () => ({ ok: false }), appInfo: async () => ({}), onProgress: () => () => {},
      updateSelf: async () => ({ ok: false }), update: { check: async () => ({}), apply: async () => ({}), onProgress: () => () => {} },
      state: async () => ({}), run: async () => ({ ok: true }), install: async () => ({ ok: true }), openWeb: async () => ({ ok: true }),
      quit() {}, fullscreen() {}, onFocus() {} },
      FeedCore: { PREF: { linux: [['.appimage'], ['.deb']], windows: [['.exe'], ['.msi']], macos: [['.dmg'], ['.pkg']] } },
      matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {} },
    document: { documentElement: { lang: '', dir: '' }, getElementById: el, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, body: el('body') },
    navigator: { onLine: true, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', maxTouchPoints: 0 },
    localStorage: { getItem: () => null, setItem() {} },
    console, setTimeout, clearTimeout, requestAnimationFrame: cb => setTimeout(cb, 0), setInterval: () => 0, clearInterval: () => {},
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox;
}

const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const product = id => ({ id, name: id.toUpperCase() });
const build = (platform, version, published) => ({ platform, version, published_at: published, asset: 'x', url: 'https://example.invalid/x' });

// One feed product per fixture case, with a live computer build so the card has something to compare against.
function feedProduct(id, version) {
  const b = build('linux', version, '2026-12-17T10:00:00Z');
  return { id, name: id.toUpperCase(), site: true, web: null, icon: null, frameable: true,
           builds: { linux: b }, desktop: b, mobile: null, newest: b };
}

const cases = [];
{
  const hives = answers.windows.hives.map(f => readFileSync(path.join(dir, f), 'utf8'));
  const root = path.join(dir, answers.windows.root);
  for (const id of Object.keys(answers.windows.expect)) {
    cases.push(['windows', id, resolveInstalled(product(id), { platform: 'windows', hives, root })]);
  }
}
{
  const root = path.join(dir, answers.linux.root), home = path.join(dir, answers.linux.home);
  for (const id of Object.keys(answers.linux.expect)) {
    if (id === 'ident_alternatives') continue;
    cases.push(['linux', id, resolveInstalled(product(id), { platform: 'linux', root, home,
      desktopDirs: [path.join(root, 'usr/share/applications')], appImageDirs: ['Applications'] })]);
  }
}
{
  const root = path.join(dir, answers.macos.root);
  for (const id of Object.keys(answers.macos.expect)) {
    cases.push(['macos', id, resolveInstalled(product(id), { platform: 'macos', root, applicationDirs: ['Applications'] })]);
  }
}

console.log('platform  product  version line                                            controls');
for (const [platform, id, state] of cases) {
  const ctx = boot();
  const live = answers[platform].live[id];
  if (!live) throw new Error('no live version for ' + platform + ' ' + id + ' in answers.json');
  const p = feedProduct(id, live);
  // S is the page's own state, so it is set inside the context rather than shadowed from outside.
  vm.runInContext(`S.feed = ${JSON.stringify({ products: [p], hub: {} })};
                   S.installed = ${JSON.stringify({ [id]: state })};
                   S.side = 'computer'; S.lang = 'en'; S.busy = {};`, ctx);
  const line = plain(ctx.versionLine(p, 'computer'));
  const actions = plain(ctx.actionsFor(p, 'computer'));
  console.log(`${platform.padEnd(9)} ${id.padEnd(8)} ${line.padEnd(56)} ${actions}`);
}

// The four shapes that matter, asserted rather than eyeballed.
{
  const by = (plat, id) => cases.find(c => c[0] === plat && c[1] === id)[2];
  const draw = (id, state, live) => {
    const ctx = boot();
    const p = feedProduct(id, live);
    vm.runInContext(`S.feed = ${JSON.stringify({ products: [p], hub: {} })};
                     S.installed = ${JSON.stringify({ [id]: state })};
                     S.side = 'computer'; S.lang = 'en'; S.busy = {};`, ctx);
    return { line: plain(ctx.versionLine(p, 'computer')), actions: plain(ctx.actionsFor(p, 'computer')) };
  };
  const inst = draw('ident', by('windows', 'ident'), answers.windows.live.ident);
  if (!/Run/.test(inst.actions)) throw new Error('an installed program offers no Run: ' + JSON.stringify(inst));
  const stale = draw('lucid', by('windows', 'lucid'), answers.windows.live.lucid);
  if (!/Install/.test(stale.actions)) throw new Error('a stale program offers no repair: ' + JSON.stringify(stale));
  if (/Run/.test(stale.actions)) throw new Error('a stale program offers Run on a path that cannot start: ' + JSON.stringify(stale));
  if (!/was\s*1\.10\.72/i.test(stale.line)) throw new Error('a stale card does not say what it was: ' + JSON.stringify(stale));
  const absent = draw('majlis', by('windows', 'majlis'), answers.windows.live.majlis);
  if (/Run|was/.test(absent.actions + ' ' + absent.line)) throw new Error('an absent program reads as something else: ' + JSON.stringify(absent));
  const older = draw('ident', { ...by('windows', 'ident'), version: '2.2.50' }, answers.windows.live.ident);
  if (!/Update to/.test(older.actions)) throw new Error('an out-of-date install offers no update: ' + JSON.stringify(older));
}
// Two products sharing one live version is how the table came to claim PRISM shipped IDENT's build.
for (const plat of ['windows', 'linux', 'macos']) {
  const seen = new Map();
  for (const [id, v] of Object.entries(answers[plat].live)) {
    if (seen.has(v)) throw new Error(`${plat}: ${id} and ${seen.get(v)} both claim live ${v}`);
    seen.set(v, id);
  }
  for (const id of Object.keys(answers[plat].expect)) {
    if (id === 'ident_alternatives') continue;
    if (!answers[plat].live[id]) throw new Error(`${plat}: ${id} has no live version, so its card cannot be drawn`);
  }
}

// The stale sentence is the reason a person reads; a shorter card draws the label. Both must exist, or the
// sentence gets lost the first time the card is shortened.
{
  const ctx = boot();
  const words = lang => vm.runInContext(`S.lang = '${lang}'; JSON.stringify(t())`, ctx);
  for (const lang of ['en', 'ar']) {
    const w = JSON.parse(words(lang));
    for (const key of ['staleGone', 'staleShort']) {
      if (!w[key] || !String(w[key]).trim()) throw new Error('missing ' + key + ' in ' + lang);
    }
    if (String(w.staleShort).length >= String(w.staleGone).length)
      throw new Error('staleShort is not shorter than the reason it stands for, in ' + lang);
  }
}

console.log('\nPASS: installed offers Run, stale offers the repair and says what it was, absent offers neither');
