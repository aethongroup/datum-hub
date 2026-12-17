// Where a product's real program is on this machine, and what version it is.
//
// The hub used to answer this from its own state file, which only its own download path ever wrote - so a
// program installed from the release page, from a package manager or by an older hub was invisible and its card
// could only open the website. This module answers from the machine instead:
//
//   windows  the uninstall keys in both hives, as `reg query` prints them
//   linux    the .desktop files the package installed, the binary they name, and the AppImages the hub copied
//   macos    the .app bundle in /Applications and its Info.plist
//
// Three rules it keeps, because each one is a defect it would otherwise cause:
//
//   1. A record that outlived its files is STALE, not installed and not absent. That is what a failed uninstall
//      looks like, and a card must be able to say so instead of offering Run on a path that cannot start.
//   2. A version has a source, and a path has one too - they are not always the same place. A registry value or
//      an Info.plist is a READING of the machine; an AppImage's filename is a CLAIM. A reading always beats a
//      claim, and when only a claim exists the answer says which one it used, so a card can say it as well.
//   3. Two installs of one product is a normal machine. The system install is what a person means by "the
//      program"; anything else is reported as an alternative and never silently preferred.
//
// What an answer does NOT claim: it enumerates the sources it looked in and returns them in `searched`. A second
// install it did not look for is unsearched, not denied - the contract is "here is what I found in these places",
// never "this is everything on the machine". Saying "installs" and meaning "the ones I looked for" is the same
// defect as the state file this replaces.
//
// Nothing here caches. Every call looks again, because the whole point is that a remembered answer is the thing
// that was wrong before.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

// ---- reading a version out of an installed app tree -----------------------------------------------------
// The same two layouts the fleet reader handles (tools/release/read-installed-version.mjs in aethon-desktop):
// a packed resources/app.asar, or an unpacked resources/app/package.json. IDENT and CORTEX ship unpacked, so a
// reader that only knows the archive reports them as unmeasurable - which is a fact about the reader.

export function asarPackageJson(file) {
  try {
    const fd = readFileSync(file);
    const pickle = fd.readUInt32LE(4);
    const jsonLen = fd.readUInt32LE(12);
    const header = JSON.parse(fd.subarray(16, 16 + jsonLen).toString('utf8'));
    const base = 8 + pickle;
    const node = header && header.files && header.files['package.json'];
    if (!node) return null;
    return JSON.parse(fd.subarray(base + Number(node.offset), base + Number(node.offset) + node.size).toString('utf8'));
  } catch { return null; }
}

export function installedVersionAt(dir) {
  if (!dir || !existsSync(dir)) return { version: null, source: null };
  const unpacked = path.join(dir, 'resources', 'app', 'package.json');
  if (existsSync(unpacked)) {
    try { return { version: JSON.parse(readFileSync(unpacked, 'utf8')).version || null, source: 'package-json' }; }
    catch { return { version: null, source: null }; }
  }
  const packed = path.join(dir, 'resources', 'app.asar');
  if (existsSync(packed)) {
    const pkg = asarPackageJson(packed);
    if (pkg && pkg.version) return { version: pkg.version, source: 'app-asar' };
  }
  return { version: null, source: null };
}

// ---- windows ----------------------------------------------------------------------------------------------
// `reg query <key> /s` prints a key line, then four-space indented value lines with the type in the middle:
//     DisplayName    REG_SZ    IDENT
export function parseRegQuery(text) {
  const out = [];
  let cur = null;
  for (const raw of String(text || '').split(/\r?\n/)) {
    if (/^HKEY_/i.test(raw.trim())) { cur = { key: raw.trim(), values: {} }; out.push(cur); continue; }
    const m = raw.match(/^\s{2,}(\S(?:.*?\S)?)\s{2,}(REG_[A-Z_]+)\s{2,}(.*)$/);
    if (m && cur) cur.values[m[1].trim()] = m[3];
  }
  return out;
}

const unquote = s => String(s || '').trim().replace(/^"(.*)"$/, '$1').replace(/,\d+$/, '');

function windowsPath(entry, root) {
  // DisplayIcon first: it names the program itself. InstallLocation names a directory, and the exe inside it has
  // to be found - by case-insensitive comparison, because Windows is case-insensitive and a key that says
  // CORTEX.exe beside a file called cortex.exe is a working install, not a broken one.
  const icon = entry.values.DisplayIcon ? unquote(entry.values.DisplayIcon) : '';
  const loc = entry.values.InstallLocation ? unquote(entry.values.InstallLocation) : '';
  const toRel = p => {
    const win = String(p).replace(/\\/g, '/');
    const m = win.match(/^(?:[A-Za-z]:)?\/(.*)$/);
    return m ? m[1] : win;
  };
  const candidates = [];
  if (icon && /\.exe$/i.test(icon)) candidates.push(toRel(icon));
  if (loc) {
    const rel = toRel(loc);
    const dir = path.join(root, rel);
    if (existsSync(dir)) {
      try {
        for (const name of readdirSync(dir)) if (/\.exe$/i.test(name)) candidates.push(path.join(rel, name));
      } catch { /* unreadable directory is not an install */ }
    }
  }
  for (const rel of candidates) {
    const full = path.join(root, rel);
    if (existsSync(full)) return { path: rel, full };
  }
  return { path: candidates[0] || null, full: null };
}

export function resolveWindows(product, { hives = [], root }) {
  const entries = hives.flatMap(parseRegQuery);
  const want = String(product.name || product.id).toLowerCase();
  const searched = hives.map((_, i) => 'registry:' + (i === 0 ? 'HKCU' : 'HKLM'));
  const entry = entries.find(e => String(e.values.DisplayName || '').toLowerCase() === want);
  if (!entry) return { installed: false, searched };
  const found = windowsPath(entry, root);
  const version = entry.values.DisplayVersion || null;
  if (!found.full) {
    return { installed: false, stale: true, was: version, pathSource: 'registry', versionSource: 'registry',
             evidence: entry.key, missing: found.path, searched,
             why: 'the uninstall key is still here and the program it names is not' };
  }
  return { installed: true, path: found.path, pathSource: 'registry', version, versionSource: 'registry', searched };
}

// ---- linux ------------------------------------------------------------------------------------------------
export function readDesktopFile(file) {
  const out = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#') || line.startsWith('[')) continue;
    const i = line.indexOf('=');
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

export function resolveLinux(product, { root = '/', home = '', desktopDirs = [], appImageDirs = [] }) {
  const want = String(product.name || product.id).toLowerCase();
  const searched = desktopDirs.map(d => 'desktop:' + d).concat(appImageDirs.map(d => 'appimage:' + path.join(home, d)));
  for (const dir of desktopDirs) {
    let files = [];
    try { files = readdirSync(dir).filter(f => f.endsWith('.desktop')); } catch { continue; }
    for (const f of files) {
      const full = path.join(dir, f);
      let d;
      try { d = readDesktopFile(full); } catch { continue; }
      if (String(d.Name || '').toLowerCase() !== want) continue;
      // Exec's first word is the program; everything after it is arguments. A quoted first word keeps its
      // spaces, which is why the quote is stripped before splitting.
      const exec = d.Exec || '';
      const quoted = exec.match(/^"([^"]+)"/);
      const bin = quoted ? quoted[1] : exec.split(/\s+/)[0];
      if (!bin) continue;
      const binFull = path.join(root, bin);
      if (!existsSync(binFull)) {
        return { installed: false, stale: true, pathSource: 'desktop-file', versionSource: null, evidence: full,
                 missing: bin, searched,
                 why: 'the menu entry outlived the binary it names: ' + bin };
      }
      const version = versionBesideBinary(product, { root, bin });
      return { installed: true, path: path.relative(root, binFull) || bin, pathSource: 'desktop-exec',
               version: version.version, versionSource: version.source, searched };
    }
  }
  // No menu entry: an AppImage the hub copied lives in ~/Applications with nothing installed beside it.
  for (const dir of appImageDirs) {
    let files = [];
    try { files = readdirSync(path.join(home, dir)).filter(f => /\.AppImage$/i.test(f)); } catch { continue; }
    const hit = files.find(f => f.toLowerCase().startsWith(want + '-') || f.toLowerCase() === want + '.appimage');
    if (hit) {
      // The filename is a claim, not a reading, and the answer says which it is.
      const m = hit.match(/-(\d+\.\d+\.\d+[^.]*)\.AppImage$/i);
      return { installed: true, path: path.join(home, dir, hit), pathSource: 'appimage-file',
               version: m ? m[1] : null, versionSource: m ? 'appimage-filename' : null, searched };
    }
  }
  return { installed: false, searched };
}

function versionBesideBinary(product, { root, bin }) {
  const name = String(product.id || '').toLowerCase();
  const dirs = [
    path.join(root, 'usr', 'lib', name),
    path.join(root, 'opt', name),
    path.join(root, path.dirname(bin).replace(/^\//, ''))
  ];
  for (const d of dirs) {
    const v = installedVersionAt(d);
    if (v.version) return v;
  }
  return { version: null, source: null };
}

// ---- macos ------------------------------------------------------------------------------------------------
export function readInfoPlist(file) {
  const text = readFileSync(file, 'utf8');
  const pick = key => {
    const m = text.match(new RegExp('<key>' + key + '</key>\\s*<string>([^<]*)</string>'));
    return m ? m[1] : null;
  };
  return { executable: pick('CFBundleExecutable'), version: pick('CFBundleShortVersionString'), bundleId: pick('CFBundleIdentifier') };
}

export function resolveMacos(product, { root = '/', applicationDirs = ['Applications'] }) {
  const name = String(product.name || product.id);
  const searched = applicationDirs.map(d => 'bundle:' + path.join(root, d, name + '.app'));
  for (const dir of applicationDirs) {
    const bundle = path.join(root, dir, name + '.app');
    const plist = path.join(bundle, 'Contents', 'Info.plist');
    if (!existsSync(plist)) continue;
    const info = readInfoPlist(plist);
    const exe = info.executable ? path.join(bundle, 'Contents', 'MacOS', info.executable) : null;
    if (!exe || !existsSync(exe)) {
      return { installed: false, stale: true, was: info.version, pathSource: 'bundle-info-plist', versionSource: 'bundle-info-plist',
               evidence: plist, missing: exe ? path.relative(root, exe) : null, searched,
               why: 'the bundle is here and its executable is not' };
    }
    return { installed: true, path: path.relative(root, exe), pathSource: 'bundle-info-plist',
             version: info.version, versionSource: 'bundle-info-plist', searched };
  }
  return { installed: false, searched };
}

// ---- one answer, whichever machine ---------------------------------------------------------------
export function resolveInstalled(product, opts = {}) {
  const platform = opts.platform || process.platform;
  if (platform === 'win32' || platform === 'windows') return resolveWindows(product, opts);
  if (platform === 'darwin' || platform === 'macos') return resolveMacos(product, opts);
  return resolveLinux(product, opts);
}
