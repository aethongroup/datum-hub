// The desktop package has to be able to say what it is without an environment variable being set for it.
//
// The installed 1.1.21 wrote "start DATUM hub 1.1.21 build unlabelled on linux-x64" into its own log,
// because the only source of a build id was BUILD_ID in the build process's environment - which is gone
// once the app is installed. The phone package has carried two documents for a while; the desktop one
// carried none.
//
// This runs the generator the packaging step runs and asserts what it wrote, rather than describing it:
// the two documents must agree about the build, the version and the code, and the identity document must
// keep the publisher separate from the source, because those are the two commits a reader compares.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const script = path.join(root, 'desktop-identity.mjs');
const hub = '7dba9feafdd252d506040fc0bcd46f8db60e5ab3';
const publisher = '723c12ab84184ecf55870c19d75e76525ea39126';

const run = (args) => execFileSync(process.execPath, [script, ...args], { encoding: 'utf8', stdio: 'pipe' });

const out = mkdtempSync(path.join(os.tmpdir(), 'desk-id-'));
run(['--version', '1.1.21', '--commit', hub, '--publisher-commit', publisher,
     '--run-id', '50805869297', '--site', 'https://datum-hub-4o8.pages.dev', '--out-dir', out]);

const identity = JSON.parse(readFileSync(path.join(out, 'build-identity.json'), 'utf8'));
const versionDoc = JSON.parse(readFileSync(path.join(out, 'version.json'), 'utf8'));

const same = (field) => {
  if (identity[field] !== versionDoc[field]) {
    throw new Error(`the two documents disagree about ${field}: ${JSON.stringify(identity[field])} and ${JSON.stringify(versionDoc[field])}`);
  }
};
['product', 'version', 'build', 'commit', 'versionCode'].forEach(same);

if (identity.versionCode !== 10121) throw new Error('versionCode for 1.1.21 came out ' + identity.versionCode + ', and the phone package of the same version reads 10121');
if (!identity.publisher_commit) throw new Error('the identity document does not name the workflow that published it');
if (identity.publisher_commit === identity.commit) throw new Error('publisher_commit equals commit, so it states nothing');
if (!identity.runId || !identity.site) throw new Error('the identity document lost the run or the site it was built for');

// A caller that passes the same commit twice is told, rather than shipped a field that means nothing.
{
  let refused = false;
  try { run(['--version', '1.1.21', '--commit', hub, '--publisher-commit', hub, '--out-dir', out]); }
  catch (e) { refused = /states nothing/.test(String(e.stderr || e.message)); }
  if (!refused) throw new Error('a publisher equal to the source commit was accepted');
}
// A branch name is not a commit, and the document is read by people deciding what they are holding.
{
  let refused = false;
  try { run(['--version', '1.1.21', '--commit', hub, '--publisher-commit', 'main', '--out-dir', out]); }
  catch (e) { refused = /40-character sha/.test(String(e.stderr || e.message)); }
  if (!refused) throw new Error('a branch name was accepted as a publisher commit');
}

console.log('PASS: the desktop package can name its build, its source and its publisher, and the two documents agree');
