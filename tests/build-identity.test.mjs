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

// 5. THE TWO COMMITS. The package is built from this repository's source and published by another
// repository's workflow, so the document carries both, each under its own field. A reader that
// compares `commit` against the publisher's sha is comparing two different facts - which is what
// refused a good 1.1.20 package on 2026-12-21.
{
  writeFileSync(path.join(root, 'android/app/build.gradle'),
    'android {\n    defaultConfig {\n        versionCode 10115\n        versionName "1.1.15"\n    }\n}\n');
  const publisher = '0d73943fa642fe03afe726aa004c764736de99e2';
  const r = run(['--version', '1.1.15', '--publisher-commit', publisher]);
  assert.equal(r.status, 0, 'the script must accept a publisher commit: ' + r.stderr);
  const doc = JSON.parse(readFileSync(path.join(root, 'ui/build-identity.json'), 'utf8'));
  assert.equal(doc.commit, sha, 'commit is the source the package was made from');
  assert.equal(doc.publisher_commit, publisher, 'publisher_commit is the workflow that published it');
  assert.notEqual(doc.commit, doc.publisher_commit, 'the two fields are two facts, and this case proves they are held apart');
  console.log('both    :', doc.commit, 'made from /', doc.publisher_commit, 'published by');
}

// 6. A publisher commit that is not a commit is refused, so the field cannot hold a guess.
{
  const r = run(['--version', '1.1.15', '--publisher-commit', 'main']);
  assert.notEqual(r.status, 0, 'a branch name must not be accepted where a commit is asked for');
  assert.match(r.stderr, /--publisher-commit has to be a full 40-character sha/);
  console.log('refused :', r.stderr.trim());
}

// 7. THE TWO DOCUMENTS IN ONE PACKAGE MUST AGREE ABOUT ITS BUILD. This file used to derive build from the
// commit, while assets/version.json carries the id derived from the packaged bytes - so one APK stated two
// different builds. On 2026-12-21 the hub's version.json said v88b52e4 and its build-identity.json said
// ve701ba3. A caller that has the derived id passes it, and the two agree.
{
  const r = run(['--version', '1.1.15', '--build', 'v88b52e4']);
  assert.equal(r.status, 0, 'the script must accept a derived build id: ' + r.stderr);
  const doc = JSON.parse(readFileSync(path.join(root, 'ui/build-identity.json'), 'utf8'));
  assert.equal(doc.build, 'v88b52e4', 'the document states the id the caller derived from the packaged bytes');
  assert.notEqual(doc.build, 'v' + sha.slice(0, 7), 'and not the commit wearing a build id clothes');
  console.log('agree   :', doc.build, 'is the derived id, not the commit');
}

rmSync(root, { recursive: true, force: true });
console.log('PASS: the package states product, version, versionCode, build, commit, publisher_commit, builtAt, runId and site');
