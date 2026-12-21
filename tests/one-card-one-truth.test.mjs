// A card must not contradict itself in two lines.
//
// Measured on the installed 1.1.21: STASH's card read "no desktop build yet · Mobile 1.1.5" and directly
// under it "nothing published yet". One of those is false - the program does have a published phone build -
// and a card that says both is a card a person stops reading. The version line already names which side is
// missing, so the sentence belongs only on a program with no build on either side.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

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

const plain = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function draw(p) {
  const ctx = boot();
  vm.runInContext(`S.feed = ${JSON.stringify({ products: [p], hub: {} })};
                   S.installed = {}; S.side = 'computer'; S.lang = 'en'; S.busy = {};
                   S.platform = 'linux';`, ctx);
  return {
    computer: { line: plain(ctx.versionLine(p, 'computer')), actions: plain(ctx.actionsFor(p, 'computer')) },
    mobile: { line: plain(ctx.versionLine(p, 'mobile')), actions: plain(ctx.actionsFor(p, 'mobile')) }
  };
}

// STASH as the installed 1.1.21 drew it: a phone build, no computer build, no web build.
const stash = { id: 'stash', name: 'STASH', site: false, web: null, icon: null, frameable: false,
  mobile: { platform: 'android', version: '1.1.5', published_at: '2026-12-15T00:00:00Z', url: 'x' },
  desktop: null, builds: {}, newest: null };

for (const side of ['computer', 'mobile']) {
  const d = draw(stash)[side];
  if (/nothing published yet/i.test(d.line + ' ' + d.actions)) {
    throw new Error(`STASH on the ${side} side still claims nothing is published while it names a phone build: ${JSON.stringify(d)}`);
  }
}
const c = draw(stash).computer;
if (!/no desktop build yet/i.test(c.line) || !/1\.1\.5/.test(c.line)) {
  throw new Error('the card stopped saying which side is missing, which is the fact that should stay: ' + JSON.stringify(c));
}

// A program with no build anywhere still says so - that sentence is true there, and it is the only
// thing on the card.
const nothing = { id: 'astra', name: 'ASTRA', site: false, web: null, icon: null, frameable: false,
  mobile: null, desktop: null, builds: {}, newest: null };
const n = draw(nothing).computer;
if (!/nothing published yet/i.test(n.actions)) throw new Error('a program with no build at all lost the one true sentence: ' + JSON.stringify(n));

console.log('PASS: a card names the side that is missing and never claims nothing is published while it names a build');
