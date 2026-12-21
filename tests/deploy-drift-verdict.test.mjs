// The drift check's verdict, stated as cases rather than described in a comment.
//
// The check compared the live page against the tip of main and went red whenever main moved: 1604
// commits on the morning it was written, 7 two minutes after the page was republished. A gate that is
// red because somebody else committed teaches its readers to read past it, so the verdict was changed
// to the question it can answer - is the page the build of a commit in the history of the repository
// it names - and distance became information.
//
// This runs the workflow's own step text, extracted from the file, against canned API answers. A copy
// of the logic here would prove only that the copy works.
import { readFileSync, writeFileSync, mkdtempSync, chmodSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert';

const wf = readFileSync(new URL('../.github/workflows/deploy-drift.yml', import.meta.url), 'utf8');
const lines = wf.split('\n');
const start = lines.findIndex(l => /^\s+run: \|\s*$/.test(l));
assert.ok(start > -1, 'the drift job must still carry its run block');
const indent = lines[start].match(/^\s*/)[0].length;
const body = [];
for (let i = start + 1; i < lines.length; i++) {
  const l = lines[i];
  if (l.trim() !== '' && l.match(/^\s*/)[0].length <= indent) break;
  body.push(l.slice(Math.min(indent + 2, l.length)));
}
const step = body.join('\n');
assert.ok(step.includes('build.json'), 'the extracted block must be the drift step, not some other run block');

const dir = mkdtempSync(path.join(tmpdir(), 'drift-verdict-'));
const fake = path.join(dir, 'curl');
writeFileSync(fake, `#!/bin/bash
out=""; url=""; prev=""; wantcode=0
for a in "$@"; do
  case "$prev" in
    -o) out="$a" ;;
    -w) wantcode=1 ;;
  esac
  case "$a" in http*) url="$a" ;; esac
  prev="$a"
done
emit() { if [ -n "$out" ]; then printf '%s' "$1" > "$out"; else printf '%s' "$1"; fi; }
code() { [ "$wantcode" = "1" ] && echo "$1"; }
case "$url" in
  *build.json*) emit "$LIVE_BODY"; code 200 ;;
  */commits/*) emit '{}'; code "\${COMMITS_CODE:-200}" ;;
  */compare/*) emit "$COMPARE_BODY"; code "\${COMPARE_CODE:-200}" ;;
  *) code 500 ;;
esac
`);
chmodSync(fake, 0o755);

function verdict({ live, compare, compareCode = '200' }) {
  const r = spawnSync('bash', ['-c', step], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      LIVE_URL: 'https://datum-hub-4o8.pages.dev/build.json',
      LIVE_BODY: JSON.stringify(live),
      COMPARE_BODY: JSON.stringify(compare),
      COMPARE_CODE: compareCode,
      GH_TOKEN: 'test-token',
    },
  });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

const repo = 'aethongroup/aethon-desktop';

// 1. Behind the tip is a distance, not a failure. This is the case that was red by default.
{
  const v = verdict({ live: { repository: repo, commit: 'aa69a28c7e3b' },
    compare: { status: 'ahead', ahead_by: 7, commits: [{ sha: '12c7ea8ac0', commit: { message: 'a brand' } }] } });
  assert.equal(v.code, 0, 'seven commits behind must pass: ' + v.out);
  assert.match(v.out, /main is 7 commit\(s\) further on/);
  assert.match(v.out, /commits main has that the page does not/);
  console.log('pass    : 7 behind -> distance printed, exit 0');
}

// 2. The tip itself.
{
  const v = verdict({ live: { repository: repo, commit: 'aa69a28c7e3b' }, compare: { status: 'identical', ahead_by: 0 } });
  assert.equal(v.code, 0, 'the tip must pass: ' + v.out);
  console.log('pass    : identical -> exit 0');
}

// 3. A commit that never landed on main is the failure this check exists for.
{
  const v = verdict({ live: { repository: repo, commit: 'deadbeef' }, compare: { status: 'diverged', ahead_by: 3, commits: [] } });
  assert.equal(v.code, 1, 'diverged must fail: ' + v.out);
  assert.match(v.out, /is not in the history of aethongroup\/aethon-desktop main/);
  console.log('refused : diverged -> exit 1');
}

// 4. A document that names no repository cannot be checked, and guessing one is what made the check
//    report 1604 commits against a repository the page may never have come from.
{
  const v = verdict({ live: { commit: 'aa69a28c7e3b' }, compare: { status: 'identical', ahead_by: 0 } });
  assert.equal(v.code, 1, 'a document with no repository must fail: ' + v.out);
  assert.match(v.out, /build.json names no repository/);
  console.log('refused : no repository -> exit 1');
}

// 5. An API that cannot be read is not a verdict about the page.
{
  const v = verdict({ live: { repository: repo, commit: 'aa69a28c7e3b' }, compare: {}, compareCode: '403' });
  assert.equal(v.code, 1);
  assert.match(v.out, /could not compare|This says nothing about whether the page is current/);
  console.log('refused : unreadable API -> exit 1, and says it says nothing');
}

rmSync(dir, { recursive: true, force: true });
console.log('PASS: the drift verdict grades the commit it names, and prints the distance instead of grading it');
