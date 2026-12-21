// What the phone package is, written into the tree the APK packages at build time and never into the
// committed one.
//
// The fleet rule is tools/release/BUILD-IDENTITY.md: a build id lives in the built tree, because an id in
// a committed tree is a claim about bytes that stopped being those bytes the moment anyone edited the
// file. So this runs after android-apply.mjs and before `npx cap sync android`, which is what copies ui/
// into the package as assets/public/. Nothing here is typed in by hand.
//
// The document is the shape the other products' packages already carry - IDENT, LUCID, EON and NUR all
// ship assets/build-identity.json with product, version, versionCode and the commit. The hub has no
// content-addressed page id, so its build is the commit it was cut from, in the same v<short> form.
//
// Run as:
//   node build-identity.mjs --version 1.1.15 --commit <40 hex> [--run-id <id>] [--out ui/build-identity.json]
import fs from 'node:fs';
import path from 'node:path';

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i === -1 ? fallback : process.argv[i + 1];
}

const version = arg('version');
if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
  console.error(`build-identity: the version has to look like 1.0.0, got '${version}'`);
  process.exit(1);
}

const commit = arg('commit');
if (!/^[0-9a-f]{40}$/.test(commit || '')) {
  console.error(`build-identity: the commit has to be a full 40-character sha, got '${commit}'`);
  process.exit(1);
}

// THE SECOND COMMIT, and it is not a copy of the first. The package is built from this repository's
// source and published by aethon-desktop's workflow, so two commits describe the same file: `commit`
// is the source it was made from, `publisher_commit` is the workflow commit that ran the build.
// Neither replaces the other, and a reader that compares one against the other is comparing two
// different facts. On 2026-12-21 aethon-desktop's android leg did exactly that - it wrote `commit`
// from the pinned hub sha and then refused the package because that sha was not the workflow's own -
// so the check could not pass on any dispatch. It carries both now, and each is asserted against its
// own field.
// THE BUILD ID, WHEN THE CALLER HAS ONE. This document used to state build = 'v' + the first seven
// characters of the commit, which is not a build id - it is the commit wearing a build id's clothes. Once
// the package also carries assets/version.json with the id derived from the bytes it packages, the two
// documents disagreed about the same APK: on 2026-12-21 the hub's version.json said v88b52e4 and this file
// said ve701ba3. Two documents, two answers, one package. The caller passes the derived id and the two
// agree; without it the old shape stands, so nothing that reads this file changes on its own.
const buildArg = arg('build', null);
const publisherCommit = arg('publisher-commit', null);
if (publisherCommit !== null && !/^[0-9a-f]{40}$/.test(publisherCommit)) {
  console.error(`build-identity: --publisher-commit has to be a full 40-character sha, got '${publisherCommit}'`);
  process.exit(1);
}

// The versionCode is read out of the gradle file android-apply.mjs just wrote, not computed again. A
// second derivation is a second answer, and the document would then be able to disagree with the
// manifest about the same package.
const gradlePath = path.resolve(arg('gradle', 'android/app/build.gradle'));
if (!fs.existsSync(gradlePath)) {
  console.error(`build-identity: missing ${gradlePath} - was android-apply.mjs run?`);
  process.exit(1);
}
const gradle = fs.readFileSync(gradlePath, 'utf8');
const code = gradle.match(/versionCode\s+(\d+)/);
const name = gradle.match(/versionName\s+"([^"]*)"/);
if (!code) {
  console.error('build-identity: the gradle file states no versionCode, so the package has no identity to state');
  process.exit(1);
}
if (!name || name[1] !== version) {
  console.error(`build-identity: the manifest says versionName "${name ? name[1] : ''}" and this build is ${version}`);
  process.exit(1);
}

// The address the package opens, taken from the config the package is built with, so the document cannot
// name a site the app does not point at.
let site = null;
try {
  const cap = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  site = (cap && cap.server && cap.server.url) || null;
} catch (e) {
  site = null;
}

const runId = arg('run-id', null);
const builtAt = arg('built', null) || new Date().toISOString();

const doc = {
  product: 'hub',
  version,
  versionCode: Number(code[1]),
  build: buildArg || 'v' + commit.slice(0, 7),
  commit,
  ...(publisherCommit ? { publisher_commit: publisherCommit } : {}),
  builtAt,
  ...(runId ? { runId } : {}),
  ...(site ? { site } : {})
};

const out = path.resolve(arg('out', 'ui/build-identity.json'));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
console.log(`build-identity: ${out} -> ${JSON.stringify(doc)}`);
