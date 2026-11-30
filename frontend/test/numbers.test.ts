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
  it('accounts per role: one total per role plus the "outside the team" column, in README and llms.txt', () => {
    const a = numbers.v52Accounts; const o = a.outside;
    expect(README).toContain("| Role on v5.2 production | Accounts | of which outside the team's accounts |");
    for (const [label, n, out] of [['Pool claimers', a.poolClaimers, o.poolClaimers], ['Link recipients (personal links)', a.dropRecipients, o.dropRecipients], ['Drop senders', a.dropSenders, o.dropSenders], ['Pocket owners (deployed Pockets)', a.pocketOwners, o.pocketOwners], ['Pool hosts', a.poolHosts, o.poolHosts]] as const) {
      expect(README).toContain(`| ${label} | ${n} | ${out} |`);
      expect(out).toBeLessThanOrEqual(n);
    }
    expect(README).toContain(`**${a.all}** distinct accounts have used the v5.2 production contracts, **${o.all}** of them outside the team's accounts`);
    expect(LLMS).toContain(`${a.all} in total, ${o.all} outside the team's accounts; ${a.poolClaimers} pool claimers (${o.poolClaimers} outside), ${a.dropRecipients} link recipients (${o.dropRecipients} outside), ${a.dropSenders} drop senders (${o.dropSenders} outside), ${a.pocketOwners} Pocket owners (${o.pocketOwners} outside), ${a.poolHosts} pool hosts (${o.poolHosts} outside)`);
  });
  it('the honest lines stay: no outside personal links yet (while the counts say so), TEAM-RUN never counted as outside', () => {
    const o = numbers.v52Accounts.outside;
    if (o.dropSenders === 0 && o.dropRecipients === 0) {
      for (const doc of [README, LLMS]) expect(doc).toContain('No one outside the team has sent or received a personal link yet.');
    }
    expect(README).toMatch(/TEAM-RUN accounts are listed there and are never counted as outside/);
    expect(LLMS).toContain('TEAM-RUN accounts are never counted as outside');
    expect(README).toContain(`(${numbers.ownAccounts} team and test accounts)`);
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
