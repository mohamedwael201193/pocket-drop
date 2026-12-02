import { describe, expect, it } from 'vitest';
import type { Address, Hex } from 'viem';
import { buildSummary, checkQorexClaims, linkLedger, loadQorexClaims, poolLedger } from '../src/summary.js';
import { getV4Stats, type EvLog, type V4Reader } from '../src/statsv4.js';
import { V4_INSTANCES } from '../src/v4.js';

const A = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as Address;
const T = (n: number) => ('0x' + n.toString(16).padStart(64, '0')) as Hex;
const ev = (args: Record<string, unknown>, block: number, tx = 0): EvLog => ({ args, blockNumber: BigInt(block), transactionHash: T(tx || block) });
const own = new Map([[A(1).toLowerCase(), 'team']]);
const E = 10n ** 18n;
const base = () => ({ PocketDeployed: [], LinkCreated: [], LinkBound: [], LinkConfirmed: [], LinkClaimed: [], LinkCancelled: [], PoolCreated: [], PoolClaimed: [] }) as Record<string, EvLog[]>;

// link 1: claimed by an outside account; link 2: cancelled before bind; link 3: bound, open; link 4: open, never bound
const sample = () => ({ ...base(),
  LinkCreated: [1, 2, 3, 4].map((id) => ev({ linkId: BigInt(id), sender: A(10), amount: 2n * E, drip: E / 10n, relayerFee: E / 4n }, id)),
  LinkBound: [ev({ linkId: 1n, recipient: A(5) }, 10), ev({ linkId: 1n, recipient: A(5) }, 11), ev({ linkId: 3n, recipient: A(1) }, 12)],
  LinkConfirmed: [ev({ linkId: 1n }, 13)],
  LinkClaimed: [ev({ linkId: 1n, recipient: A(5), payTo: A(6), amount: 2n * E }, 14, 99)],
  LinkCancelled: [ev({ linkId: 2n, refunded: 2n * E + E / 10n + E / 4n }, 15)],
  PoolCreated: [ev({ poolId: 1n, slots: 3, perSlot: E }, 20)],
  PoolClaimed: [ev({ poolId: 1n, recipient: A(5) }, 21), ev({ poolId: 1n, recipient: A(1) }, 22)],
});

describe('summary ledger', () => {
  it('counts distinct links and sums escrow from the events', () => {
    const g = linkLedger(sample() as never, own);
    expect(g.links).toEqual({ created: 4, bound: 2, confirmed: 1, claimed: 1, cancelled: 1, open: 2 });
    // funded 4 x 2.35; drip + fee paid once for links 1 and 3 (a rebind does not pay twice); link 2 refunded in full
    expect(g.escrowLinks.funded).toBe('9.4');
    expect(g.escrowLinks.dripAndFees).toBe('0.7');
    expect(g.escrowLinks.paidToRecipients).toBe('2');
    expect(g.escrowLinks.refunded).toBe('2.35');
    expect(g.escrowLinks.heldByEvents).toBe('4.35'); // link 3 amount 2 + link 4 amount 2 + its unpaid 0.35
    expect(g.outsideClaims).toEqual([{ linkId: '1', recipient: A(5), payTo: A(6), amountQor: '2', block: '14', tx: T(99) }]);
  });
  it('a claim by a team account is not an outside claim; an unknown amount is flagged', () => {
    const l = { ...sample(), LinkClaimed: [ev({ linkId: 1n, recipient: A(1), payTo: A(6) }, 14)] };
    const g = linkLedger(l as never, own);
    expect(g.outsideClaims).toHaveLength(0);
    expect(g.escrowLinks.unknownAmounts).toBe(1);
  });
  it('sums pools by their own per-slot price', () => {
    expect(poolLedger(sample() as never)).toMatchObject({ pools: 1, slots: 3, slotsClaimed: 2, funded: '3', paidToClaimers: '2' });
  });
  it('a recorded QoreX claim counts only when the chain paid that exact address for that link', () => {
    const l = sample();
    const r = checkQorexClaims([{ linkId: '1', payTo: A(6).toUpperCase().replace('0X', '0x'), date: 'd' }, { linkId: '1', payTo: A(7), date: 'd' }, { linkId: '9', payTo: A(6), date: 'd' }], l as never);
    expect(r.map((x) => x.onChain)).toEqual([true, false, false]);
    expect(r[0].tx).toBe(T(99));
  });
  it('the bundled QoreX list parses and every entry has a link id and a 0x address', () => {
    const q = loadQorexClaims();
    expect(q.length).toBeGreaterThan(0);
    for (const c of q) { expect(c.linkId).toMatch(/^\d+$/); expect(c.payTo).toMatch(/^0x[0-9a-fA-F]{40}$/); }
  });
});

describe('buildSummary', () => {
  const input = (dropBal: bigint | null) => {
    const l = sample();
    const ledger = linkLedger(l as never, own);
    return buildSummary({ headBlock: '100', contracts: { router: 'r', factory: 'f', drop: 'd', pool: 'p' }, ledger, pool: poolLedger(l as never), balances: { drop: dropBal, pool: E / 2n },
      accounts: { all: { own: 1, external: 2 }, poolClaimers: { own: 1, external: 1 }, dropRecipients: { own: 1, external: 1 } }, pockets: 3,
      pqEvents: { bound: 3, claimed: 1, poolClaimed: 2 }, hybridRelays: 7, qorex: checkQorexClaims([{ linkId: '1', payTo: A(6), date: 'd' }], l as never), generatedAt: 'now' });
  };
  it('reconciles the event ledger with the live contract balance', () => {
    expect(input(4n * E + (35n * E) / 100n).escrow.links).toMatchObject({ heldNow: '4.35', reconciles: true });
    expect(input(5n * E).escrow.links.reconciles).toBe(false);
    expect(input(null).escrow.links).toMatchObject({ heldNow: null, reconciles: null });
  });
  it('reports accounts, outside claims, QoreX claims, PQ checks and pool returns', () => {
    const s = input(0n);
    expect(s.label).toBe('LIVE');
    expect(s.accounts).toMatchObject({ distinct: 3, outside: 2, pockets: 3 });
    expect(s.outsideLinkClaims.count).toBe(1);
    expect(s.qorexAppClaims).toMatchObject({ label: 'RECORDED', count: 1 });
    expect(s.postQuantum.onChainChecksPassed).toBe(6);
    expect(s.escrow.pools).toMatchObject({ funded: '3', paidToClaimers: '2', heldNow: '0.5', returnedToHosts: '0.5' });
    expect(s.verifyIn60s[0]).toContain('"d"');
  });
});

describe('getV4Stats summary', () => {
  it('builds the summary from prod only and reads both contract balances', async () => {
    const asked: string[] = [];
    const r: V4Reader = { head: async () => 100n, balance: async (a) => { asked.push(a.toLowerCase()); return 0n; }, events: async () => [] };
    const s: any = await getV4Stats(r, own, []);
    expect(Object.keys(s)[0]).toBe('summary');
    expect(s.summary.contracts.drop).toBe(V4_INSTANCES.prod.drop);
    expect(asked).toEqual(expect.arrayContaining([V4_INSTANCES.prod.drop.toLowerCase(), V4_INSTANCES.prod.pool.toLowerCase()]));
    expect(s.summary.escrow.links.reconciles).toBe(true);
  });
});
