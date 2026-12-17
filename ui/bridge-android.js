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

  function product(id) {
    var data = feed.lastFeed() || { products: [] };
    return data.products.filter(function (x) { return x.id === id; })[0] || null;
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
    // The phone's own update: the hub notices a newer release, downloads it, and hands the file to
    // Android's installer. The OS confirmation stays - a side-loaded app cannot install itself - and
    // the panel says so before the tap rather than after it.
    update: { check: function () { return Promise.resolve({ android: true }); },
              apply: function () { return Promise.resolve({ ok: false, reason: 'the phone updates through the installer' }); },
              onProgress: function () {} },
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
