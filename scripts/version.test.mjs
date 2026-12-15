// The release counter of scripts/version.mjs (NYKRON RULE 10), run on a scratch repository with its own tags.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'plugin-version-'));
after(() => rmSync(dir, { recursive: true, force: true }));
// A hook runs this with GIT_DIR and its kind set: the scratch repository must not see them.
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
const git = (...args) =>
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, env, stdio: 'ignore' });

mkdirSync(join(dir, 'scripts'));
mkdirSync(join(dir, 'plugins', 'p', '.claude-plugin'), { recursive: true });
copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'version.mjs'), join(dir, 'scripts', 'version.mjs'));
git('init', '-q');
git('commit', '-q', '--allow-empty', '-m', 'first');

const run = (...args) => spawnSync(process.execPath, ['scripts/version.mjs', ...args], { cwd: dir, env, encoding: 'utf8' });
function source(version) {
  writeFileSync(join(dir, 'plugins', 'p', 'VERSION'), `${version}\n`);
  writeFileSync(join(dir, 'plugins', 'p', '.claude-plugin', 'plugin.json'), JSON.stringify({ name: 'p', version }));
}
const next = (at) => /^p: (\S+)/.exec(run('next', '--at', at).stdout)?.[1];

test('N continues within December 2026 and restarts at 1 with the new year and each new month', () => {
  source('26.12.1');
  assert.equal(next('2026-12-15T00:00:00Z'), '26.12.1', 'the first release, written and not tagged yet');
  git('tag', 'p/v26.12.1');
  git('tag', 'p/v26.12.10');
  assert.equal(next('2026-12-31T23:59:59Z'), '26.12.11');
  source('26.12.12');
  assert.equal(next('2026-12-31T23:59:59Z'), '26.12.12', 'the number VERSION already holds');
  assert.equal(next('2027-01-01T00:00:00Z'), '27.1.1');
  git('tag', 'p/v27.1.1');
  assert.equal(next('2027-01-31T00:00:00Z'), '27.1.2');
  assert.equal(next('2027-02-01T00:00:00Z'), '27.2.1');
});

test('a clock behind the last release is refused, and check takes a smaller N of a later month', () => {
  assert.equal(run('next', '--at', '2026-12-31T00:00:00Z').status, 1);
  source('27.2.1');
  git('tag', 'p/v27.1.9');
  assert.equal(run('check').status, 0);
  source('27.1.8');
  assert.equal(run('check').status, 1);
});
