// A frame is only worth reading if the feed behind it is one the page could receive.
//
// On 2026-12-17 a hand-written harness feed left out `newest`, and a product that ships an APK was drawn
// with a NOT PUBLISHED YET chip and a 1.1.15 version on the same card. That card cannot happen off a real
// feed, so the frame was evidence of nothing - and it cost a round of work. The fixture and its check now
// live here, the harness is generated from them, and a missing field fails this test instead of becoming
// a picture.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
import { fixture, feedProblems, assertFeedShape, harnessSource } from './frame-feed.mjs';

const clone = () => JSON.parse(JSON.stringify(fixture));
const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8');

function boot(feed) {
  const el = () => ({
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    textContent: '', innerHTML: '', style: {}, dataset: {},
    addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
  });
  const sandbox = {
    window: {
      hub: { platform: 'web', loadFeed: async () => ({ ok: true, data: feed }), appInfo: async () => ({}),
             onProgress: () => () => {}, updateSelf: async () => ({ ok: false }),
             update: { check: async () => ({}), apply: async () => ({}), onProgress: () => () => {} },
             state: async () => ({}), run: async () => ({}), install: async () => ({}),
             openWeb: async () => ({}), quit() {}, fullscreen() {} },
      FeedCore: { PREF: { linux: [['.appimage'], ['.deb']], windows: [['.exe'], ['.msi']], macos: [['.dmg'], ['.pkg']] } },
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      addEventListener() {},
    },
    document: { documentElement: {}, getElementById: el, querySelectorAll: () => [], addEventListener() {}, body: el() },
    navigator: { onLine: true, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', maxTouchPoints: 0 },
    localStorage: { getItem: () => null, setItem() {} },
    console, setTimeout, clearTimeout, requestAnimationFrame: cb => setTimeout(cb, 0),
    setInterval: () => 0, clearInterval: () => {},
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  vm.runInContext(`S.feed = ${JSON.stringify(feed)}`, sandbox);
  return sandbox;
}
const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// 1. The fixture the frames are shot against is a feed the page can receive.
{
  assert.deepEqual(feedProblems(fixture), [], 'the fixture must pass its own check');
  assertFeedShape(fixture);
  console.log('fixture :', fixture.products.map(p => p.id + '/' + (p.newest ? p.newest.platform : 'none')).join(' '));
}

// 2. The omission that produced the impossible card: a product with a build and no `newest`.
{
  const broken = clone();
  delete broken.products[2].newest;                     // ASTRA ships an APK
  const problems = feedProblems(broken);
  assert.ok(problems.some(p => /product\[2\] astra: no newest/.test(p)), 'got: ' + JSON.stringify(problems));
  assert.throws(() => assertFeedShape(broken), /not a feed the page can receive/);
  console.log('refused :', problems.filter(p => p.includes('astra')).join(' | '));
}

// 3. And why that check exists: off the broken feed the page draws a card that argues with itself, off
//    the real one it cannot. This is the whole reason the fixture is checked rather than trusted.
{
  const broken = clone();
  delete broken.products[2].newest;
  const bad = boot(broken);
  const chip = bad.statusOf(broken.products[2]).key;
  const line = plain(bad.versionLine(broken.products[2], 'mobile'));
  assert.equal(chip, 'none', 'with no newest the chip says not published');
  assert.match(line, /1\.1\.17/, 'and the version line still offers the phone build it was given, 1.1.17: ' + line);
  console.log('impossible card:', 'chip=' + chip, 'line=' + line);

  const good = boot(fixture);
  const chip2 = good.statusOf(fixture.products[2]).key;
  assert.notEqual(chip2, 'none', 'off the checked fixture the chip and the version agree');
  console.log('checked card   :', 'chip=' + chip2, 'line=' + plain(good.versionLine(fixture.products[2], 'mobile')));
}

// 4. A hub with no `files` is refused too: it is what the download door is built from.
{
  const broken = clone();
  delete broken.hub.files;
  assert.throws(() => assertFeedShape(broken), /hub: no files/);
  console.log('refused : hub: no files');
}

// 5. The harness the frames are shot from is generated from the same fixture, not typed beside it.
{
  const sandbox = { window: {}, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(harnessSource(fixture), sandbox);
  const feed = await sandbox.window.HubFeed.loadFeed();
  assert.deepEqual(JSON.parse(JSON.stringify(feed.data)), fixture, 'the harness feed must be the fixture');
  console.log('harness : feed-web.js carries the validated fixture');
}

console.log('PASS: the frame feed is checked, and a missing field fails here instead of becoming a picture');
