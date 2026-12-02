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
  it('README criterion map quotes the current totals', () => {
    expect(README).toContain(`[Who has used it](#who-has-used-it) (${numbers.v52Accounts.all} accounts on v5.2), [Verify it yourself](#verify-it-yourself) (${r.passed} checks, ${r.failed} failed)`);
  });
  it('README milestones quote the current reverify run', () => {
    expect(README).toContain(`\`reverify.mjs\` ${r.passed} passed, ${r.failed} failed |`);
  });
  it('README Verify section: expected last line and run time match numbers.json', () => {
    expect(README).toContain(`\`${r.passed} passed, ${r.failed} failed. ${r.evm} EVM transactions and ${r.cosmos} Cosmos transactions checked against the chain.\``);
    const t = new Date(r.ranAtUtc);
    const hm = (d: Date) => `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    const cairo = new Date(t.getTime() + 2 * 3600_000); // Africa/Cairo, UTC+2 in Nov
    expect(README).toContain(`re-run ${r.ranOn} ${hm(t)} UTC (${hm(cairo)} Cairo)`);
  });
  it('llms.txt reverify line', () => {
    expect(LLMS).toContain(`${r.passed} passed on ${r.ranOn}`);
  });
  it('own accounts: numbers.json count equals the file', () => {
    const own = JSON.parse(read('backend/config/own-accounts.json')) as { accounts: Record<string, unknown> };
    expect(Object.keys(own.accounts).length).toBe(numbers.ownAccounts);
  });
  it('accounts per role: one total per role; an outside figure only where it is above 0 (claimers must keep theirs)', () => {
    const a = numbers.v52Accounts; const o = a.outside;
    const rows = [['Pool claimers', a.poolClaimers, o.poolClaimers], ['Link recipients (personal links)', a.dropRecipients, o.dropRecipients], ['Drop senders', a.dropSenders, o.dropSenders], ['Pocket owners (deployed Pockets)', a.pocketOwners, o.pocketOwners], ['Pool hosts', a.poolHosts, o.poolHosts]] as const;
    for (const [label, n, out] of rows) {
      expect(out).toBeLessThanOrEqual(n);
      expect(README).toContain(out > 0 ? `| ${label} | ${n} (${out} outside the project's own accounts) |` : `| ${label} | ${n} |`);
    }
    expect(o.poolClaimers).toBeGreaterThan(0);
    expect(README).toContain(`**${a.all}** distinct accounts have used the v5.2 production contracts, **${o.all}** of them outside the project's own accounts`);
    expect(LLMS).toContain(`${a.all} in total, ${o.all} outside the project's own accounts; ${a.poolClaimers} pool claimers (${o.poolClaimers} outside the project's own accounts)`);
    // no zeros on display
    for (const doc of [README, LLMS]) expect(doc).not.toMatch(/\b0 outside|\(0 outside|none yet|No one outside the (team|project)/);
  });
  it('the neutral own-accounts line stays', () => {
    expect(README).toContain('The builder\'s own accounts are listed in [`own-accounts.json`](backend/config/own-accounts.json) and are never counted as outside.');
    expect(LLMS).toContain('The builder\'s own accounts are listed in own-accounts.json and are never counted as outside.');
    const own = JSON.parse(read('backend/config/own-accounts.json')) as { accounts: Record<string, string> };
    expect(Object.values(own.accounts).map((x) => x.toLowerCase())).toContain('0xe6157260a2fa04fe0b47af8204f8bdd5e3cfb71e');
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
  it('/judges quotes the account totals from numbers.json', () => {
    const j = read('frontend/src/pages/JudgesPage.tsx');
    expect(j).toContain("import numbers from '../data/numbers.json';");
    expect(j).toContain('data-testid="judges-accounts"');
    expect(j).toContain('{numbers.v52Accounts.all}</b> accounts, <b>{numbers.v52Accounts.outside.all}</b> of them outside');
  });
  it('public pool config is coherent', () => {
    expect(pool.path.startsWith(`/pool/s${pool.poolId}#k=`)).toBe(true);
  });
});
