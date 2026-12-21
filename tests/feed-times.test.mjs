// One frame must not state two times for one fact.
//
// Measured on the installed 1.1.22: the catalogue header said "feed read · 04:26 PM" while the banner under
// it said "this is what the hub last read, at 03:52 PM, and it could not refresh", and App info said "last
// read 03:52 PM" on the count rows and "bundled copy · feed read 04:26 PM" on the registry row. Both numbers
// are true and they are different facts - when the copy was taken, and when the app last tried to replace it -
// so each needs its own word, and the header must name the data, not the attempt.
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

const ctx = boot();
ctx.S = { lang: 'en', side: 'computer', feed: null, installed: {}, busy: {}, platform: 'linux' };

const got = JSON.parse(vm.runInContext(`
  S.lang = 'en';
  const w = t();
  JSON.stringify({
    banner: w.staleFeed('03:52 PM'),
    taken: w.copyTaken('03:52 PM'),
    tried: w.triedAt('04:26 PM'),
    header: w.ready,
    lastRead: w.lastRead('03:52 PM')
  })`, ctx));

if (got.banner.includes('04:26')) throw new Error('the banner names the attempt time as if it were the data: ' + got.banner);
if (!got.banner.includes('03:52')) throw new Error('the banner does not say when the copy it is showing was taken: ' + got.banner);
if (/last read|feed read/i.test(got.banner)) throw new Error('the banner still borrows the header\'s words for a different fact: ' + got.banner);
if (!/copy taken/i.test(got.taken) || !/tried/i.test(got.tried)) throw new Error('the two times do not have their own words: ' + got.taken + ' / ' + got.tried);
if (/^last read/i.test(got.lastRead)) throw new Error('the count-row note still says "last read", which reads as the attempt: ' + got.lastRead);

// The page's own render has to put the data's time in the header and both times in the registry row.
if (!/res\.data\.staleAt \|\| res\.data\.fetchedAt/.test(src)) throw new Error('the header still prints fetchedAt alone, so it can disagree with the banner');
if (!/copyTaken\(fmtTime\(taken\)\)/.test(src)) throw new Error('the registry row no longer names when the copy was taken');
if (!/triedAt\(fmtTime\(tried\)\)/.test(src)) throw new Error('the registry row no longer names when the app last tried');

// A fresh read is one moment, so nothing is said twice about it.
const fresh = JSON.parse(vm.runInContext(`(() => {
  const w = t();
  const taken = '04:26 PM', tried = '04:26 PM';
  const note = w.copyTaken(taken) + (tried && tried !== taken ? ' · ' + w.triedAt(tried) : '');
  return JSON.stringify({ note });
})()`, ctx));
if (/tried/i.test(fresh.note)) throw new Error('a fresh read still prints a second time for the same moment: ' + fresh.note);

console.log('PASS: the header names the data, the banner names the copy, and the attempt time has its own words');
