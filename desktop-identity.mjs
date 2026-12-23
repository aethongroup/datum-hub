// What the desktop package is, written into the tree electron-builder packs and never into the
// committed one.
//
// The phone package can say which build it is: the workflow writes ui/build-identity.json and the APK
// carries assets/version.json beside it, and on 2026-12-21 the two were made to agree on the derived
// build id. The desktop package could not. Its build id came from BUILD_ID in the build process's
// environment, which is gone the moment the app is installed - so the installed 1.1.21 wrote
// "start DATUM hub 1.1.21 build unlabelled on linux-x64" into its own log, and the App info panel
// dropped the build row entirely because there was nothing true to put in it.
//
// So the desktop artifact carries the same two documents, written by the same call, which is what
// stops them disagreeing: version.json is the package's own statement of what it is, and
// build-identity.json adds the two commits that are never the same fact - the source tree it was made
// from and the workflow that published it.
//
// Run as:
//   node desktop-identity.mjs --version 1.1.21 --commit <hub sha> --publisher-commit <workflow sha>
//        [--build v1234567] [--run-id 123] [--built 2026-12-21T13:00:00Z] [--site https://...]
import fs from 'node:fs';
import path from 'node:path';

function arg(name, fallback = null) {
  const i = process.argv.indexOf('--' + name);
  return i === -1 ? fallback : process.argv[i + 1];
}

const version = arg('version');
if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
  console.error(`desktop-identity: the version has to look like 1.0.0, got '${version}'`);
  process.exit(1);
}
const commit = arg('commit');
if (!/^[0-9a-f]{40}$/.test(commit || '')) {
  console.error(`desktop-identity: the commit has to be a full 40-character sha, got '${commit}'`);
  process.exit(1);
}
const publisherCommit = arg('publisher-commit');
if (publisherCommit !== null && !/^[0-9a-f]{40}$/.test(publisherCommit)) {
  console.error(`desktop-identity: --publisher-commit has to be a full 40-character sha, got '${publisherCommit}'`);
  process.exit(1);
}
if (publisherCommit && publisherCommit === commit) {
  // Two fields that are always equal are one field with a second name, and the second name is the one a
  // reader trusts. If they are genuinely the same commit, say so by leaving the publisher out.
  console.error('desktop-identity: --publisher-commit equals --commit, so it states nothing; drop it rather than duplicating it');
  process.exit(1);
}

// There is no manifest to read a versionCode out of on the desktop, so it is derived here and only
// here: the phone package's 1.1.21 reads 10121, and a desktop build of the same version reads the same
// number, so one version has one code across the two packages.
const [maj, min, patch] = version.split('.').map(Number);
const versionCode = maj * 10000 + min * 100 + patch;

// A caller with a derived build id passes it, and then the two documents agree by construction. A caller
// without one gets the source commit wearing the id's clothes, which is what build-identity.mjs does for
// the phone package too, and it is labelled the same way so a reader can tell which they are holding.
const build = arg('build') || 'v' + commit.slice(0, 7);

/* THE PACKAGED IDENTITY CARRIES ONLY WHAT DERIVES FROM CONTENT. Measured 2026-12-23: two builds of
   hub-v1.1.25 produced different bytes on all four platforms, and the whole difference inside app.asar was
   this file - build ve7080ba and commit 56991e7 identical, but builtAt, runId and publisher_commit
   different, because they are the wall clock, the run that happened to build it, and whichever commit on
   main dispatched. A release nobody can rebuild cannot honestly claim a content-derived build id, so those
   three are printed to the run's own output and are not written into the package. `site` stays: it is a
   fact about the product, not about the build. main's instruction, 2026-12-23 10:29. */
const doc = {
  product: 'hub',
  version,
  versionCode,
  build,
  commit,
  ...(arg('site') ? { site: arg('site') } : {})
};
console.log('desktop-identity (not packaged): builtAt ' + (arg('built') || new Date().toISOString())
  + (arg('run-id') ? ', run ' + arg('run-id') : '')
  + (publisherCommit ? ', published from ' + publisherCommit : ''));

// version.json is the package's own answer to "what is this", in the shape the other products' packages
// already carry. It is written from the same values as the identity document, so the two cannot say
// different things about one artifact.
const versionDoc = { product: 'hub', version, build, commit, payload: build, versionCode };

const outDir = path.resolve(arg('out-dir', 'ui'));
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'build-identity.json'), JSON.stringify(doc, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'version.json'), JSON.stringify(versionDoc, null, 2) + '\n');
console.log(`desktop-identity: ${path.join(outDir, 'build-identity.json')} and version.json -> ${build} (${version})`);
