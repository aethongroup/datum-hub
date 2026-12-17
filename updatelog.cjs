'use strict';
/* One implementation of the updater's own record, for every shell that ships a product.
 *
 * Why one: on 2026-12-12 six products were driven through a real self-update and none of them moved,
 * and four of the six could not say why because they wrote nothing at all. Each shell had grown its own
 * logging - some with a startup line, some only inside the updater, some none - so the same question
 * ("what did it do?") had six different answers, five of them silence.
 *
 * What it records, in the order a support question asks them:
 *   start     that it launched, with product, version, build id and platform - written before anything
 *             else, so a crash still leaves the attempt on disk
 *   check     the URL it asked, before it asks it
 *   feed      what came back
 *   compare   what it compared and what it decided
 *   offer     that it offered, and which version
 *   download  the URL, the sha256 it computed, the sha256 the feed named
 *   handoff   that it handed the install over
 *   error     the stage that failed and why
 *
 * The file is capped so a long-lived install cannot grow it without bound, and a write that fails never
 * changes what the updater does: a read-only profile still updates, it just cannot record it.
 *
 * Usage:
 *   const { createUpdateLog } = require('../../tools/desktop/shell/updatelog.cjs');
 *   const ulog = createUpdateLog({ app, product: 'PRISM' });
 *   ulog.start(process.platform + '-' + process.arch);
 */
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 64 * 1024;

function createUpdateLog({ app, product, buildId }) {
  const fileName = 'update.log';
  const file = () => path.join(app.getPath('userData'), fileName);

  function write(line) {
    try { console.log('[update] ' + line); } catch (e) { /* no console in a packaged app */ }
    try {
      const f = file();
      try { if (fs.statSync(f).size > MAX_BYTES) fs.writeFileSync(f, ''); } catch (e) { /* no file yet */ }
      fs.appendFileSync(f, new Date().toISOString() + ' ' + line + '\n');
    } catch (e) { /* a log that cannot be written must never change the update */ }
  }

  const short = (v, n) => {
    const s = typeof v === 'string' ? v : JSON.stringify(v);
    return s && s.length > (n || 400) ? s.slice(0, n || 400) + '...' : (s || '');
  };

  return {
    file,
    write,
    start: (platform) => write('start ' + product + ' ' + app.getVersion() + ' build ' + (buildId || process.env.BUILD_ID || 'unlabelled') + ' on ' + (platform || (process.platform + '-' + process.arch))),
    check: (url) => write('check: asking ' + url + ' as version ' + app.getVersion()),
    feed: (json) => write('check: feed said ' + short(json)),
    compare: (current, offered) => write('check: comparing ' + current + ' with ' + (offered || 'nothing')),
    decide: (status, detail) => write('check: decided ' + status + (detail ? ' (' + short(detail, 200) + ')' : '')),
    offer: (version) => write('offering ' + version),
    download: (url) => write('download: ' + url),
    verify: (got, want) => write('download: computed sha256 ' + got + ', feed named ' + (want || 'nothing')),
    handoff: () => write('verified; handing the install over'),
    error: (stage, msg) => write(stage + ' failed: ' + short(msg, 300)),
  };
}

module.exports = { createUpdateLog };
