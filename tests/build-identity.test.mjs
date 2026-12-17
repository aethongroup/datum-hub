// The phone package states what it is, and it states it from the files the build actually wrote.
//
// A person holding an APK could not tell 1.1.15 from 1.1.14: no version.json, no build meta, nothing but
// the file name. This runs the script the android leg runs, against a tree shaped like the one the leg
// has at that moment, and then reads the document back. The refusals matter as much as the fields: a
// versionCode recomputed instead of read, or a manifest that disagrees with the version, would be a
// document that argues with the package it sits in.
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert';

const script = new URL('../build-identity.mjs', import.meta.url).pathname;
const sha = 'b4be4290486cf6c3e925e609156752bb6dc86b3c';
const root = mkdtempSync(path.join(tmpdir(), 'hub-identity-'));
mkdirSync(path.join(root, 'android/app'), { recursive: true });
writeFileSync(path.join(root, 'android/app/build.gradle'),
  'android {\n    defaultConfig {\n        versionCode 10115\n        versionName "1.1.15"\n    }\n}\n');
writeFileSync(path.join(root, 'capacitor.config.json'),
  JSON.stringify({ appId: 'group.datum.hub', webDir: 'ui', server: { url: 'https://datum-hub-4o8.pages.dev' } }));

const run = extra => spawnSync(process.execPath, [script, '--commit', sha, '--built', '2026-12-17T13:00:00.000Z', ...extra],
  { cwd: root, encoding: 'utf8' });

// 1. The document the leg writes, read back field by field.
{
  const r = run(['--version', '1.1.15', '--run-id', '50061010201']);
  assert.equal(r.status, 0, 'the script must write the document: ' + r.stderr);
  const out = path.join(root, 'ui/build-identity.json');
  assert.ok(existsSync(out), 'ui/build-identity.json must exist, because that is what cap sync packages');
  const doc = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(doc.product, 'hub');
  assert.equal(doc.version, '1.1.15');
  assert.equal(doc.versionCode, 10115, 'read from the manifest, not recomputed');
  assert.equal(doc.build, 'vb4be429');
  assert.equal(doc.commit, sha);
  assert.equal(doc.builtAt, '2026-12-17T13:00:00.000Z');
  assert.equal(doc.runId, '50061010201');
  assert.equal(doc.site, 'https://datum-hub-4o8.pages.dev');
  console.log('written:', JSON.stringify(doc));
}

// 2. A manifest that says another version is a package that disagrees with itself: refuse it.
{
  writeFileSync(path.join(root, 'android/app/build.gradle'), 'versionCode 10115\nversionName "1.1.14"\n');
  const r = run(['--version', '1.1.15']);
  assert.notEqual(r.status, 0, 'a manifest naming 1.1.14 must not be stamped 1.1.15');
  assert.match(r.stderr, /versionName "1\.1\.14" and this build is 1\.1\.15/);
  console.log('refused :', r.stderr.trim());
}

// 3. No versionCode in the manifest means no identity to state: refuse rather than invent one.
{
  writeFileSync(path.join(root, 'android/app/build.gradle'), 'versionName "1.1.15"\n');
  const r = run(['--version', '1.1.15']);
  assert.notEqual(r.status, 0, 'a manifest with no versionCode must not get one from this script');
  assert.match(r.stderr, /states no versionCode/);
  console.log('refused :', r.stderr.trim());
}

// 4. A version that is not a version is refused before anything is written.
{
  const r = run(['--version', 'latest']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /has to look like 1\.0\.0/);
  console.log('refused :', r.stderr.trim());
}

rmSync(root, { recursive: true, force: true });
console.log('PASS: the package states product, version, versionCode, build, commit, builtAt, runId and site');
