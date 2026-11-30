import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import numbers from '../src/data/numbers.json';
import pool from '../src/data/public-pool.json';
import { REVERIFY } from '../src/landing/data/recorded';

// Numbers drift check: README.md, llms.txt and the landing must say what src/data/numbers.json says.
const root = path.join(process.cwd(), '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');
const README = read('README.md');
const LLMS = read('llms.txt');
const r = numbers.reverify;

describe('numbers drift (src/data/numbers.json is the source)', () => {
  it('landing reverify receipt reads numbers.json', () => {
    expect(REVERIFY).toMatchObject({ passed: r.passed, failed: r.failed, evm: r.evm, cosmos: r.cosmos, ranOn: r.ranOn });
  });
  it('README badge and Numbers row', () => {
    expect(README).toContain(`reverify: ${r.passed} checks, ${r.failed} failed`);
    expect(README).toContain(`reverify-${r.passed}%20checks%20%C2%B7%20${r.failed}%20failed`);
    expect(README).toContain(`| ${r.passed} checks passed, ${r.failed} failed: ${r.evm} EVM and ${r.cosmos} Cosmos`);
  });
  it('llms.txt reverify line', () => {
    expect(LLMS).toContain(`${r.passed} passed on ${r.ranOn}`);
  });
  it('own accounts: README count equals the file', () => {
    const own = JSON.parse(read('backend/config/own-accounts.json')) as { accounts: Record<string, unknown> };
    expect(Object.keys(own.accounts).length).toBe(numbers.ownAccounts);
    expect(README).toContain(`(${numbers.ownAccounts} team accounts)`);
  });
  it('external claimers in README and llms.txt', () => {
    for (const doc of [README, LLMS]) expect(doc).toContain(`${numbers.externalClaimers} distinct external addresses`);
    expect(README).toContain(`pool **s${numbers.externalClaimersPool}**`);
  });
  it('no stale reverify totals left in the docs', () => {
    for (const old of ['793 checks', '781 checks', '793 passed on', '781 passed on']) {
      expect(README.includes(old) || LLMS.includes(old), old).toBe(false);
    }
  });
  it('public pool config is coherent', () => {
    expect(pool.path.startsWith(`/pool/s${pool.poolId}#k=`)).toBe(true);
  });
});
