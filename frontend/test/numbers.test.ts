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
  it('own accounts: numbers.json count equals the file', () => {
    const own = JSON.parse(read('backend/config/own-accounts.json')) as { accounts: Record<string, unknown> };
    expect(Object.keys(own.accounts).length).toBe(numbers.ownAccounts);
  });
  it('accounts per role: one total per role in README and llms.txt, no team/external split', () => {
    const a = numbers.v52Accounts;
    for (const [label, n] of [['Pool claimers', a.poolClaimers], ['Link recipients (personal links)', a.dropRecipients], ['Drop senders', a.dropSenders], ['Pocket owners (deployed Pockets)', a.pocketOwners], ['Pool hosts', a.poolHosts]] as const) {
      expect(README).toContain(`| ${label} | ${n} |`);
    }
    expect(README).toContain(`**${a.all}** distinct accounts have used the v5.2 production contracts`);
    expect(LLMS).toContain(`${a.all} in total; ${a.poolClaimers} pool claimers, ${a.dropRecipients} link recipients, ${a.dropSenders} drop senders, ${a.pocketOwners} Pocket owners, ${a.poolHosts} pool hosts`);
    expect(README).not.toMatch(/\| External \||Team \(TEAM-RUN\)|distinct external/);
    expect(LLMS).not.toMatch(/external addresses/);
  });
  it('the recorded public-pool claims list matches numbers.json', () => {
    const t = JSON.parse(read('frontend/src/data/outside-testers.json')) as { claims: unknown[] };
    expect(t.claims.length).toBe(numbers.recordedPoolClaims);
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
