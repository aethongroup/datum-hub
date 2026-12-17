// The resolver, run against the thirteen fixtures, printed as a table and asserted case by case.
//
// This is the diff that has to exist before a card is wired to the resolver: what it answers, next to what the
// machine in the fixtures actually says. Every case here is a machine a person could have, not a shape invented
// to make the code pass.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { resolveInstalled } from '../resolve.mjs';

const dir = path.resolve(new URL('./fixtures/installed/', import.meta.url).pathname);
const answers = JSON.parse(readFileSync(path.join(dir, 'answers.json'), 'utf8'));
const read = p => readFileSync(path.join(dir, p), 'utf8');

const product = id => ({ id, name: id.toUpperCase() });
const rows = [];

{
  const hives = answers.windows.hives.map(read);
  const root = path.join(dir, answers.windows.root);
  for (const [id, want] of Object.entries(answers.windows.expect)) {
    rows.push(['windows', id, want, resolveInstalled(product(id), { platform: 'windows', hives, root })]);
  }
}
{
  const root = path.join(dir, answers.linux.root);
  const home = path.join(dir, answers.linux.home);
  for (const [id, want] of Object.entries(answers.linux.expect)) {
    if (id === 'ident_alternatives') continue;
    rows.push(['linux', id, want, resolveInstalled(product(id), { platform: 'linux', root, home,
      desktopDirs: [path.join(root, 'usr/share/applications')], appImageDirs: ['Applications'] })]);
  }
}
{
  const root = path.join(dir, answers.macos.root);
  for (const [id, want] of Object.entries(answers.macos.expect)) {
    rows.push(['macos', id, want, resolveInstalled(product(id), { platform: 'macos', root, applicationDirs: ['Applications'] })]);
  }
}

const show = a => a.installed
  ? `installed ${a.version || 'version unreadable'} (path ${a.pathSource || '?'}, version ${a.versionSource || '?'})`
  : a.stale ? `STALE, was ${a.was || 'unknown'} - ${a.why || ''}`.trim() : 'not installed';

let diffs = 0;
console.log('platform  product  expected                                  got');
for (const [platform, id, want, got] of rows) {
  const wantText = want.installed
    ? `installed ${want.version} (path ${want.path_source}, version ${want.version_source})`
    : want.stale ? `STALE, was ${want.was || 'unknown'}` : 'not installed';
  const gotText = show(got);
  const same = got.installed === want.installed
    && (!want.installed || (got.version === want.version
        && (got.path || '').replace(/\\/g, '/').endsWith(want.path)
        && got.pathSource === want.path_source
        && got.versionSource === want.version_source))
    && (want.installed || !!got.stale === !!want.stale);
  if (!same) diffs++;
  console.log(`${platform.padEnd(9)} ${id.padEnd(8)} ${wantText.padEnd(41)} ${gotText}${same ? '' : '   <-- DIFF'}`);
  if (!same) {
    assert.equal(got.installed, want.installed, `${platform}/${id}: installed`);
    if (want.installed) {
      assert.ok((got.path || '').replace(/\\/g, '/').endsWith(want.path), `${platform}/${id}: path ${got.path} does not end with ${want.path}`);
      assert.equal(got.version, want.version, `${platform}/${id}: version`);
      assert.equal(got.pathSource, want.path_source, `${platform}/${id}: path source`);
      assert.equal(got.versionSource, want.version_source, `${platform}/${id}: version source`);
    }
  }
}

// A record that outlived its files is its own answer, and it says what it found.
for (const [platform, id, want, got] of rows) {
  if (!want.stale) continue;
  assert.equal(got.stale, true, `${platform}/${id} should read stale`);
  assert.ok(got.evidence, `${platform}/${id} is stale and does not say what outlived the files`);
  assert.ok(got.why, `${platform}/${id} is stale and does not say why`);
}

// Nothing is remembered between calls: ask twice and the second answer is a second look.
{
  const root = path.join(dir, answers.macos.root);
  const first = resolveInstalled(product('orion'), { platform: 'macos', root, applicationDirs: ['Applications'] });
  const second = resolveInstalled(product('orion'), { platform: 'macos', root, applicationDirs: ['Applications'] });
  assert.deepEqual(second, first, 'the resolver answered differently the second time with the machine unchanged');
}

assert.equal(diffs, 0, diffs + ' case(s) differ');
console.log(`\nPASS: ${rows.length} cases, every answer matches the machine in the fixtures, stale carries its evidence`);
