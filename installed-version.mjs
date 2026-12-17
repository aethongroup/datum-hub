// What version is installed on this machine, read out of the installed artifact.
//
// The update proof for 1.1.15 -> 1.1.16 failed on a log line that said the handoff had started, and a log
// line is a statement about what a process intended. The only statement about the file is the version in
// the package that is actually on disk, so a proof reads this after the installer has run, from the
// installed copy, and fails when it cannot read one - an unreadable version is not a pass.
//
// THIS IS A COPY, AND IT SAYS SO. The canonical reader is tools/release/read-installed-version.mjs in
// aethongroup/aethon-desktop, which handles both the packed app.asar and the unpacked resources/app layout
// and exits 3 with the paths it looked at. This file exists because datum-hub is a separate repository with
// no tools/ of its own, so a build or a proof that runs from this repo alone can still read the installed
// version. A change to one is a change to both: if the fleet tool learns a layout, this learns it too, or
// the hub starts reporting a version it cannot actually read.
//
// Run as: node installed-version.mjs <installed exe | install directory | unpacked app dir>
// Prints one JSON object: {"version":"1.1.16","source":"<file it was read from>"} or exits 1 with
// {"error":"..."} and the reason.
import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2];
if (!target) {
  console.log(JSON.stringify({ error: 'usage: node installed-version.mjs <installed exe | install directory | unpacked app dir>' }));
  process.exit(1);
}

// electron-builder on Windows and Linux puts the app at <install dir>/resources/app; an unpacked tree has
// package.json at its root. Both are the same question, so both are asked in the same order.
const candidates = [
  path.join(target, 'resources', 'app', 'package.json'),
  path.join(target, 'resources', 'app.asar', 'package.json'),
  path.join(target, 'package.json'),
  path.join(path.dirname(target), 'resources', 'app', 'package.json'),
  path.join(path.dirname(target), 'package.json'),
];

for (const file of candidates) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  try {
    const pkg = JSON.parse(raw);
    if (pkg && typeof pkg.version === 'string' && pkg.version) {
      console.log(JSON.stringify({ version: pkg.version, source: file }));
      process.exit(0);
    }
    console.log(JSON.stringify({ error: `the package at ${file} states no version`, source: file }));
    process.exit(1);
  } catch (e) {
    console.log(JSON.stringify({ error: `the package at ${file} is not readable JSON: ${e.message}`, source: file }));
    process.exit(1);
  }
}

console.log(JSON.stringify({
  error: 'no installed package was found - looked for resources/app/package.json beside the exe and package.json in the directory',
  looked: candidates
}));
process.exit(1);
