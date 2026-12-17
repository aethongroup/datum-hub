// The feed a frame is shot against, and the check that it is a feed the page could actually receive.
//
// A render harness that omits a field produces a card that cannot exist: on 2026-12-17 a hand-written
// feed left out `newest`, so a product with an APK was badged NOT PUBLISHED YET and offered 1.1.15 in
// the same card. That contradiction was in the harness, not in the page, and it cost a round of work
// because nothing checked the fixture. This module is the fixture, the check, and the generator for the
// harness's feed-web.js, so a frame is only ever shot against a feed that passes.
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const APPIMAGE = 'https://github.com/aethongroup/aethon-desktop/releases/download/hub-v1.1.15/DATUM-1.1.15.AppImage';
const APK = 'https://github.com/aethongroup/aethon-desktop/releases/download/hub-v1.1.15/DATUM-1.1.15.apk';
const DEB = 'https://github.com/aethongroup/aethon-desktop/releases/download/hub-v1.1.15/datum-hub_1.1.15_amd64.deb';
const build = (platform, asset, url) => ({ platform, version: '1.1.15', published_at: '2026-12-15T16:55:04Z', asset, url });

const linux = build('linux', 'DATUM-1.1.15.AppImage', APPIMAGE);
// The two builds carry DIFFERENT numbers on purpose. A fixture where the phone build and the computer build
// agree cannot show that labelling them disambiguates anything, because there is nothing to disambiguate -
// and a test that passes on data where the bug is invisible is the same defect as a check that cannot fail.
// The live data this mirrors is IDENT at 2.2.62 on the phone against 2.2.55 on the computer.
// Its date differs too: two builds published the same day would hide the second half of the same defect,
// which was a number with a date above a number without one.
const android = { ...build('android', 'DATUM-1.1.17.apk', APK), version: '1.1.17', published_at: '2026-12-17T15:56:00Z' };

// One product per shape the cards have to draw: a computer build, a phone build, both, and a draft.
export const fixture = {
  fetchedAt: '2026-12-17T14:00:00.000Z',
  registryFrom: 'remote',
  errors: [],
  stale: [],
  staleAt: null,
  hub: {
    version: '1.1.15', commit: 'b4be4290486cf6c3e925e609156752bb6dc86b3c', newest: '1.1.15',
    tag: 'hub-v1.1.15', apk: APK,
    files: { linux: [{ name: 'DATUM-1.1.15.AppImage', url: APPIMAGE }, { name: 'datum-hub_1.1.15_amd64.deb', url: DEB }] },
    releasePage: 'https://github.com/aethongroup/aethon-desktop/releases/tag/hub-v1.1.15',
    release: 'published'
  },
  products: [
    { id: 'ident', name: 'IDENT', site: true, web: 'https://ident-web.pages.dev', icon: 'https://sentrix.aethongroup.workers.dev/icon-192.png', frameable: true,
      builds: { linux, android }, desktop: linux, mobile: android, newest: android },
    { id: 'prism', name: 'PRISM', site: true, web: 'https://prism-axd.pages.dev', icon: 'https://prism-axd.pages.dev/icon-180.png', frameable: true,
      builds: { linux }, desktop: linux, mobile: null, newest: linux },
    { id: 'astra', name: 'ASTRA', site: false, web: null, icon: null, frameable: true,
      builds: { android }, desktop: null, mobile: android, newest: android },
    { id: 'kelmo', name: 'KELMO', site: true, web: 'https://kelmo.pages.dev', icon: null, frameable: true,
      builds: { android }, desktop: null, mobile: android, newest: android },
    // A computer-only program whose mark is a coloured rounded tile rather than a full-bleed square or a bare
    // mark. The three shapes are why the cards had three icon treatments; this one is in the fixture so a
    // frame shows all three side by side.
    { id: 'majlis', name: 'MAJLIS', site: true, web: 'https://majlisrooms.pages.dev', icon: 'https://majlisrooms.pages.dev/icons/icon-192.png', frameable: true,
      builds: { linux }, desktop: linux, mobile: null, newest: linux },
    // A computer build and nothing else: no phone build to name, no web build to open, so the card has one
    // control and no neighbour. It is a shape rather than ORION's live state, which also has a web build.
    { id: 'orion', name: 'ORION', site: true, web: null, icon: 'https://orion-2t5.pages.dev/icon-256.png', frameable: true,
      builds: { linux }, desktop: linux, mobile: null, newest: linux }
  ]
};

// What ui/app.js and ui/feed-web.js read, field by field. The rules that are not just "present" are the
// ones whose absence produced a card that could not exist, so they are checked rather than assumed:
// `newest` decides the chip, the builds decide the version line, and the two have to agree.
const PRODUCT_FIELDS = {
  id: 'string', name: 'string', site: 'boolean', web: 'string|null', icon: 'string|null',
  frameable: 'boolean', builds: 'object', desktop: 'object|null', mobile: 'object|null', newest: 'object|null'
};
const HUB_FIELDS = { version: 'string', newest: 'string', commit: 'string', apk: 'string|null', files: 'object|null' };

function kindOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}
function checkField(where, obj, key, want, problems) {
  if (!(key in obj)) { problems.push(`${where}: no ${key}`); return; }
  const got = kindOf(obj[key]);
  const ok = want.split('|').some(w => w === got || (w === 'object' && got === 'object'));
  if (!ok) problems.push(`${where}: ${key} is ${got}, expected ${want}`);
}

export function feedProblems(feed) {
  const problems = [];
  if (!feed || typeof feed !== 'object') return ['the feed is not an object'];
  for (const key of ['products', 'errors', 'stale']) if (!Array.isArray(feed[key])) problems.push(`feed: ${key} is not an array`);
  if (typeof feed.fetchedAt !== 'string') problems.push('feed: no fetchedAt');
  if (!feed.hub || typeof feed.hub !== 'object') problems.push('feed: no hub');
  else for (const [k, want] of Object.entries(HUB_FIELDS)) checkField('hub', feed.hub, k, want, problems);
  if (Array.isArray(feed.products)) {
    if (!feed.products.length) problems.push('feed: no products');
    feed.products.forEach((p, i) => {
      const where = `product[${i}] ${p && p.id ? p.id : '(no id)'}`;
      if (!p || typeof p !== 'object') { problems.push(`${where}: not an object`); return; }
      for (const [k, want] of Object.entries(PRODUCT_FIELDS)) checkField(where, p, k, want, problems);
      if (!p.builds || typeof p.builds !== 'object') return;
      // The two fields the cards derive from builds, and the chip, have to agree with each other: this is
      // the rule whose violation drew NOT PUBLISHED YET beside a version.
      // Compare by what a build is, not by object identity: a feed that has been through JSON has no
      // shared references left, and the check has to survive that.
      const key = b => (b ? `${b.platform}|${b.version}|${b.asset}` : 'none');
      const builds = Object.values(p.builds).filter(Boolean);
      if (key(p.mobile) !== key(p.builds.android)) problems.push(`${where}: mobile does not match builds.android`);
      if (p.newest && !builds.some(b => key(b) === key(p.newest))) problems.push(`${where}: newest is not one of its builds`);
      if (p.newest && builds.some(b => b.published_at > p.newest.published_at)) problems.push(`${where}: newest is older than another build`);
      if (!p.newest && (p.mobile || p.desktop)) problems.push(`${where}: a build is offered with no newest, so the chip and the version line would disagree`);
      if (p.desktop && !p.desktop.platform) problems.push(`${where}: desktop has no platform`);
      if (p.mobile && !p.mobile.platform) problems.push(`${where}: mobile has no platform`);
    });
  }
  return problems;
}

export function assertFeedShape(feed) {
  const problems = feedProblems(feed);
  if (problems.length) throw new Error('the frame feed is not a feed the page can receive:\n  - ' + problems.join('\n  - '));
  return feed;
}

// The harness page loads this instead of ui/feed-web.js: the same window.HubFeed surface, one fixed feed.
export function harnessSource(feed) {
  return `// GENERATED by tests/frame-feed.mjs - do not hand-edit. A frame shot against a hand-written feed is a
// frame of a page that may not be able to exist.
(function (root) {
  var data = ${JSON.stringify(feed, null, 2)};
  root.HubFeed = { loadFeed: async function () { return { ok: true, data: data }; },
                   installed: function () { return {}; }, remember: function () {},
                   lastFeed: function () { return data; } };
})(window);
`;
}

if (process.argv[1] && process.argv[1].endsWith('frame-feed.mjs')) {
  const i = process.argv.indexOf('--out');
  const dir = i === -1 ? null : process.argv[i + 1];
  if (!dir) {
    console.error('usage: node tests/frame-feed.mjs --out <dir the harness page is served from>');
    process.exit(1);
  }
  assertFeedShape(fixture);
  const out = path.resolve(dir, 'feed-web.js');
  writeFileSync(out, harnessSource(fixture));
  console.log(`frame-feed: ${fixture.products.length} products validated, harness written to ${out}`);
}
