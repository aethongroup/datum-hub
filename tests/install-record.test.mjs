// The install record and the re-probe: two defects that were the same mistake seen twice.
//
// 1. On Windows the hub stored the downloaded installer as the program's path, so the card grew a Run button that
//    relaunched the installer - a button that looks like it worked. A handoff we did not watch finish is not an
//    install, and the installer is not the program.
// 2. probeInstalled answered from the hub's own state file, so a program installed any other way was invisible,
//    and a card kept saying what it said when the window was last looked at.
//
// main.js cannot run here (it needs Electron), so this is a source gate on the exact shapes that caused both.
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const main = read('main.js');
const preload = read('preload.js');
const app = read('ui/app.js');
const resolver = read('resolve.mjs');

// --- 1. the .exe/.msi handoff
const exeBranch = main.slice(main.indexOf("lower.endsWith('.exe')"), main.indexOf("lower.endsWith('.dmg')"));
assert.ok(exeBranch.length > 100, 'the .exe branch is gone or moved');
assert.doesNotMatch(exeBranch, /st\.installed\[productId\]\s*=/,
  'the installer is recorded as the installed program again: ' + exeBranch.trim().slice(0, 200));
assert.match(exeBranch, /st\.handoffs\[productId\]\s*=\s*\{[^}]*watched:\s*false/,
  'the handoff is not recorded as unwatched, so nothing can tell it apart from an install');
assert.match(exeBranch, /\['\/S'\]/, 'the installer is started without /S again, which opens a wizard nobody can click');

// --- 2. the resolver is what answers
assert.match(main, /import\('\.\/resolve\.mjs'\)/, 'main.js does not ask the resolver');
assert.match(main, /resolveInstalled\(product, opts\)/, 'main.js builds its own answer instead of the resolver\'s');
const probe = main.slice(main.indexOf('async function probeInstalled'), main.indexOf('async function download'));
assert.doesNotMatch(probe, /^\s*if \(!rec\) return \{ installed: false \};/m,
  'probeInstalled still answers from the state file alone');
assert.match(probe, /pathSource: 'hub-record'/, 'our own record is no longer marked as ours');

// --- 3. the re-probe on focus, all three ends of it
assert.match(main, /win\.on\('focus'[\s\S]{0,120}send\('hub:focus'\)/,
  'the hub does not tell the page it came back to the front');
assert.match(preload, /onFocus:\s*cb\s*=>\s*ipcRenderer\.on\('hub:focus'/, 'the preload does not carry the focus event');
assert.match(app, /window\.hub\.onFocus\([\s\S]{0,200}probeAll\(\)/,
  'the page hears about focus and does not ask the machine again');

// --- 4. a stale answer keeps its evidence, and the card acts on it
assert.match(resolver, /missing:/, 'a stale answer no longer says which file is missing');
assert.match(resolver, /evidence:/, 'a stale answer no longer says which record survived');
assert.match(app, /if \(st\.stale && b\)/, 'the card has no stale branch');
assert.match(app, /staleGone/, 'the card cannot say that the program is not there any more');

console.log('exe branch:', exeBranch.trim().split('\n')[0].trim());
console.log('probe     :', probe.split('\n')[0].trim());
console.log('PASS: the installer is never the program, the machine answers, and focus asks again');
