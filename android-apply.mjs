// Everything the generated Capacitor project needs to be the hub, applied after `npx cap add android`
// so the scaffold is never committed and can never drift from Capacitor's own template.
//
// Run as: node android-apply.mjs <version>
import fs from 'node:fs';
import path from 'node:path';

/* Registering an app-local plugin happens in the activity's own onCreate, BEFORE super.onCreate:
   Capacitor builds its bridge inside BridgeActivity.onCreate, and a plugin registered after that call is
   not in the bridge the app starts with. The first version of this script inserted it after super.onCreate,
   and it had no branch at all for the shape Capacitor 6 actually generates -
   `public class MainActivity extends BridgeActivity {}` with no onCreate - so the hub's Android build died
   on 2026-12-18 with "MainActivity has no onCreate to register the install plugin in" and 1.1.19 could not
   be cut. Every shape now ends the same way: one onCreate, registerPlugin first, super.onCreate second. */
const REG = 'registerPlugin(InstallPlugin.class);';
const ON_CREATE = /public\s+void\s+onCreate\s*\(\s*Bundle\s+savedInstanceState\s*\)\s*\{/;
const CLASS_OPEN = /public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/;

function applyRegistration(src) {
  // Every existing copy goes first, so the old after-super one cannot survive beside the new one and the
  // edit is the same whether the file is Capacitor's template, this script's own earlier output, or already
  // correct.
  let out = src.split(REG).join('').replace(/[ \t]+\n/g, '\n');
  if (ON_CREATE.test(out)) {
    out = out.replace(ON_CREATE, (m) => `${m}\n        ${REG}`);
  } else if (CLASS_OPEN.test(out)) {
    out = out.replace(CLASS_OPEN, (m) => `${m}\n\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        ${REG}\n        super.onCreate(savedInstanceState);\n    }\n`);
    if (!/^import\s+android\.os\.Bundle;/m.test(out)) {
      out = out.replace(/^(package\s+[^;]+;\s*)$/m, '$1\n\nimport android.os.Bundle;');
    }
  } else {
    return null;  // no activity this script knows how to edit; the caller says so and fails
  }
  return out;
}

if (process.argv.includes('--self-test')) {
  const empty = 'package group.datum.hub;\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n';
  const withSuper = 'package group.datum.hub;\n\nimport android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n    }\n}\n';
  const afterSuper = withSuper.replace('super.onCreate(savedInstanceState);', 'super.onCreate(savedInstanceState);\n        registerPlugin(InstallPlugin.class);');
  const odd = 'public class SomethingElse {\n}\n';
  const cases = [];
  const order = (t) => {
    const r = t.indexOf(REG), s2 = t.indexOf('super.onCreate(savedInstanceState);');
    return r > -1 && s2 > -1 && r < s2;
  };
  const check = (name, input, want) => {
    const got = applyRegistration(input);
    const okCase = want === null ? got === null : (got !== null && order(got) && (got.split(REG).length - 1) === 1 && (want(got)));
    console.log((okCase ? 'PASS self-test: ' : 'SELF-TEST FAIL: ') + name);
    cases.push(okCase);
  };
  check('the template Capacitor 6 generates gets an onCreate, and the Bundle import it needs',
    empty, (t) => /import android\.os\.Bundle;/.test(t) && /public void onCreate\(Bundle savedInstanceState\)/.test(t));
  check('an onCreate that only calls super gets the registration first',
    withSuper, () => true);
  check('a registration left after super is moved before it',
    afterSuper, () => true);
  check('a file that is already correct is left with exactly one registration',
    applyRegistration(withSuper), () => true);
  const oddGot = applyRegistration(odd);
  console.log((oddGot === null ? 'PASS self-test: ' : 'SELF-TEST FAIL: ') + 'a file with no activity this script can edit is refused, not guessed at');
  cases.push(oddGot === null);
  if (cases.some((c) => !c)) { console.log(`SELF-TEST FAIL: ${cases.filter((c) => !c).length} of ${cases.length} case(s)`); process.exit(1); }
  console.log(`selftest: ${cases.length}/${cases.length} case(s) behaved`);
  process.exit(0);
}


// The self-test runs the registration rule on fixture activities and needs no project on disk.
const SELF_TEST = process.argv.includes('--self-test');
const version = process.argv[2];
if (!SELF_TEST && !/^\d+\.\d+\.\d+$/.test(version || '')) {
  console.error(`android-apply: the version has to look like 1.0.0, got '${version}'`);
  process.exit(1);
}

const root = path.resolve('android');
const app = path.join(root, 'app');
const res = path.join(app, 'src', 'main', 'res');
const need = p => { if (!fs.existsSync(p)) { console.error(`android-apply: missing ${p} - was 'npx cap add android' run?`); process.exit(1); } };
need(app);
need(res);

// 1. The mark, at every density Android asks for.
//
// THE SAME BITMAP IN THREE SLOTS WAS THE BUG. Until 2026-12-22 this wrote icon-<size>.png into
// ic_launcher.png, ic_launcher_round.png AND ic_launcher_foreground.png - three copies of one legacy
// launcher drawing, the last of them stretched over the 108dp adaptive canvas. On Android 8+ that is not a
// launcher icon at all: the launcher masks the foreground to its own shape, and a mark drawn for a 192px
// bitmap fills the canvas, so its corners were cut off on every squircle and it hung 22dp outside the safe
// circle. Measured on hub 1.1.23's own APK.
//
// So the adaptive layer gets what it asks for: a foreground drawn on the 108dp canvas with the mark inside
// the 33dp safe circle, a background plate, and the anydpi-v26 document that points at both. The legacy
// ic_launcher.png stays for pre-8 devices, which is what it is for.
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
// 108dp of canvas at each density's scale: mdpi is 1x, xxxhdpi 4x.
const canvas = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
for (const [density, size] of Object.entries(densities)) {
  const dir = path.join(res, `mipmap-${density}`);
  fs.mkdirSync(dir, { recursive: true });
  const src = path.join('build', 'android-icons', `icon-${size}.png`);
  if (!fs.existsSync(src)) { console.error(`android-apply: missing ${src}`); process.exit(1); }
  fs.copyFileSync(src, path.join(dir, 'ic_launcher.png'));
  fs.copyFileSync(src, path.join(dir, 'ic_launcher_round.png'));
  // The adaptive layers, from their own masters: a foreground whose ink sits inside the safe circle, and a
  // plate behind it. Neither is the legacy launcher bitmap.
  const fg = path.join('build', 'android-icons', `foreground-${canvas[density]}.png`);
  const bg = path.join('build', 'android-icons', `background-${canvas[density]}.png`);
  if (!fs.existsSync(fg)) { console.error(`android-apply: missing ${fg} - the adaptive foreground is its own drawing, not the launcher bitmap`); process.exit(1); }
  if (!fs.existsSync(bg)) { console.error(`android-apply: missing ${bg}`); process.exit(1); }
  fs.copyFileSync(fg, path.join(dir, 'ic_launcher_foreground.png'));
  fs.copyFileSync(bg, path.join(dir, 'ic_launcher_background.png'));
}
// The adaptive document, and the 512 icon for stores and share sheets. The 512 is a BITMAP, so it goes in
// res/ beside the densities rather than into mipmap-anydpi-v26 - a bitmap in an anydpi-v26 directory is a
// file Android may pick as the launcher drawable, and a 512px png is not an adaptive icon.
fs.mkdirSync(path.join(res, 'mipmap-anydpi-v26'), { recursive: true });
fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', 'ic_launcher.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n' +
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <background android:drawable="@mipmap/ic_launcher_background" />\n' +
  '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n' +
  '</adaptive-icon>\n');
fs.copyFileSync(path.join('build', 'android-icons', 'icon-512.png'), path.join(res, 'icon-512.png'));

// 2. Full screen: no action bar, no status bar drawn over the app, and the app's own colours.
//    Merge into the styles Capacitor generated; never replace the file. The generated
//    AndroidManifest.xml names AppTheme and AppTheme.NoActionBarLaunch, so a styles.xml holding only
//    our own style fails resource linking with "resource style/AppTheme not found" (2026-12-16).
const stylesPath = path.join(res, 'values', 'styles.xml');
let styles = fs.existsSync(stylesPath)
  ? fs.readFileSync(stylesPath, 'utf8')
  : '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
const fullScreenStyle = `    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowDrawsSystemBarBackgrounds">true</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowBackground">@color/datumBackground</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
    </style>`;
// Capacitor's template writes this style self-closing (<style ... />) in some versions and as a
// block in others, so match both, or the merge would add a second copy and fail with a duplicate.
const ourStyle = /[ \t]*<style\s+name="AppTheme\.NoActionBar"[^>]*?(?:\/>|>[\s\S]*?<\/style>)/;
if (ourStyle.test(styles)) {
  styles = styles.replace(ourStyle, fullScreenStyle);
} else if (styles.includes('</resources>')) {
  styles = styles.replace('</resources>', `${fullScreenStyle}\n</resources>`);
} else {
  styles = `${styles.replace(/\s*$/, '\n')}<resources>\n${fullScreenStyle}\n</resources>\n`;
}
// The three styles the generated manifest names have to exist exactly once after the merge.
for (const needed of ['AppTheme', 'AppTheme.NoActionBarLaunch', 'AppTheme.NoActionBar']) {
  const re = new RegExp(`<style\\s+name="${needed.replace(/\./g, '\\.')}"`, 'g');
  const count = (styles.match(re) || []).length;
  if (count !== 1) {
    console.error(`android-apply: styles.xml has ${count} of ${needed} after the merge, and the manifest names it`);
    process.exit(1);
  }
}
fs.writeFileSync(stylesPath, styles);
fs.writeFileSync(path.join(res, 'values', 'colors.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="datumBackground">#08090C</color>
    <color name="colorPrimary">#3F5FD8</color>
    <color name="colorPrimaryDark">#08090C</color>
    <color name="colorAccent">#3F5FD8</color>
</resources>
`);

// 3. The version the package carries, read from the same tag as the desktop builds.
const gradlePath = path.join(app, 'build.gradle');
let gradle = fs.readFileSync(gradlePath, 'utf8');
const [maj, min, pat] = version.split('.').map(Number);
const code = maj * 10000 + min * 100 + pat;
gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${code}`);
gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
if (!/versionCode\s+\d+/.test(gradle) || !gradle.includes(`versionName "${version}"`)) {
  console.error('android-apply: could not set versionCode/versionName in app/build.gradle');
  process.exit(1);
}
fs.writeFileSync(gradlePath, gradle);

// 4. Signing. The key is the hub's own - a phone will not take a build signed by another app's key,
// and a debug-signed build would poison every later update. The keystore arrives from the signing
// environment and is never in the repository.
fs.writeFileSync(path.join(app, 'signing.gradle'), `android {
    signingConfigs {
        release {
            storeFile file('datum-hub.jks')
            storePassword System.getenv('KEYSTORE_PASSWORD')
            keyAlias System.getenv('KEY_ALIAS')
            keyPassword System.getenv('KEYSTORE_PASSWORD')
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
        }
    }
}
`);
if (!gradle.includes("apply from: 'signing.gradle'")) {
  fs.appendFileSync(gradlePath, "\napply from: 'signing.gradle'\n");
}

// 5. Nothing is drawn over the app: the activity keeps the system bars transparent and the layout
// adds its own safe-area padding.
//
// And the install leg: REQUEST_INSTALL_PACKAGES, a FileProvider for the cache the plugin downloads into, and
// the plugin itself registered on the activity. Without all three the app can only hand the APK's address to
// a browser - which is what it did until 2026-12-17, while every desktop build updated itself.
const manifestPath = path.join(app, 'src', 'main', 'AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');
if (!manifest.includes('android.permission.INTERNET')) {
  manifest = manifest.replace('<application', '<uses-permission android:name="android.permission.INTERNET" />\n    <application');
}
if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
  manifest = manifest.replace('<application',
    '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n    <application');
}
const appId = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8')).appId;
const authority = `${appId}.fileprovider`;
if (!manifest.includes(authority)) {
  const provider = `        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="${authority}"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
`;
  manifest = manifest.replace('</application>', provider + '    </application>');
}
// Every one of the four has to be in the file after the edit, or the build produces an app that cannot install
// what it just downloaded and says nothing about it.
for (const [what, re] of [
  ['REQUEST_INSTALL_PACKAGES', /android\.permission\.REQUEST_INSTALL_PACKAGES/],
  ['the FileProvider', new RegExp(`android:authorities="${authority.replace(/\./g, '\\.')}"`)],
  ['the provider paths resource', /android:resource="@xml\/file_paths"/],
]) {
  if (!re.test(manifest)) { console.error(`android-apply: the manifest has no ${what} after the merge`); process.exit(1); }
}
fs.writeFileSync(manifestPath, manifest);

// The cache path the plugin downloads into, declared for the FileProvider. A content:// URI is the only way
// another app - the installer - may read our file on Android 7 and later.
const xmlDir = path.join(res, 'xml');
fs.mkdirSync(xmlDir, { recursive: true });
fs.writeFileSync(path.join(xmlDir, 'file_paths.xml'), `<?xml version="1.0" encoding="utf-8"?>
<paths>
    <cache-path name="updates" path="updates/" />
</paths>
`);

// The plugin, into the app's own package, and registered on the activity that Capacitor generated.
const pkg = appId.split('.');
const javaDir = path.join(app, 'src', 'main', 'java', ...pkg);
fs.mkdirSync(javaDir, { recursive: true });
const pluginSrc = fs.readFileSync(path.join('android-src', 'InstallPlugin.java'), 'utf8')
  .replace('package PACKAGE;', `package ${appId};`);
fs.writeFileSync(path.join(javaDir, 'InstallPlugin.java'), pluginSrc);

const mainActivity = path.join(javaDir, 'MainActivity.java');
if (!fs.existsSync(mainActivity)) {
  console.error('android-apply: no MainActivity.java in the generated project, so the install plugin could not be registered');
  process.exit(1);
}
let activity = fs.readFileSync(mainActivity, 'utf8');

const applied = applyRegistration(activity);
if (applied === null) {
  console.error('android-apply: MainActivity is neither the template Capacitor generates nor an activity with an onCreate, so the install plugin was not registered and this build would ship an app that cannot install what it downloads');
  process.exit(1);
}
activity = applied;
// The order is the whole point: a registration after super.onCreate is not in the bridge the app starts
// with, so the file is read back rather than assumed.
const regAt = activity.indexOf(REG);
const superAt = activity.indexOf('super.onCreate(savedInstanceState);');
if (regAt < 0) { console.error('android-apply: the install plugin is not registered after the edit'); process.exit(1); }
if (superAt < 0) { console.error('android-apply: MainActivity has no super.onCreate after the edit, so the activity was not built the way this script believes'); process.exit(1); }
if (regAt > superAt) { console.error('android-apply: the install plugin is registered after super.onCreate, so it is not in the bridge the app starts with'); process.exit(1); }
if ((activity.split(REG).length - 1) !== 1) { console.error('android-apply: the install plugin is registered more than once'); process.exit(1); }
fs.writeFileSync(mainActivity, activity);

console.log(`android-apply: ${version} (versionCode ${code}), icon, full-screen theme, signing config and the install leg applied`);

// 4. Ask Google's mirror of Maven Central before Central itself.
//
// Maven Central rate-limits this runner: on 2026-12-17 run 50018925864's android leg answered 429 for
// kotlin-stdlib-jdk8, jsr305, javawriter and commons-codec on four attempts spread over seven minutes, and
// the two runs before it died the same way. A 429 is the registry refusing this address, not a dependency
// the tree cannot reach, and retrying the same host is what we already proved does not help. Google
// publishes a mirror of Central; asking it first costs nothing when it answers and removes the single point
// that has stopped every hub phone build today. mavenCentral() stays as the fallback.
const settingsPath = path.join(root, 'settings.gradle');
if (fs.existsSync(settingsPath)) {
  let settings = fs.readFileSync(settingsPath, 'utf8');
  const mirror = "maven { url 'https://maven-central.storage-download.googleapis.com/maven2/' }";
  if (!settings.includes('maven-central.storage-download.googleapis.com')) {
    // Insert once, ahead of the first mavenCentral() in dependencyResolutionManagement, and once in the
    // buildscript block of the root build file if that is where repositories are declared.
    if (/mavenCentral\(\)/.test(settings)) {
      settings = settings.replace(/mavenCentral\(\)/, mirror + '\n            mavenCentral()');
      fs.writeFileSync(settingsPath, settings);
      console.log('android-apply: settings.gradle asks the Maven Central mirror first');
    } else {
      console.log('android-apply: settings.gradle names no mavenCentral(), so no mirror was added there');
    }
  }
  const rootGradle = path.join(root, 'build.gradle');
  if (fs.existsSync(rootGradle)) {
    let rg = fs.readFileSync(rootGradle, 'utf8');
    if (/mavenCentral\(\)/.test(rg) && !rg.includes('maven-central.storage-download.googleapis.com')) {
      rg = rg.replace(/mavenCentral\(\)/, mirror + '\n        mavenCentral()');
      fs.writeFileSync(rootGradle, rg);
      console.log('android-apply: build.gradle asks the Maven Central mirror first');
    }
  }
} else {
  console.log('android-apply: no settings.gradle, so the mirror was not added');
}
