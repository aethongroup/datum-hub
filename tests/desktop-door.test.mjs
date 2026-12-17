// A door, not an apology: what the page offers a person on a computer.
//
// The catalogue used to tell a computer that a program was a phone build and to open the page on the
// phone, on a machine that had an installer for that same program sitting on its release page. And the
// app-info panel said a page has nothing to install, on a machine the release publishes a Setup.exe and
// an AppImage for. This loads ui/app.js itself and calls the two functions that build those lines.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8');
const APPIMAGE = 'https://github.com/aethongroup/aethon-desktop/releases/download/hub-v1.1.15/DATUM-1.1.15.AppImage';

function boot(userAgent, touch) {
  const el = () => ({
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    textContent: '', innerHTML: '', style: {}, dataset: {},
    addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
  });
  const sandbox = {
    window: {
      hub: {
        platform: 'web',
        loadFeed: async () => ({ ok: false, error: 'not used here' }),
        appInfo: async () => ({}), onProgress: () => () => {},
        updateSelf: async () => ({ ok: false }),
        update: { check: async () => ({}), apply: async () => ({}), onProgress: () => () => {} },
        state: async () => ({}), run: async () => ({}), install: async () => ({}),
        openWeb: async () => ({}), quit() {}, fullscreen() {},
      },
      FeedCore: { PREF: { linux: [['.appimage'], ['.deb']], windows: [['.exe'], ['.msi']], macos: [['.dmg'], ['.pkg']] } },
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      addEventListener() {},
    },
    document: { documentElement: {}, getElementById: el, querySelectorAll: () => [], addEventListener() {}, body: el() },
    navigator: { onLine: true, userAgent, maxTouchPoints: touch },
    localStorage: { getItem: () => null, setItem() {} },
    console, setTimeout, clearTimeout,
    requestAnimationFrame: cb => setTimeout(cb, 0),
    setInterval: () => 0, clearInterval: () => {},
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox;
}

const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const feedWith = (hub, products) => {
  const s = JSON.stringify({ products, hub });
  return s;
};

// A program with a computer build and a phone build, and one with only a phone build.
const withBoth = {
  id: 'ident', name: 'IDENT', web: null, site: true, frameable: true,
  builds: {
    linux: { platform: 'linux', version: '1.1.15', published_at: '2026-12-15T16:55:04Z', asset: 'DATUM-1.1.15.AppImage', url: APPIMAGE },
    android: { platform: 'android', version: '1.1.17', published_at: '2026-12-17T15:56:00Z', asset: 'DATUM-1.1.17.apk', url: 'https://example.invalid/x.apk' },
  },
  desktop: { platform: 'linux', version: '1.1.15', published_at: '2026-12-15T16:55:04Z', asset: 'DATUM-1.1.15.AppImage', url: APPIMAGE },
  mobile: { platform: 'android', version: '1.1.17', published_at: '2026-12-17T15:56:00Z', asset: 'DATUM-1.1.17.apk', url: 'https://example.invalid/x.apk' },
};
const phoneOnly = {
  id: 'astra', name: 'ASTRA', web: null, site: false, frameable: true,
  builds: { android: withBoth.builds.android },
  desktop: null, mobile: withBoth.builds.android,
};
const desktopOnly = {
  id: 'prism', name: 'PRISM', web: null, site: true, frameable: true,
  builds: { linux: withBoth.builds.linux }, desktop: withBoth.builds.linux, mobile: null,
};
const hubFiles = { linux: [{ name: 'DATUM-1.1.15.AppImage', url: APPIMAGE, size: 108322824 },
                           { name: 'datum-hub_1.1.15_amd64.deb', url: 'https://example.invalid/x.deb', size: 106353490 }] };

const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

// 1. On a computer, the mobile side of a program that has a computer build offers that build.
{
  const ctx = boot(LINUX, 0);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, ctx);
  const html = ctx.actionsFor(withBoth, 'mobile');
  assert.match(html, /data-act="download" data-id="ident" data-plat="linux"/, 'got: ' + html);
  assert.doesNotMatch(html, /data-act="install"/, 'a computer cannot install an APK, so no Install control here');
  assert.equal(plain(html), 'download 1.1.15 · 2026-12-15 · build for this computer',
    'the button carries its own version, its own date and which computer it is for: the line above is the phone build, published 12-17');
  console.log('computer, mobile side, both builds:', plain(html));
}

// 1b. The date is the feed's fact, not an assumption: a feed without one leaves no stray separator.
{
  const ctx = boot(LINUX, 0);
  const noDate = JSON.parse(JSON.stringify(withBoth));
  delete noDate.builds.linux.published_at; delete noDate.desktop.published_at;
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [noDate, phoneOnly])}`, ctx);
  const html = ctx.actionsFor(noDate, 'mobile');
  assert.equal(plain(html), 'download 1.1.15 · build for this computer', 'got: ' + plain(html));
  console.log('computer, mobile side, no published date:', plain(html));
}

// 2. On a computer, a program with only a phone build is named as a phone build, with no dead button.
{
  const ctx = boot(LINUX, 0);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, ctx);
  const html = ctx.actionsFor(phoneOnly, 'mobile');
  assert.equal(plain(html), 'phone build - open this page on the phone to install it',
    'one sentence, and no version: the version line above states it');
  assert.doesNotMatch(html, /data-act="install"/, 'nothing is offered that cannot happen');
  console.log('computer, mobile side, phone only:', plain(html));
}

// 3. The Computer side does not repeat the orange line's fact underneath it.
{
  const ctx = boot(LINUX, 0);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, ctx);
  const html = ctx.actionsFor(phoneOnly, 'computer');
  assert.equal(plain(html), '', 'the version line already says there is no desktop build: got ' + JSON.stringify(html));
  console.log('computer side, phone only:', JSON.stringify(plain(html)));
}

// 4a. On a computer, the mobile side's version line names its platform, so it cannot be read as the
// download's version when the download is the computer build.
{
  const ctx = boot(LINUX, 0);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, ctx);
  const line = plain(ctx.versionLine(withBoth, 'mobile'));
  assert.match(line, /^Mobile build 1\.1\.17 · /, 'the phone build is 1.1.17 and the computer build is 1.1.15: ' + line);
  console.log('mobile side, both builds, on a computer:', line);
  const onPhone = boot(ANDROID, 5);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, onPhone);
  const phoneLine = plain(onPhone.versionLine(withBoth, 'mobile'));
  assert.equal(phoneLine, '1.1.17 · 2026-12-17', 'on a phone the header already says Mobile: ' + phoneLine);
  console.log('mobile side, on a phone:', phoneLine);
}

// 4. The mobile side names the computer build as a fact, not as a missing phone build.
{
  const ctx = boot(LINUX, 0);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, ctx);
  const line = plain(ctx.versionLine(desktopOnly, 'mobile'));
  assert.equal(line, 'Computer build 1.1.15', 'got: ' + line);
  const html = ctx.actionsFor(desktopOnly, 'mobile');
  assert.equal(plain(html), 'download 1.1.15', 'the line already says Computer build, so the button does not: ' + plain(html));
  console.log('mobile side version line:', line);
}

// 5. On a phone the Install control is still the real thing.
{
  const ctx = boot(ANDROID, 5);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, ctx);
  const html = ctx.actionsFor(phoneOnly, 'mobile');
  assert.match(html, /data-act="install" data-id="astra" data-plat="android"/, 'got: ' + html);
  console.log('phone, mobile side, phone only:', plain(html));
}

// 6. App info on a computer: the page cannot replace itself, and the installer for this machine is the door.
{
  const ctx = boot(LINUX, 0);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: hubFiles }, [withBoth, phoneOnly])}`, ctx);
  const html = ctx.updaterBlock({ phase: 'web' }, false, vm.runInContext('S.feed.hub', ctx));
  assert.match(html, /<a class="btn" href="[^"]*DATUM-1\.1\.15\.AppImage" download/, 'got: ' + html);
  assert.doesNotMatch(plain(html), /there is nothing to install/, 'the door and that sentence contradict each other');
  assert.match(plain(html), /this page always serves the newest build; the program itself is a download/);
  assert.doesNotMatch(plain(html), /there is nothing to install/, 'the door and that sentence contradict each other');
  assert.match(plain(html), /download for this computer 1\.1\.15/);
  assert.match(html, /AppImage/, 'the AppImage is preferred over the .deb, by the same PREF the cards use');
  console.log('app info, computer:', plain(html));
}

// 7. With no installer named by the release, the line stays exactly what it was: nothing is invented.
{
  const ctx = boot(LINUX, 0);
  vm.runInContext(`S.feed = ${feedWith({ newest: '1.1.15', files: null }, [withBoth, phoneOnly])}`, ctx);
  const html = ctx.updaterBlock({ phase: 'web' }, false, vm.runInContext('S.feed.hub', ctx));
  assert.equal(plain(html), 'this page is always the newest build; there is nothing to install');
  assert.doesNotMatch(html, /<a /);
  console.log('app info, no files:', plain(html));
}

console.log('PASS: on a computer the page offers the installer it can run, and never a control that can only fail');
