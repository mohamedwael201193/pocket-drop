// node --test scripts/vercel-ignore.test.mjs
// Drives scripts/vercel-ignore.sh (the ignoreCommand of frontend/ and backend/) in a throwaway git repo with the
// same layout. Exit 0 = Vercel skips the build, exit 1 = it builds. A change to deployed code must always build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), 'vercel-ignore.sh');
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env }).trim();
const put = (root, f, s = 'x') => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), s); };

function repo() {
  const root = mkdtempSync(join(tmpdir(), 'pd-vignore-'));
  git(root, 'init', '-q');
  const files = {
    'frontend/src/main.ts': "import run from '../evidence/v4/used.json';\n",
    'frontend/evidence/v4/used.json': '{}',
    'frontend/evidence/v4/unused.json': '{}',
    'frontend/README.md': 'x',
    'backend/src/stats.ts': 'x',
    'docs/a.md': 'x',
  };
  for (const [f, s] of Object.entries(files)) put(root, f, s);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(script, join(root, 'scripts', 'vercel-ignore.sh'));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'base');
  return { root, base: git(root, 'rev-parse', 'HEAD') };
}

function run(root, project, base, files) {
  for (const f of files) put(root, f, String(Math.random()));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'change');
  return spawnSync('bash', ['../scripts/vercel-ignore.sh', project], { cwd: join(root, project), encoding: 'utf8', env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: base } }).status;
}

const cases = [
  ['frontend', ['frontend/README.md'], 0, 'frontend README only: skip'],
  ['frontend', ['docs/a.md', 'contracts-v4/src/X.sol'], 0, 'docs and contracts outside frontend/: skip'],
  ['frontend', ['frontend/test/a.test.ts', 'frontend/e2e/b.spec.ts', 'frontend/scripts/live-drift.mjs'], 0, 'frontend tests, e2e specs and scripts: skip'],
  ['frontend', ['frontend/evidence/v4/unused.json'], 0, 'evidence file the app does not import: skip'],
  ['frontend', ['frontend/evidence/v4/used.json'], 1, 'evidence file the app imports: build'],
  ['frontend', ['frontend/src/main.ts'], 1, 'frontend source: build'],
  ['frontend', ['frontend/vercel.json'], 1, 'frontend config: build'],
  ['backend', ['backend/test/stats.test.ts', 'backend/README.md'], 0, 'backend tests and README: skip'],
  ['backend', ['backend/src/stats.ts'], 1, 'backend source: build'],
  ['backend', ['backend/config/own-accounts.json'], 1, 'backend config the functions bundle: build'],
];

for (const [project, files, want, name] of cases) {
  test(name, () => {
    const { root, base } = repo();
    try { assert.equal(run(root, project, base, files), want); } finally { rmSync(root, { recursive: true, force: true }); }
  });
}

test('unknown base commit: build (never skip a real change)', () => {
  const { root } = repo();
  try { assert.equal(run(root, 'frontend', 'f'.repeat(40), ['frontend/README.md']), 1); } finally { rmSync(root, { recursive: true, force: true }); }
});
