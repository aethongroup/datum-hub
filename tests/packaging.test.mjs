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

// The identity documents are generated into ui/ by desktop-identity.mjs before the packager runs, so they
// are not in a clean tree and the rule above cannot name them as files. What is checked instead is the
// declaration: the packager ships ui/**, the generator writes there, and the generator's two outputs are
// the two documents an installed copy is asked about. A generator that stopped writing one of them would
// leave the package unable to answer, and nothing else in the repository would notice.
{
  const covers = files.some(f => f === 'ui/**/*' || f === 'ui/**');
  if (!covers) throw new Error('build.files no longer ships ui/**, so the identity documents would not be packaged');
  const gen = readFileSync(path.join(root, 'desktop-identity.mjs'), 'utf8');
  for (const name of ['build-identity.json', 'version.json']) {
    if (!gen.includes(name)) throw new Error('desktop-identity.mjs no longer writes ' + name + ', and the package is expected to carry it');
  }
  const main = readFileSync(path.join(root, 'main.js'), 'utf8');
  if (!/build-identity\.json/.test(main)) throw new Error('main.js no longer reads the identity document, so an installed copy cannot say what it is');
}

console.log('PASS: every relative import in a shipped file is a shipped file, every declared file exists, and the identity documents are generated where the packager ships');
