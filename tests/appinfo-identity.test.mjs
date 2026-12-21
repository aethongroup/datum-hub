// What App info says about the build a person is running, drawn by the page's own code.
//
// The installed 1.1.21 had no build row at all: own.build came from an environment variable that is not
// set in an installed app, and the feed's hub block carries no commit, so the row was dropped rather than
// printed empty. The desktop package now carries the identity document, main.js reads it, and this asserts
// the panel draws what the document says - the build, the tree it was made from and the workflow that
// published it - from the same code the app runs.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8');

function boot(appInfo) {
  const nodes = new Map();
  const el = id => {
    if (!nodes.has(id)) nodes.set(id, {
      id, classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); return this._s.has(c); }, contains(c) { return this._s.has(c); } },
      textContent: '', innerHTML: '', style: {}, dataset: {}, addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
    });
    return nodes.get(id);
  };
  const sandbox = {
    window: { hub: { platform: 'linux', loadFeed: async () => ({ ok: false }), appInfo: async () => appInfo,
      onProgress: () => () => {}, updateSelf: async () => ({ ok: false }),
      update: { check: async () => ({}), apply: async () => ({}), onProgress: () => () => {} },
      state: async () => ({}), run: async () => ({ ok: true }), install: async () => ({ ok: true }),
      openWeb: async () => ({ ok: true }), quit() {}, fullscreen() {}, onFocus() {} },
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
  return { sandbox, el };
}

const identity = {
  platform: 'linux', appId: 'group.datum.hub', version: '1.1.21', build: 'v8b37242',
  source: '7dba9feafdd252d506040fc0bcd46f8db60e5ab3',
  publisher: '723c12ab84184ecf55870c19d75e76525ea39126',
  runId: '50805869297', builtAt: '2026-12-21T13:01:01.494Z', identityFrom: 'package'
};

async function panel(appInfo) {
  const { sandbox, el } = boot(appInfo);
  sandbox.S = { lang: 'en', side: 'computer', feed: { products: [], hub: { version: '1.1.21', newest: '1.1.21' }, fetchedAt: new Date().toISOString() }, installed: {}, busy: {}, platform: 'linux' };
  await vm.runInContext('showInfo()', sandbox);
  await new Promise(r => setTimeout(r, 10));
  return el('info-body').innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

const shown = await panel(identity);
for (const [what, value] of [['the build', 'v8b37242'], ['the tree it was made from', '7dba9fe'], ['the workflow that published it', '50805869297']]) {
  if (!shown.includes(value)) throw new Error('App info does not name ' + what + ': ' + shown);
}
if (!/published by run 50805869297/.test(shown)) throw new Error('the publisher row does not say it is a run: ' + shown);

// A tree run from source has no document. The panel then drops the rows it cannot fill rather than
// printing a row that admits it cannot do its job - and it must not print "undefined".
const bare = await panel({ platform: 'linux', appId: 'group.datum.hub', version: '1.1.21', build: null, source: null, publisher: null, runId: null, identityFrom: null });
if (/undefined|null/.test(bare)) throw new Error('a build with no identity printed a hole: ' + bare);
if (/made from/.test(bare)) throw new Error('a build with no document still claims a source: ' + bare);

console.log('PASS: App info names the build, the source and the publishing run from the package document, and stays quiet without one');
