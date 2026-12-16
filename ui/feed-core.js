// How a product's builds are worked out from the fleet's releases. One copy, used by the desktop
// app (require) and by the phone build (window.FeedCore), so the two cannot drift apart.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FeedCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // What "the build" means per platform: the newest one that can actually be run from there.
  // An AppImage beats a .deb because it can be launched and tracked; a .deb only hands off.
  var PREF = {
    linux: [['.appimage'], ['.deb'], ['.rpm']],
    windows: [['.exe'], ['.msi']],
    macos: [['.dmg'], ['.pkg']],
    android: [['.apk']]
  };

  function platformOf(name) {
    var n = String(name || '').toLowerCase();
    if (n.endsWith('.apk')) return 'android';
    if (n.endsWith('.exe') || n.endsWith('.msi')) return 'windows';
    if (n.endsWith('.dmg') || n.endsWith('.pkg')) return 'macos';
    if (n.endsWith('.appimage') || n.endsWith('.deb') || n.endsWith('.rpm')) return 'linux';
    return null;
  }

  function versionOf(release) {
    var tag = (release && release.tag_name) || '';
    var m = tag.match(/v?(\d+\.\d+(?:\.\d+)?(?:[-+][0-9a-zA-Z.\-]+)?)/);
    return m ? m[1] : tag;
  }

  // A product either owns a repo outright, or claims tag prefixes inside the shared fleet repo.
  function releasesFor(product, byRepo, all) {
    if (product.repo) return byRepo[product.repo] || [];
    return all.filter(function (r) {
      return (product.prefixes || []).some(function (pre) {
        return String(r.tag_name || '').indexOf(pre) === 0;
      });
    });
  }

  function computeProducts(registry, byRepo) {
    var noFrame = registry.noFrame || [];
    var all = [];
    Object.keys(byRepo).forEach(function (repo) { all = all.concat(byRepo[repo]); });
    var products = [];
    var placed = {};
    (registry.products || []).forEach(function (p) {
      var mine = releasesFor(p, byRepo, all);
      mine.forEach(function (r) { placed[r.repo + ' ' + r.tag_name] = true; });
      var cands = {};
      mine.forEach(function (r) {
        var when = r.published_at || r.created_at || '';
        (r.assets || []).forEach(function (a) {
          var plat = platformOf(a.name);
          if (!plat) return;
          (cands[plat] = cands[plat] || []).push({
            platform: plat, version: versionOf(r), tag: r.tag_name, published_at: when,
            asset: a.name, size: a.size, url: a.browser_download_url, release: r.html_url
          });
        });
      });
      var builds = {};
      Object.keys(cands).forEach(function (plat) {
        var list = cands[plat];
        var ranks = PREF[plat] || [[]];
        for (var i = 0; i < ranks.length; i++) {
          var exts = ranks[i];
          var subset = list.filter(function (x) {
            return exts.some(function (e) { return x.asset.toLowerCase().endsWith(e); });
          });
          if (!subset.length) continue;
          subset.sort(function (a, b) { return a.published_at < b.published_at ? 1 : -1; });
          builds[plat] = subset[0];
          break;
        }
      });
      var list = Object.keys(builds).map(function (k) { return builds[k]; });
      list.sort(function (a, b) { return a.published_at < b.published_at ? 1 : -1; });
      products.push({
        id: p.id, name: p.name, site: !!p.site, web: p.web || null, icon: p.icon || null,
        frameable: noFrame.indexOf(p.id) === -1,
        builds: builds,
        newest: list[0] || null,
        desktop: ['windows', 'linux', 'macos'].map(function (k) { return builds[k]; })
          .filter(Boolean).sort(function (a, b) { return a.published_at < b.published_at ? 1 : -1; })[0] || null,
        mobile: builds.android || null
      });
    });
    return { products: products, placed: placed, all: all };
  }

  // A build that belongs to no product is reported, not hidden - but programs kept out of the hub
  // and pipeline tags (payloads, CI stamps, setup kits) are named so the warning stays meaningful.
  function splitUnplaced(registry, all, placed) {
    var notInHub = registry.notInHub || [];
    var infra = (registry.infraPatterns || []).map(function (p) { return new RegExp(p); });
    var excluded = [];
    var unplaced = [];
    all.forEach(function (r) {
      if (placed[r.repo + ' ' + r.tag_name]) return;
      var tag = String(r.tag_name || '');
      var isOut = notInHub.some(function (g) {
        return (g.prefixes || []).some(function (pre) { return tag.indexOf(pre) === 0; });
      });
      if (isOut) { excluded.push({ repo: r.repo, tag: tag, published_at: r.published_at }); return; }
      var isInfra = infra.some(function (re) { return re.test(tag); });
      if (isInfra) return;
      unplaced.push({ repo: r.repo, tag: tag, published_at: r.published_at });
    });
    return { unplaced: unplaced, excluded: excluded };
  }

  return {
    PREF: PREF, platformOf: platformOf, versionOf: versionOf,
    releasesFor: releasesFor, computeProducts: computeProducts, splitUnplaced: splitUnplaced
  };
});
