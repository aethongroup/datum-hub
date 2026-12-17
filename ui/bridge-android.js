// The phone's half of the same hub. The catalogue is read and worked out by the shared
// feed-web.js (same registry, same releases, same feed-core as the desktop and the web build), so
// this file only does what a phone can do that a browser cannot: hand an APK to the system
// installer, turn the device for the two layouts, and run without any browser chrome at all.
(function () {
  var cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return;
  if (window.hub) return;
  document.addEventListener('DOMContentLoaded', function () { document.body.classList.add('native'); });

  var P = cap.Plugins || {};
  var feed = window.HubFeed;
  // The download service's product key. A copy of this file in another app changes this line and nothing else;
  // the fleet shares the rest, which is why the install leg lives here rather than in the hub's own page.
  var UPDATE_PRODUCT = 'hub';

  function product(id) {
    var data = feed.lastFeed() || { products: [] };
    return data.products.filter(function (x) { return x.id === id; })[0] || null;
  }

  // The version this app can move to, compared with the one Android gave the installed package. The route is
  // the same one the desktop updater reads; only the platform segment differs.
  var UPDATE_ROUTE = 'https://datum-dl.pages.dev/version/' + UPDATE_PRODUCT + '/android';

  function cmpVer(a, b) {
    var x = String(a || '0').split(/[.\-+]/).map(Number);
    var y = String(b || '0').split(/[.\-+]/).map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var p = x[i] || 0, q = y[i] || 0;
      if (p !== q) return p > q ? 1 : -1;
    }
    return 0;
  }

  function updateCheck() {
    return fetch(UPDATE_ROUTE, { headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        return window.hub.appInfo().then(function (me) {
          var current = me && me.version ? me.version : null;
          var latest = j && j.version ? j.version : null;
          // No installed version is not "up to date": it is a fact that could not be read, and the panel says
          // which one it is rather than claiming the app is current.
          if (!current) return { available: false, current: null, latest: latest, error: 'the installed version could not be read' };
          if (!latest) return { available: false, current: current, noRelease: true };
          return { available: cmpVer(latest, current) > 0, current: current, latest: latest,
                   version: latest, url: j.url, sha256: j.sha256, file: j.file, platform: 'android' };
        });
      })
      .catch(function (e) {
        return { available: false, offline: typeof navigator !== 'undefined' && navigator.onLine === false,
                 error: String((e && e.message) || e) };
      });
  }

  function applyUpdate() {
    return updateCheck().then(function (info) {
      if (!info || !info.available) return { ok: false, reason: (info && (info.error || 'no newer build')) || 'no newer build' };
      if (!info.sha256) return { ok: false, reason: 'no checksum published' };
      if (!P.HubInstall || !P.HubInstall.install) {
        // An older build of this app, or a platform that has no installer: say so and let the caller fall back
        // to the browser handoff rather than pretending the update happened.
        return { ok: false, fallback: true, reason: 'this build has no installer' };
      }
      return Promise.resolve(P.HubInstall.install({ url: info.url, sha256: info.sha256, file: info.file }))
        .then(function (r) {
          if (r && r.ok) return { ok: true, installing: true, version: info.version };
          return { ok: false, reason: (r && r.reason) || 'the installer did not start', needsPermission: !!(r && r.needsPermission) };
        });
    });
  }

  window.hub = {
    platform: 'android',
    loadFeed: feed.loadFeed,
    // A phone cannot read another app's version, so it does not claim one.
    state: function (id) {
      var rec = feed.installed()[id];
      return Promise.resolve({ installed: false, unknown: true, lastOpened: rec ? rec.version : null });
    },
    run: function (id) {
      var p = product(id);
      if (p && p.web) { return window.hub.openWeb(id, p.web); }
      return Promise.resolve({ ok: false, error: 'open it from the launcher' });
    },
    install: function (id, platform) {
      if (platform !== 'android') {
        return Promise.resolve({ ok: false, error: 'a computer program - it cannot run on this phone' });
      }
      var p = product(id);
      var b = p && p.builds && p.builds.android;
      if (!b) return Promise.resolve({ ok: false, error: 'no phone build for ' + (p ? p.name : id) });
      feed.remember(id, { version: b.version, at: new Date().toISOString(), opened: true });
      // The APK goes to the system: it downloads and Android offers the install. The hub does not
      // pretend it installed anything.
      if (P.Browser && P.Browser.open) {
        return P.Browser.open({ url: b.url }).then(function () {
          return { ok: true, opened: true, version: b.version, note: 'APK opened; Android asks to install it' };
        }).catch(function () {
          window.open(b.url, '_system');
          return { ok: true, opened: true, version: b.version, note: 'APK opened' };
        });
      }
      window.open(b.url, '_system');
      return Promise.resolve({ ok: true, opened: true, version: b.version, note: 'APK opened' });
    },
    openWeb: function (id, url) {
      if (!url) return Promise.resolve({ ok: false, error: 'no web build' });
      if (P.Browser && P.Browser.open) return P.Browser.open({ url: url }).then(function () { return { ok: true }; });
      window.open(url, '_system');
      return Promise.resolve({ ok: true });
    },
    // Computer is landscape and Mobile is portrait, on the device as well as in the layout.
    setSide: function (side) {
      if (!P.ScreenOrientation || !P.ScreenOrientation.lock) return Promise.resolve({ ok: false });
      var orientation = side === 'computer' ? 'landscape' : side === 'mobile' ? 'portrait' : null;
      if (!orientation) return Promise.resolve(P.ScreenOrientation.unlock().catch(function () { return null; }));
      return Promise.resolve(P.ScreenOrientation.lock({ orientation: orientation }).catch(function () { return null; }));
    },
    // The installed build's own identity, from the app package itself - the version and versionCode
    // Android gave it, not something typed into the page.
    appInfo: function () {
      if (P.App && P.App.getInfo) {
        return P.App.getInfo().then(function (i) {
          return { platform: 'android', appId: i.id || 'group.datum.hub', version: i.version || null, build: i.build || null };
        }).catch(function () { return { platform: 'android', appId: 'group.datum.hub' }; });
      }
      return Promise.resolve({ platform: 'android', appId: 'group.datum.hub' });
    },
    // The phone's own update, and it is a real one: the app asks the version route, compares it with the
    // version Android gave this package, downloads the APK into its own cache, checks the digest and hands it
    // to the system installer (InstallPlugin.java, added by android-apply.mjs).
    //
    // The OS confirmation stays - Android always asks before installing a package, and the first time it also
    // asks the person to allow installs from this app. So the honest count is one tap on Install, and a second
    // the first time. What is gone is the browser tab and the manual download, which is all this file could do
    // while its comment claimed a phone app could never install a package itself. It can: it downloads, proves
    // the digest and fires the intent, and Android asks.
    update: { check: updateCheck, apply: applyUpdate, onProgress: function () {}, onState: function () {} },
    updateSelf: function (url) {
      if (!url) return Promise.resolve({ ok: false, error: 'no APK address in the feed' });
      if (P.Browser && P.Browser.open) return Promise.resolve(P.Browser.open({ url: url })).then(function () { return { ok: true, opened: true }; });
      window.open(url, '_blank');
      return Promise.resolve({ ok: true, opened: true });
    },
    quit: function () { if (P.App && P.App.exitApp) return P.App.exitApp(); },
    fullscreen: function () { return Promise.resolve(); },
    onProgress: function () {}
  };

  // Full screen with nothing drawn over it: the system bars go away and the layout keeps its own
  // safe-area padding.
  document.addEventListener('DOMContentLoaded', function () {
    if (P.StatusBar && P.StatusBar.hide) P.StatusBar.hide().catch(function () {});
    if (P.SplashScreen && P.SplashScreen.hide) P.SplashScreen.hide().catch(function () {});
    if (P.ScreenOrientation && P.ScreenOrientation.lock) P.ScreenOrientation.lock({ orientation: 'portrait' }).catch(function () {});
  });
})();
