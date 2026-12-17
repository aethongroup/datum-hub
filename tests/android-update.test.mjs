// The phone's update leg: it compares versions, downloads, checks the digest, and hands the package to the
// system installer - and says so honestly when it cannot.
//
// Until 2026-12-17 bridge-android.js answered update.check() with {android: true} without comparing anything,
// refused apply(), and updateSelf() opened the APK's address in a browser. That is why "every app updates
// itself from inside" was false on the phone: not a broken updater, a missing install leg.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const src = readFileSync(new URL('../ui/bridge-android.js', import.meta.url), 'utf8');

// A phone with a fake Capacitor bridge: the plugins are stubs, the version route is a stub, and the app's own
// version comes from the same getInfo() the real bridge uses.
function boot({ version = '1.1.16', route = null, routeError = null, withInstall = true } = {}) {
  const calls = [];
  const plugins = {
    App: { getInfo: async () => ({ id: 'group.datum.hub', version, build: null }), exitApp() {} },
    Browser: { open: async a => { calls.push(['browser', a]); return {}; } },
  };
  if (withInstall) {
    plugins.HubInstall = { install: async a => { calls.push(['install', a]); return { ok: true, installer: true }; } };
  }
  const sandbox = {
    window: { Capacitor: { isNativePlatform: () => true, Plugins: plugins } },
    document: { addEventListener() {}, body: { classList: { add() {} } } },
    navigator: { onLine: true },
    fetch: async () => {
      if (routeError) throw new Error(routeError);
      return { ok: true, json: async () => route };
    },
    Promise, JSON, String, Number, console, Date, RegExp,
    setInterval: () => 0, clearInterval: () => {},
  };
  sandbox.window.HubFeed = {
    lastFeed: () => ({ products: [] }), installed: () => ({}), loadFeed: async () => ({ ok: true }),
    remember() {},
  };
  sandbox.window.window = sandbox.window;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return { hub: sandbox.window.hub, calls, sandbox };
}

const newer = { version: '1.1.18', url: 'https://example.invalid/DATUM-1.1.18.apk', sha256: 'a'.repeat(64), file: 'DATUM-1.1.18.apk' };

// 1. A newer release is found by comparing, not by assuming.
{
  const { hub } = boot({ version: '1.1.16', route: newer });
  const info = await hub.update.check();
  assert.equal(info.available, true, JSON.stringify(info));
  assert.equal(info.current, '1.1.16');
  assert.equal(info.latest, '1.1.18');
  assert.equal(info.url, newer.url);
  console.log('check  :', info.current, '->', info.latest, 'available', info.available);
}

// 2. The same version is not an update, and a newer installed build is not either.
{
  const same = await boot({ version: '1.1.18', route: newer }).hub.update.check();
  assert.equal(same.available, false, 'the same version was called an update: ' + JSON.stringify(same));
  const ahead = await boot({ version: '1.1.19', route: newer }).hub.update.check();
  assert.equal(ahead.available, false, 'a newer installed build was offered a downgrade: ' + JSON.stringify(ahead));
  console.log('same   : available', same.available, '| installed ahead: available', ahead.available);
}

// 3. apply() downloads through the installer plugin, with the url and the digest - not a browser tab.
{
  const { hub, calls } = boot({ version: '1.1.16', route: newer });
  const r = await hub.update.apply();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.installing, true);
  assert.equal(calls.length, 1, 'more than one handoff: ' + JSON.stringify(calls));
  assert.equal(calls[0][0], 'install', 'the browser was used where the installer exists: ' + JSON.stringify(calls));
  assert.equal(calls[0][1].sha256, newer.sha256, 'the digest was not passed to the installer');
  console.log('apply  :', calls[0][0], calls[0][1].file, 'sha256', calls[0][1].sha256.slice(0, 8) + '…');
}

// 4. A build with no installer plugin says so and offers the fallback, rather than claiming an install.
{
  const { hub, calls } = boot({ version: '1.1.16', route: newer, withInstall: false });
  const r = await hub.update.apply();
  assert.equal(r.ok, false);
  assert.equal(r.fallback, true, JSON.stringify(r));
  assert.equal(calls.length, 0, 'something was opened without an installer: ' + JSON.stringify(calls));
  console.log('no leg :', r.reason);
}

// 5. A route that cannot be read is a fact about the check, not "up to date".
{
  const { hub } = boot({ version: '1.1.16', routeError: 'HTTP 503' });
  const info = await hub.update.check();
  assert.equal(info.available, false);
  assert.match(String(info.error), /503/, 'the failure was swallowed: ' + JSON.stringify(info));
  assert.equal(info.current, undefined, 'an unreadable route must not report a version it did not read');
  console.log('offline:', info.error);
}

// 6. The comment that said a side-loaded app cannot install itself is gone.
assert.doesNotMatch(src, /a side-loaded app cannot install itself/,
  'the false claim is back in the file that decides what the phone does');
assert.match(src, /REQUEST_INSTALL_PACKAGES|InstallPlugin/, 'the bridge does not name the install path it uses');

console.log('PASS: the phone compares versions, downloads through the installer, and admits when it cannot');
