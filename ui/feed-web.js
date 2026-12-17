// The catalogue's data, for any build that is not the Electron one: the web app and the phone app
// both read the same registry and the same releases, work the builds out with the same feed-core,
// and keep the last good answer for when the network is not there.
(function (root) {
  // The registry is this repository's own fleet.json, served from the same place the page is built
  // from. It used to point into aethon-desktop/datum-hub, which put the page's catalogue in a tree the
  // page was not deployed from - the drift this repository exists to end.
  var REGISTRY_URL = 'https://raw.githubusercontent.com/aethongroup/datum-hub/main/fleet.json';
  var API = 'https://api.github.com/repos';
  var MAX_PAGES = 6;
  var MEM_TTL = 60 * 1000;
  var KEY_CACHE = 'hub.feed.v1';
  var KEY_HTTP = 'hub.http.v1';
  var KEY_INSTALLED = 'hub.installed.v1';
  var mem = null;

  function readJSON(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* full or blocked */ }
  }

  // Conditional requests: a 304 costs nothing against GitHub's hourly limit, so the hub can refresh
  // on every open without spending the quota.
  function getJson(url) {
    var http = readJSON(KEY_HTTP, {});
    var hit = http[url];
    var headers = { Accept: 'application/vnd.github+json' };
    if (hit && hit.etag) headers['If-None-Match'] = hit.etag;
    return fetch(url, { headers: headers }).then(function (res) {
      if (res.status === 304 && hit) return hit.body;
      if ((res.status === 403 || res.status === 429) && hit) return hit.body;
      if (!res.ok) throw new Error('HTTP ' + res.status + ' from ' + url);
      return res.json().then(function (body) {
        http[url] = { etag: res.headers.get('etag'), body: body };
        writeJSON(KEY_HTTP, http);
        return body;
      });
    });
  }

  // The page's own build stamp, written next to it by the deploy. Absent in a local checkout, which is
  // fine: the footer then falls back to the registry's hub entry rather than inventing a number.
  function ownBuild() {
    return fetch('build.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  // The newest hub release by the date it was published, never by sorting version strings.
  function newestHub(byRepo) {
    var best = null;
    Object.keys(byRepo).forEach(function (repo) {
      (byRepo[repo] || []).forEach(function (r) {
        var tag = String((r && r.tag_name) || '');
        if (!/^hub-v[0-9]+\.[0-9]+\.[0-9]+$/.test(tag)) return;
        if (!best || new Date(r.published_at) > new Date(best.published_at)) {
          // The phone's own update needs the APK address, not just the version: it hands the file to
          // Android's installer, which is the one step an app cannot take for him.
          var apk = null;
          (r.assets || []).forEach(function (a) { if (!apk && /\.apk$/i.test(a.name || '')) apk = a.browser_download_url; });
          // Every installer this release publishes, by platform, and the release page itself. The APK
          // was the only file this feed named, so a person on a computer had no door to the Setup.exe or
          // the AppImage that sit on the same release - and was told the page had nothing to install.
          var files = {};
          (r.assets || []).forEach(function (a) {
            var plat = root.FeedCore.platformOf(a.name);
            if (!plat) return;
            (files[plat] = files[plat] || []).push({ name: a.name, url: a.browser_download_url, size: a.size });
          });
          best = { version: tag.slice(5), tag: tag, published_at: r.published_at, apk: apk,
                   files: files, release: r.html_url };
        }
      });
    });
    return best;
  }

  function loadFeed(force) {
    if (!force && mem && Date.now() - mem.at < MEM_TTL) return Promise.resolve({ ok: true, data: mem.data });
    return getJson(REGISTRY_URL).then(function (reg) {
      if (!reg || !reg.products || !reg.products.length) throw new Error('the registry could not be read');
      var errors = [];
      var byRepo = {};
      return (reg.sources || []).reduce(function (chain, repo) {
        return chain.then(function () {
          var list = [];
          function page(n) {
            if (n > MAX_PAGES) return Promise.resolve();
            return getJson(API + '/' + repo + '/releases?per_page=100&page=' + n).then(function (data) {
              if (!Array.isArray(data) || !data.length) return;
              data.forEach(function (r) { r.repo = repo; list.push(r); });
              if (data.length < 100) return;
              return page(n + 1);
            }).catch(function (e) { errors.push({ source: repo, message: String(e.message || e) }); });
          }
          return page(1).then(function () { byRepo[repo] = list; });
        });
      }, Promise.resolve()).then(function () {
        var computed = root.FeedCore.computeProducts(reg, byRepo);
        var split = root.FeedCore.splitUnplaced(reg, computed.all, computed.placed);
        return ownBuild().then(function (own) {
          var hubReg = (reg && reg.hub) || {};
          var newest = newestHub(byRepo);
          var data = {
            products: computed.products, unplaced: split.unplaced, excluded: split.excluded,
            errors: errors, registryFrom: 'remote', fetchedAt: new Date().toISOString(),
            // What this page is, in its own words: the version and commit it was stamped with when it was
            // deployed, and the newest hub release there is. A page that cannot name its own build leaves
            // the only proof to whoever reads the served bytes, and nobody can do that from a phone.
            hub: {
              version: (own && own.version) || hubReg.version || null,
              commit: (own && own.commit) || null,
              generated: (own && own.generated) || null,
              newest: newest ? newest.version : (hubReg.newest || null),
              tag: newest ? newest.tag : (hubReg.tag || null),
              apk: newest ? newest.apk : null,
              files: newest ? newest.files : null,
              releasePage: newest ? newest.release : null,
              release: (own && own.release) || null
            }
          };
          mem = { at: Date.now(), data: data };
          writeJSON(KEY_CACHE, data);
          return { ok: true, data: data };
        });
      });
    }).catch(function (e) {
      var cached = readJSON(KEY_CACHE, null);
      if (cached) return { ok: true, data: cached, stale: true };
      return { ok: false, error: String(e.message || e) };
    });
  }

  root.HubFeed = {
    loadFeed: loadFeed,
    installed: function () { return readJSON(KEY_INSTALLED, {}); },
    remember: function (id, rec) {
      var map = readJSON(KEY_INSTALLED, {});
      map[id] = rec;
      writeJSON(KEY_INSTALLED, map);
    },
    lastFeed: function () { return mem && mem.data; }
  };
})(window);
