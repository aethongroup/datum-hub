// android-apply.mjs has to put all four pieces of the install leg into the generated project, or the phone
// gets an app that downloads a package it cannot install and says nothing about it.
//
// Until 2026-12-17 it wrote the icon, the theme, the version and the signing config - and no permission, no
// provider, no plugin. That is why the hub on a phone could only open the APK's address in a browser.
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, cpSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert';

const repo = path.resolve(new URL('..', import.meta.url).pathname);
const work = mkdtempSync(path.join(tmpdir(), 'android-apply-'));

// The smallest tree `npx cap add android` would leave behind, as far as this script touches it.
const app = path.join(work, 'android', 'app');
const res = path.join(app, 'src', 'main', 'res');
const java = path.join(app, 'src', 'main', 'java', 'group', 'datum', 'hub');
mkdirSync(path.join(res, 'values'), { recursive: true });
mkdirSync(java, { recursive: true });
mkdirSync(path.join(work, 'build', 'android-icons'), { recursive: true });
for (const n of ['icon-48.png', 'icon-72.png', 'icon-96.png', 'icon-144.png', 'icon-192.png', 'icon-512.png']) {
  writeFileSync(path.join(work, 'build', 'android-icons', n), 'png');
}
writeFileSync(path.join(work, 'capacitor.config.json'), JSON.stringify({ appId: 'group.datum.hub', appName: 'DATUM', webDir: 'ui' }));
writeFileSync(path.join(app, 'build.gradle'), 'android {\n    defaultConfig {\n        versionCode 1\n        versionName "1.0.0"\n    }\n}\n');
// Capacitor's own two styles; the script adds AppTheme.NoActionBar and refuses a tree where any of the three
// the manifest names is missing.
writeFileSync(path.join(res, 'values', 'styles.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n' +
  '    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar" />\n' +
  '    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen" />\n' +
  '</resources>\n');
writeFileSync(path.join(app, 'src', 'main', 'AndroidManifest.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="group.datum.hub">\n    <application\n        android:allowBackup="true">\n        <activity android:name=".MainActivity" />\n    </application>\n</manifest>\n');
writeFileSync(path.join(java, 'MainActivity.java'),
  'package group.datum.hub;\n\nimport android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n    }\n}\n');

cpSync(path.join(repo, 'android-apply.mjs'), path.join(work, 'android-apply.mjs'));
cpSync(path.join(repo, 'android-src'), path.join(work, 'android-src'), { recursive: true });

const out = execFileSync('node', ['android-apply.mjs', '1.1.18'], { cwd: work, encoding: 'utf8' });
const manifest = readFileSync(path.join(app, 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const activity = readFileSync(path.join(java, 'MainActivity.java'), 'utf8');

// 1. The permission without which Android refuses the install intent.
assert.match(manifest, /android\.permission\.REQUEST_INSTALL_PACKAGES/, 'no REQUEST_INSTALL_PACKAGES in the manifest');
// 2. The provider, with the authority the plugin asks FileProvider for, and the paths resource it reads.
assert.match(manifest, /android:authorities="group\.datum\.hub\.fileprovider"/, 'no FileProvider for the download');
assert.match(manifest, /android:resource="@xml\/file_paths"/, 'the provider names no paths resource');
const paths = readFileSync(path.join(res, 'xml', 'file_paths.xml'), 'utf8');
assert.match(paths, /<cache-path[^>]*path="updates\/"/, 'the paths resource does not cover the cache the plugin writes: ' + paths);
// 3. The plugin itself, in the app's own package, registered on the activity that Capacitor generated.
const pluginPath = path.join(java, 'InstallPlugin.java');
assert.ok(existsSync(pluginPath), 'the install plugin was not written into the generated project');
const plugin = readFileSync(pluginPath, 'utf8');
assert.match(plugin, /package group\.datum\.hub;/, 'the plugin carries the wrong package');
assert.doesNotMatch(plugin, /package PACKAGE;/, 'the template placeholder was copied through');
assert.match(activity, /registerPlugin\(InstallPlugin\.class\);/, 'the plugin is never registered, so the bridge cannot see it');
// 4. It runs twice without doubling anything: the second pass must be a no-op, not a second provider.
execFileSync('node', ['android-apply.mjs', '1.1.18'], { cwd: work, encoding: 'utf8' });
const twice = readFileSync(path.join(app, 'src', 'main', 'AndroidManifest.xml'), 'utf8');
assert.equal((twice.match(/REQUEST_INSTALL_PACKAGES/g) || []).length, 1, 'the permission was added twice');
assert.equal((twice.match(/fileprovider"/g) || []).length, 1, 'the provider was added twice');
assert.equal((readFileSync(path.join(java, 'MainActivity.java'), 'utf8').match(/registerPlugin\(InstallPlugin\.class\)/g) || []).length, 1,
  'the plugin registration was added twice');

// 5. The class itself has to keep the four things that make it an install rather than a download: the
//    permission gate, the content URI, the installer intent and the package MIME type. This is a text gate on
//    purpose - the Java is not compiled on this machine (no Android SDK here), so what can be checked is that
//    the pieces are still there to compile.
for (const [what, re] of [
  ['the permission gate', /canRequestPackageInstalls\(\)/],
  ['the content URI', /FileProvider\.getUriForFile\(/],
  ['the installer intent', /Intent\.ACTION_VIEW/],
  ['the package MIME type', /application\/vnd\.android\.package-archive/],
  ['the digest check', /MessageDigest\.getInstance\("SHA-256"\)/],
  ['the read grant', /FLAG_GRANT_READ_URI_PERMISSION/],
]) {
  assert.match(plugin, re, 'the install plugin lost ' + what);
}
// A refused digest must not reach the installer.
assert.match(plugin, /if \(!want\.equalsIgnoreCase\(got\)\)[\s\S]{0,400}out\.delete\(\);[\s\S]{0,200}return;/,
  'an unverified package is handed to the installer');

console.log('manifest:', (manifest.match(/uses-permission[^>]*/g) || []).join(' | '));
console.log('plugin  :', plugin.split('\n').find(l => l.startsWith('package')));
console.log('PASS: permission, provider, paths and registration all land, and a second run does not double them');
