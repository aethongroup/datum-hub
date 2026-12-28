#!/usr/bin/env node
/* The hub answers a path that cannot exist with data - proved locally, on every run.
 *
 * The fleet sweep (aethon-desktop's tools/ci/catchall-audit.py) measures what a LIVE host answers. This is the
 * other half: it drives the handler this repository deploys against two local hosts, one that answers every
 * path with the shell at 200 and one that answers every path with a JSON 404, and requires the handler to treat
 * a data path differently from a page path. It is the same shape as aethon-desktop's
 * tools/release/catchall-data-path.test.mjs, which proved it for DATUM TV and IDENT.
 *
 * A handler that passes everything through fails the data cases. A handler that answers 404 to everything fails
 * the page cases - which is the constraint this fix must not break, because the chooser is a page. --selftest
 * runs the deliberately naive passthrough and requires it to fail exactly the cases it must fail.
 *
 * usage: node tests/catchall.test.mjs [--selftest]
 * exit:  0 every case held, 1 a case failed, 3 the handler could not be loaded
 */
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SELFTEST = process.argv.includes('--selftest');

function serve(kind) {
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://127.0.0.1').pathname;
    if (kind === 'shell') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><body>the chooser</body></html>');
      return;
    }
    if (kind === 'file') {
      if (p === '/style.css') { res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' }); res.end('body{color:#000}'); return; }
      if (p === '/app.js') { res.writeHead(200, { 'content-type': 'application/javascript' }); res.end('console.log(1)'); return; }
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><body>the chooser</body></html>');
      return;
    }
    if (kind === 'data' && p === '/build.json') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ commit: '9c030dbb' }));
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'not found', path: p }));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const base = (s) => 'http://127.0.0.1:' + s.address().port;

async function loadHandler() {
  const mod = await import(pathToFileURL(path.join(ROOT, 'functions', '[[path]].js')).href);
  return async (p, host) => {
    const request = new Request(host + p);
    const context = { request, next: async () => fetch(host + p) };
    return mod.onRequest(context);
  };
}

/* A handler that does nothing, kept as the negative case: if the gate cannot fail on this, it is not a gate. */
const passthrough = async (p, host) => fetch(host + p);

// [name, path, host, wantStatus, wantType, a passthrough handler must fail this one]
const CASES = [
  ['a missing .json is not the chooser', '/nope.json', 'shell', 404, 'application/json', true],
  ['a missing .js is not the chooser', '/missing/app.js', 'shell', 404, 'application/json', true],
  ['a missing .css is not the chooser', '/nope.css', 'shell', 404, 'application/json', true],
  ['a real stylesheet passes through', '/style.css', 'file', 200, 'text/css', false],
  ['a real script passes through', '/app.js', 'file', 200, 'application/javascript', false],
  ['an unmatched /api route answers JSON', '/api/nope', 'shell', 404, 'application/json', true],
  ['a page route still answers the page', '/pricing', 'shell', 200, 'text/html', false],
  ['the site root still answers the chooser', '/', 'shell', 200, 'text/html', false],
  ['a real document is not touched', '/build.json', 'data', 200, 'application/json', false],
  ['a JSON 404 stays a JSON 404', '/nope.json', 'json', 404, 'application/json', false],
];

async function run() {
  const shell = await serve('shell');
  const json = await serve('json');
  const data = await serve('data');
  const file = await serve('file');
  const hosts = { shell: base(shell), json: base(json), data: base(data), file: base(file) };
  let handler;
  if (SELFTEST) handler = passthrough;
  else {
    try { handler = await loadHandler(); }
    catch (e) { console.log('COULD NOT LOAD: functions/[[path]].js - ' + e.message); shell.close(); json.close(); data.close(); file.close(); return 3; }
  }
  let fails = 0, mustFailTotal = 0, mustFailPassed = 0;
  for (const [name, p, hostKind, wantStatus, wantType, mustFail] of CASES) {
    let gotStatus = 0, gotType = '';
    try {
      const res = await handler(p, hosts[hostKind]);
      gotStatus = res.status;
      gotType = (res.headers.get('content-type') || '').split(';')[0].trim();
    } catch (e) { gotType = 'THREW: ' + e.message; }
    const ok = gotStatus === wantStatus && gotType === wantType;
    if (!ok) fails++;
    if (mustFail) { mustFailTotal++; if (ok) mustFailPassed++; }
    console.log('%s %s %s want %d %s, got %d %s',
      (ok ? 'PASS' : 'FAIL').padEnd(4), name.padEnd(38), p.padEnd(20), wantStatus, wantType, gotStatus, gotType || '(none)');
  }
  shell.close(); json.close(); data.close(); file.close();
  if (SELFTEST) {
    const ok = mustFailPassed === 0 && fails === mustFailTotal;
    console.log('%s --selftest: a passthrough handler failed %d of %d case(s) it must fail, and %d of %d it must leave alone',
      ok ? 'PASS' : 'FAIL', mustFailTotal - mustFailPassed, mustFailTotal, fails - (mustFailTotal - mustFailPassed), CASES.length - mustFailTotal);
    return ok ? 0 : 1;
  }
  console.log('%d/%d case(s) passed', CASES.length - fails, CASES.length);
  return fails ? 1 : 0;
}

run().then((rc) => process.exit(rc)).catch((e) => { console.log('COULD NOT RUN: ' + e.message); process.exit(3); });
