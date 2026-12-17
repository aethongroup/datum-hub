// The installed-program fixtures have to be a machine that could exist, or the resolver is tested against a
// story. This checks the fixtures against their own expectations before any resolver code exists: every
// "installed" answer points at a file that is there, every "stale" answer points at one that is not, and the
// evidence that makes it stale (a registry key, a .desktop file, a bundle) is present.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

const dir = path.resolve(new URL('./fixtures/installed/', import.meta.url).pathname);
const answers = JSON.parse(readFileSync(path.join(dir, 'answers.json'), 'utf8'));
const read = p => readFileSync(path.join(dir, p), 'utf8');

// --- windows: the registry text the resolver will parse names every product it is expected to answer for.
{
  const hives = answers.windows.hives.map(read).join('\n');
  const root = path.join(dir, answers.windows.root);
  for (const [id, want] of Object.entries(answers.windows.expect)) {
    if (id.endsWith('_alternatives')) continue;
    const named = new RegExp('DisplayName\\s+REG_SZ\\s+' + id.toUpperCase() + '\\b', 'i').test(hives);
    if (want.installed) {
      assert.ok(named, `windows fixture: no uninstall key names ${id}`);
      assert.ok(existsSync(path.join(root, want.path)), `windows fixture: ${id} is expected at ${want.path} and it is not there`);
    } else if (want.stale) {
      assert.ok(named, `windows fixture: ${id} is meant to be stale, so a key has to exist`);
      const key = hives.slice(hives.indexOf('DisplayName    REG_SZ    ' + id.toUpperCase()));
      const loc = (key.match(/InstallLocation\s+REG_SZ\s+(.+)/) || [])[1];
      assert.ok(loc, `windows fixture: ${id} is stale but the key names no InstallLocation, so nothing proves it went missing`);
      const rel = loc.trim().replace(/^C:\\Users\\abdu\\AppData\\Local\\/, 'Users/abdu/AppData/Local/').replace(/\\/g, '/');
      assert.ok(!existsSync(path.join(root, rel)), `windows fixture: ${id} is stale but its directory is there: ${rel}`);
    } else {
      assert.ok(!named, `windows fixture: ${id} is meant to be absent and a key names it`);
    }
  }
}

// --- linux: the Exec line is the truth, and for the stale case it names something that is gone.
{
  const root = path.join(dir, answers.linux.root);
  const home = path.join(dir, answers.linux.home);
  const desktopDir = path.join(root, 'usr/share/applications');
  for (const [id, want] of Object.entries(answers.linux.expect)) {
    if (id === 'ident_alternatives') {
      for (const p of want.paths) assert.ok(existsSync(path.join(dir, 'linux', p)), `linux fixture: alternative ${p} is missing`);
      continue;
    }
    const file = path.join(desktopDir, id + '.desktop');
    const hasDesktop = existsSync(file);
    if (want.source === 'desktop-exec') {
      assert.ok(hasDesktop, `linux fixture: no .desktop for ${id}`);
      const exec = (read(`linux/usr/share/applications/${id}.desktop`).match(/^Exec=(.+)$/m) || [])[1];
      assert.ok(exec, `linux fixture: ${id} has no Exec line`);
      const bin = exec.trim().replace(/^"([^"]+)".*$/, '$1').split(/\s+/)[0].replace(/^"|"$/g, '');
      assert.equal(bin, '/' + want.path, `linux fixture: ${id} Exec names ${bin}, the expectation says ${want.path}`);
      assert.ok(existsSync(path.join(root, want.path)), `linux fixture: ${id} is installed but ${want.path} is not there`);
    } else if (want.stale) {
      assert.ok(hasDesktop, `linux fixture: ${id} is stale, so its .desktop has to exist`);
      const exec = (read(`linux/usr/share/applications/${id}.desktop`).match(/^Exec=(.+)$/m) || [])[1] || '';
      const bin = exec.trim().split(/\s+/)[0];
      assert.ok(bin && !existsSync(path.join(root, bin)), `linux fixture: ${id} is stale but its binary is present: ${bin}`);
    } else if (want.source === 'appimage-filename') {
      assert.ok(existsSync(path.join(dir, 'linux', want.path)), `linux fixture: ${id} AppImage is missing`);
    }
  }
}

// --- macos: a bundle is an Info.plist and an executable, and the stale one is missing the second half.
{
  const root = path.join(dir, answers.macos.root);
  for (const [id, want] of Object.entries(answers.macos.expect)) {
    const name = id.toUpperCase();
    const plist = path.join(root, 'Applications', name + '.app', 'Contents', 'Info.plist');
    assert.ok(existsSync(plist), `macos fixture: no bundle for ${id}`);
    const text = readFileSync(plist, 'utf8');
    const exe = (text.match(/<key>CFBundleExecutable<\/key><string>([^<]+)<\/string>/) || [])[1];
    assert.ok(exe, `macos fixture: ${id} Info.plist names no CFBundleExecutable`);
    const exePath = path.join(root, 'Applications', name + '.app', 'Contents', 'MacOS', exe);
    if (want.installed) {
      assert.ok(existsSync(exePath), `macos fixture: ${id} is installed but ${exePath} is not there`);
      const v = (text.match(/<key>CFBundleShortVersionString<\/key><string>([^<]+)<\/string>/) || [])[1];
      assert.equal(v, want.version, `macos fixture: ${id} version ${v} is not the expected ${want.version}`);
    } else if (want.stale) {
      assert.ok(!existsSync(exePath), `macos fixture: ${id} is stale but its executable is there`);
    }
  }
}

const count = ['windows', 'linux', 'macos'].reduce((n, p) => n + Object.keys(answers[p].expect).length, 0);
console.log(`cases  : ${count} across windows, linux and macos`);
console.log('stale  : lucid (windows), orion (linux), orion (macos) - each with the evidence that outlived the files');
console.log('PASS: every installed case points at a file that exists, every stale case at one that does not');
