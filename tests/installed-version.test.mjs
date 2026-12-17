// The proof tool has to fail when it cannot read a version, or it reports an absence as a pass.
//
// 1.1.15 -> 1.1.16 was "proved" from a log line that said the handoff had started. This is the replacement:
// a version read out of the installed artifact, or a refusal with the reason and the paths it looked at.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert';

const tool = new URL('../installed-version.mjs', import.meta.url).pathname;
const run = target => spawnSync(process.execPath, [tool, target], { encoding: 'utf8' });
const root = mkdtempSync(path.join(tmpdir(), 'hub-installed-'));

// 1. A Windows install layout: <dir>/resources/app/package.json beside the exe.
{
  const dir = path.join(root, 'Programs', 'DATUM');
  mkdirSync(path.join(dir, 'resources', 'app'), { recursive: true });
  writeFileSync(path.join(dir, 'resources', 'app', 'package.json'), JSON.stringify({ name: 'datum-hub', version: '1.1.16' }));
  writeFileSync(path.join(dir, 'DATUM.exe'), '');
  const r = run(path.join(dir, 'DATUM.exe'));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.version, '1.1.16');
  assert.match(out.source, /resources\/app\/package\.json$/);
  console.log('installed :', out.version, 'from', path.relative(root, out.source));
}

// 2. An unpacked tree: package.json at the root.
{
  const dir = path.join(root, 'unpacked');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'datum-hub', version: '1.1.17' }));
  const r = run(dir);
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout).version, '1.1.17');
  console.log('unpacked  :', JSON.parse(r.stdout).version);
}

// 3. Nothing installed: a refusal that names what it looked for, and exit 1.
{
  const dir = path.join(root, 'empty');
  mkdirSync(dir, { recursive: true });
  const r = run(dir);
  assert.equal(r.status, 1, 'an unreadable version must not be a pass');
  const out = JSON.parse(r.stdout);
  assert.match(out.error, /no installed package was found/);
  assert.ok(Array.isArray(out.looked) && out.looked.length > 0, 'the refusal says where it looked');
  console.log('missing   :', out.error);
}

// 4. A package that does not parse is a refusal too, not a blank version.
{
  const dir = path.join(root, 'broken');
  mkdirSync(path.join(dir, 'resources', 'app'), { recursive: true });
  writeFileSync(path.join(dir, 'resources', 'app', 'package.json'), '{ not json');
  const r = run(dir);
  assert.equal(r.status, 1);
  assert.match(JSON.parse(r.stdout).error, /not readable JSON/);
  console.log('broken    :', JSON.parse(r.stdout).error);
}

rmSync(root, { recursive: true, force: true });
console.log('PASS: the version comes from the installed artifact, and an unreadable one is a failure');
