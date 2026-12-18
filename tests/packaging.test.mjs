// What the packager ships, checked against what the code imports.
//
// 1.1.19 shipped main.js calling await import('./resolve.mjs') and an asar with no resolve.mjs in it, because
// build.files in package.json listed the app's files by hand and the new module was never added. At runtime
// that import throws, probeInstalled catches it and answers "not installed" for everything - so a build that
// was meant to find installed programs could not find any, and the state file it used to trust was skipped
// too. Nothing in the repository could have caught it: every test ran against the tree, where the file exists.
//
// So this test reads the list the packager uses, not the tree. A module that is imported but not declared is
// a file that exists on disk and not on his machine.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const files = (pkg.build && pkg.build.files) || [];
if (!files.length) throw new Error('package.json declares no build.files, so nothing here is checked');

// A declaration covers a path when it names it exactly, names its directory with /**/* or /**, or ends in *.
const covered = p => files.some(f => {
  if (f === p) return true;
  if (f.endsWith('/**/*') || f.endsWith('/**')) return p.startsWith(f.replace(/\/(\*\*\/\*|\*\*)$/, '/'));
  if (f.endsWith('*')) return p.startsWith(f.slice(0, -1));
  return false;
});

// Every file the packager names must exist, or the build ships a manifest with holes in it.
for (const f of files) {
  if (f.includes('*')) continue;
  if (!existsSync(path.join(root, f))) throw new Error('build.files names ' + f + ', which is not in the tree');
}

// Every relative import in a shipped file must be a shipped file.
const shipped = files.filter(f => !f.includes('*') && /\.(c|m)?js$/.test(f));
const seen = new Set();
for (const file of shipped) {
  // Comments carry example imports - updater.cjs documents one in a comment - and a comment ships nothing.
  const src = readFileSync(path.join(root, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  const re = /(?:from\s*|import\s*\(\s*|require\s*\(\s*)['"]\.\/([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(src))) {
    const spec = m[1];
    if (spec.startsWith('..')) throw new Error(file + ' reaches outside the package with ./' + spec);
    if (covered(spec)) continue;
    seen.add(spec);
    console.error('FAIL: ' + file + " imports './" + spec + "', which build.files does not ship.");
  }
}
if (seen.size) {
  console.error('\nbuild.files: ' + JSON.stringify(files));
  throw new Error('the package would be missing ' + [...seen].join(', ') + ' - add it to build.files in package.json');
}
console.log('PASS: every relative import in a shipped file is a shipped file, and every declared file exists');
