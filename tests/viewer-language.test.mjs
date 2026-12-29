// The row the hub draws over an open program speaks the hub's language, including when it changes underneath.
//
// Measured 2026-12-17: MAJLIS is an Arabic program, so a frame of it inside an English hub read "Catalogue" as
// the only Latin word on the screen - the way out of the program was in the one language the person was not
// reading. The word was not hardcoded (it comes from the hub's dictionary), but the row only took its labels at
// the moment a program opened, so switching the hub's language left the row behind.
//
// The word itself changed on 2026-12-30 with the workspace: the program now opens inside a region of the hub
// rather than on a catalogue screen, so the way out closes the preview instead of going "back to the
// catalogue". What this test holds is unchanged - the row speaks the hub's language and follows it when it
// changes - so the expected word moves with the design and the rest of the assertions stay as they were.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8');

function boot() {
  const nodes = new Map();
  const el = id => {
    if (!nodes.has(id)) nodes.set(id, {
      id, classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); return this._s.has(c); }, contains(c) { return this._s.has(c); } },
      textContent: '', innerHTML: '', style: {}, dataset: {},
      addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
    });
    return nodes.get(id);
  };
  const sandbox = {
    window: {
      hub: { platform: 'web', loadFeed: async () => ({ ok: false, error: 'unused' }), appInfo: async () => ({}),
        onProgress: () => () => {}, updateSelf: async () => ({ ok: false }),
        update: { check: async () => ({}), apply: async () => ({}), onProgress: () => () => {} },
        state: async () => ({}), run: async () => ({}), install: async () => ({}), openWeb: async () => ({}), quit() {}, fullscreen() {} },
      FeedCore: { PREF: {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {},
    },
    document: { documentElement: { lang: '', dir: '' }, getElementById: el, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, body: el('body') },
    navigator: { onLine: true, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', maxTouchPoints: 0 },
    localStorage: { getItem: () => null, setItem() {} },
    console, setTimeout, clearTimeout, requestAnimationFrame: cb => setTimeout(cb, 0), setInterval: () => 0, clearInterval: () => {},
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return { sandbox, el, nodes };
}

const { sandbox, el } = boot();

// English, with a program open: the row says close.
vm.runInContext("S.program = { id: 'majlis', name: 'MAJLIS', url: 'https://example.invalid/' }; S.lang = 'en'; applyLang();", sandbox);
assert.equal(el('program-back-label').textContent, 'close', 'got: ' + el('program-back-label').textContent);
assert.equal(el('program-open-label').textContent, 'open it');

// The person switches the hub to Arabic while MAJLIS is open: the row has to follow, or the way out is the
// only word on the screen they cannot read.
vm.runInContext("S.lang = 'ar'; applyLang();", sandbox);
const back = el('program-back-label').textContent;
const open = el('program-open-label').textContent;
assert.match(back, /[\u0600-\u06FF]/, 'the way out stayed in the old language: ' + back);
assert.match(open, /[\u0600-\u06FF]/, 'the secondary action stayed in the old language: ' + open);
assert.equal(sandbox.document.documentElement.dir, 'rtl', 'the row is Arabic but the document is not right-to-left');

// And back again, so it is the setting that decides rather than the first language it saw.
vm.runInContext("S.lang = 'en'; applyLang();", sandbox);
assert.equal(el('program-back-label').textContent, 'close');

// With no program open there is nothing to relabel, and it must not throw.
vm.runInContext("S.program = null; applyLang();", sandbox);

console.log('en row :', 'close / open it');
console.log('ar row :', back.replace(/\n/g, ' '), '/', open);
console.log('PASS: the row over an open program speaks the hub language, and follows it when it changes');
