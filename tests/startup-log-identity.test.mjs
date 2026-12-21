// The startup line and the App info panel are two statements about one file, so they must agree.
//
// The installed 1.1.22 wrote "start DATUM hub 1.1.22 build unlabelled on linux-x64" into update.log while
// its App info named vdcfa391 from the package document. Both were true statements about different inputs:
// the log read an environment variable an installed app does not have. This holds the join - the log line
// takes the build the caller passes, and main.js passes the one it read from the document.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const updater = readFileSync(path.join(root, 'updater.cjs'), 'utf8');
const main = readFileSync(path.join(root, 'main.js'), 'utf8');

if (!/function logStartup\(app, version, platform, build\)/.test(updater)) {
  throw new Error('logStartup no longer takes the build, so the log can only speak about the environment');
}
if (!/const id = build \|\| process\.env\.BUILD_ID \|\| 'unlabelled'/.test(updater)) {
  throw new Error('the log line does not prefer the build it was given, or lost the fallback for a tree run');
}
if (!/logStartup\(app, app\.getVersion\(\), process\.platform \+ '-' \+ process\.arch, identity && identity\.build\)/.test(main)) {
  throw new Error('main.js does not pass the identity document build to the startup log, so the two statements can disagree again');
}
console.log('PASS: the startup log names the same build the package document does');
