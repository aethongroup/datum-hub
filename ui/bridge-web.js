// The hub in a browser: the same chooser and the same catalogue, with the desktop-only parts
// degrading honestly instead of failing. A program that only runs as an installed build says so and
// offers its live web build instead, with the version named before he taps.
(function () {
  if (window.hub) return;                                                  // Electron preload
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return; // phone build

  var feed = window.HubFeed;

  // The fleet's own sites refuse to be framed (their frame-ancestors names another origin), so the
  // live web build opens as a page. A blank frame pretending to be a program would be worse.
  function openLive(url) {
    var w = window.open(url, '_blank', 'noopener');
    return !!w;
  }

  window.hub = {
    platform: 'web',
    loadFeed: feed.loadFeed,
    state: function () { return Promise.resolve({ installed: false, unknown: true }); },
    // Nothing can be launched from a browser: hand it to its live web build instead.
    run: function (id) {
      var p = (feed.lastFeed() || { products: [] }).products.filter(function (x) { return x.id === id; })[0];
      if (p && p.web) { openLive(p.web); return Promise.resolve({ ok: true, opened: 'web' }); }
      return Promise.resolve({ ok: false, error: 'this one only runs as an installed build' });
    },
    install: function (id, platform) {
      var p = (feed.lastFeed() || { products: [] }).products.filter(function (x) { return x.id === id; })[0];
      var b = p && p.builds && p.builds[platform];
      if (!b) return Promise.resolve({ ok: false, error: 'no build for this side' });
      if (platform === 'android') {
        // On a phone this is the real thing: the browser downloads the APK and Android offers to
        // install it. On a desktop it would download a file that cannot open, so it is not offered.
        var isPhone = /Android/i.test(navigator.userAgent);
        if (!isPhone) {
          // The card no longer offers this on a computer, but a page already open can still call it:
          // hand over the installer this machine can actually run instead of an apology.
          var ua = navigator.userAgent || '';
          var here = /Windows/i.test(ua) ? 'windows' : (/Macintosh|Mac OS X/i.test(ua) ? 'macos' : (/Linux|X11/i.test(ua) ? 'linux' : null));
          var pb = here && p && p.builds && p.builds[here];
          if (pb) {
            window.location.href = pb.url;
            return Promise.resolve({ ok: true, version: pb.version, note: 'downloading the ' + here + ' installer; the phone build installs from the phone' });
          }
          return Promise.resolve({ ok: false, error: 'this is a phone build - open this page on the phone to install it' });
        }
        feed.remember(id, { version: b.version, at: new Date().toISOString() });
        window.location.href = b.url;
        return Promise.resolve({ ok: true, version: b.version, note: 'downloading the APK; Android asks to install it' });
      }
      return Promise.resolve({ ok: false, error: 'a computer program - it installs on a computer, not here' });
    },
    download: function (id, platform) {
      var p = (feed.lastFeed() || { products: [] }).products.filter(function (x) { return x.id === id; })[0];
      var b = p && p.builds && p.builds[platform];
      if (!b) return Promise.resolve({ ok: false, error: 'no build for this computer' });
      window.location.href = b.url;
      return Promise.resolve({ ok: true, version: b.version, note: 'downloading ' + b.asset });
    },
    openWeb: function (id, url) {
      var p = (feed.lastFeed() || { products: [] }).products.filter(function (x) { return x.id === id; })[0];
      if (!url) return Promise.resolve({ ok: false, error: 'no web build' });
      openLive(url);
      return Promise.resolve({ ok: true });
    },
    // What this build is, so the app-info screen can say it. A page knows its package id; the version
    // and the commit come from the build.json the deploy stamped beside it (read by the feed).
    appInfo: function () {
      return Promise.resolve({ platform: 'web', appId: 'group.datum.hub' });
    },
    // A page cannot replace itself, and saying so beats a panel that looks like it is checking.
    update: { check: function () { return Promise.resolve({ web: true }); },
              apply: function () { return Promise.resolve({ ok: false, reason: 'this page cannot replace itself' }); },
              onProgress: function () {} },
    updateSelf: function () { return Promise.resolve({ ok: false, error: 'a page cannot install an app' }); },
    // A browser cannot turn the device; the layout still switches.
    setSide: function () { return Promise.resolve({ ok: false }); },
    quit: function () {},
    fullscreen: function () {
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
    },
    onProgress: function () {}
  };
})();
