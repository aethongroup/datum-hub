// What the app-info panel says about the counts, in the three states a feed can be in.
//
// This runs ui/app.js itself rather than a copy of its rules: the file is loaded into a small sandbox
// with just enough of a document to let it start, and the functions that build the rows are called
// directly. A count is a measurement, so the panel must never print one without saying when it was
// read, or why it could not be.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8');

const el = () => ({
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  textContent: '', innerHTML: '', style: {}, dataset: {},
  addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
});
const sandbox = {
  window: {
    hub: {
      platform: 'desktop',
      loadFeed: async () => ({ ok: false, error: 'not used here' }),
      appInfo: async () => ({}),
      onProgress: () => () => {},
      updateSelf: async () => ({ ok: false }),
      update: { check: async () => ({}), apply: async () => ({}), onProgress: () => () => {} },
      state: async () => ({}), run: async () => ({}), install: async () => ({}),
      openWeb: async () => ({}), quit() {}, fullscreen() {},
    },
    addEventListener() {},
  },
  document: { documentElement: {}, getElementById: el, querySelectorAll: () => [], addEventListener() {}, body: el() },
  navigator: { onLine: true, userAgent: 'Linux' },
  localStorage: { getItem: () => null, setItem() {} },
  console,
  setTimeout, clearTimeout,
  requestAnimationFrame: cb => setTimeout(cb, 0),
  // The panel polls while it is open; this test calls the row builders directly and must not be kept
  // alive by that timer.
  setInterval: () => 0, clearInterval: () => {},
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);

const { staleNote, unreadNote, infoRow } = sandbox;
const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
assert.equal(typeof staleNote, 'function', 'staleNote must exist in ui/app.js');
assert.equal(typeof unreadNote, 'function', 'unreadNote must exist in ui/app.js');

const products = Array.from({ length: 14 }, (_, i) => ({ id: 'p' + i, web: i < 12, mobile: i < 10, desktop: i < 9 }));
const at = new Date('2026-12-17T10:12:00Z');
const phoneRow = feed => infoRow('with a phone build', String(products.filter(x => x.mobile).length), staleNote(feed));

// 1. Every source answered now: a number, and no note pretending it is older than it is.
{
  const feed = { products, errors: [], stale: [], staleAt: null };
  assert.equal(staleNote(feed), null, 'a fresh read carries no age');
  assert.equal(unreadNote(feed.errors), null);
  assert.match(plain(phoneRow(feed)), /^with a phone build 10$/, 'the count itself, and nothing else');
  console.log('fresh   :', plain(phoneRow(feed)));
}

// 2. The source answered off this machine's disk after a refusal: the count, and when it was read.
{
  const feed = { products, errors: [], stale: [{ source: 'aethongroup/aethon-desktop', at: +at, why: 'HTTP 403' }],
                 staleAt: at.toISOString() };
  const note = staleNote(feed);
  // The note names when the copy was taken. It said "last read", which reads as the last attempt - the
  // other time in the same frame - and that is the contradiction this wording exists to stop.
  assert.match(note, /^copy taken \d{1,2}:\d{2}( [AP]M)?, could not refresh$/, 'got: ' + note);
  assert.match(plain(phoneRow(feed)), /^with a phone build 10 copy taken .*, could not refresh$/, 'the last good count, with when its copy was taken');
  console.log('cached  :', plain(phoneRow(feed)));
}

// 3. Nothing could be read and nothing was kept: no number at all, and the reason in the source's words.
{
  const feed = { products: [], errors: [{ source: 'aethongroup/aethon-desktop',
                 message: 'HTTP 403 from https://api.github.com/repos/aethongroup/aethon-desktop/releases' }],
                 stale: [], staleAt: null };
  const note = unreadNote(feed.errors);
  assert.equal(note, 'aethongroup/aethon-desktop \u00b7 HTTP 403', 'got: ' + note);
  const row = plain(infoRow('with a phone build', 'could not read', note));
  assert.match(row, /^with a phone build could not read aethongroup\/aethon-desktop \u00b7 HTTP 403$/);
  assert.doesNotMatch(row, /\b0\b/, 'zero is a measurement and it is the wrong one here');
  console.log('no source:', row);
}

console.log('PASS: three states, three sentences, no bare number');
process.exit(0);
