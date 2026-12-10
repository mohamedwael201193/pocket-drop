import { describe, expect, it } from 'vitest';
import type { Address, Hex } from 'viem';
import { buildRadarEnv, recentBlocks, RECENT_LIMIT, type RadarLogs } from '../src/radar.js';
import type { EvLog } from '../src/statsv4.js';

const A = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as Address;
const H = (n: number) => ('0x' + n.toString(16).padStart(64, '0')) as Hex;
const ev = (args: Record<string, unknown>, block: bigint, tx = 1): EvLog => ({ args, blockNumber: block, transactionHash: H(tx) });
const own = new Map([[A(1).toLowerCase(), 'team']]);
const empty = (): RadarLogs => ({ PocketDeployed: [], LinkCreated: [], LinkBound: [], LinkConfirmed: [], LinkClaimed: [], LinkCancelled: [], PoolCreated: [], PoolClaimed: [] });

describe('buildRadarEnv', () => {
  const l = {
    ...empty(),
    PocketDeployed: [ev({ pocket: A(10), owner: A(1) }, 5n, 1), ev({ pocket: A(11), owner: A(2) }, 6n, 2)],
    LinkCreated: [ev({ linkId: 7n, sender: A(11) }, 8n, 3)],
    LinkBound: [ev({ linkId: 7n, recipient: A(3) }, 9n, 4)],
    LinkClaimed: [ev({ linkId: 7n, recipient: A(3) }, 10n, 5)],
    PoolCreated: [ev({ poolId: 2n, host: A(10) }, 11n, 6)],
    PoolClaimed: [ev({ poolId: 2n, recipient: A(4), payTo: A(5) }, 12n, 7), ev({ poolId: 2n, recipient: A(1), payTo: A(1) }, 13n, 8)],
  } as RadarLogs;

  it('counts like the page: events per role, distinct accounts, own against outside', () => {
    const r = buildRadarEnv('prod', l, own);
    expect(r.pockets).toBe(2);
    expect(r.pocketsOwn).toEqual({ own: 1, external: 1 });
    expect(r.drops).toEqual({ created: 1, bound: 1, confirmed: 0, claimed: 1, cancelled: 0 });
    expect(r.dropSenders).toEqual({ own: 0, external: 1 }); // the sender is a Pocket owned by A(2)
    expect(r.poolHosts).toEqual({ own: 1, external: 0 }); // the host Pocket A(10) belongs to A(1)
    expect(r.poolClaimers).toEqual({ own: 1, external: 1 });
    expect(r.roles).toEqual({ pocketOwners: 2, dropSenders: 1, dropRecipients: 1, poolHosts: 1, poolClaimers: 2 });
    expect(r.rolesOutside).toEqual({ pocketOwners: 1, dropSenders: 1, dropRecipients: 1, poolHosts: 0, poolClaimers: 1 });
    expect(r.accounts).toEqual([A(1), A(2), A(3), A(4)].map((a) => a.toLowerCase()));
    expect(r.externalAccounts).toEqual([A(2), A(3), A(4)].map((a) => a.toLowerCase()));
  });

  it('lists the newest events first, resolves who is behind each one and attaches block times when known', () => {
    const r = buildRadarEnv('prod', l, own, new Map([['13', 1_700_000_000]]));
    expect(r.recent.map((x) => x.kind)).toEqual(['Pool slot claimed', 'Pool slot claimed', 'Pool created', 'Drop claimed', 'Drop created', 'Pocket deployed', 'Pocket deployed']);
    expect(r.recent[0]).toMatchObject({ ref: '2', block: '13', own: true, at: 1_700_000_000 });
    expect(r.recent[1].at).toBeUndefined();
    expect(r.recent.find((x) => x.kind === 'Drop claimed')).toMatchObject({ who: A(3), own: false, ref: '7' });
    expect(r.recent.find((x) => x.kind === 'Pocket deployed' && x.block === '6')?.ref).toBe(A(11));
  });

  it('keeps every pool claim, newest first, with where it was paid', () => {
    const r = buildRadarEnv('prod', l, own);
    expect(r.claimers).toEqual([
      { pool: '2', recipient: A(1), payTo: A(1), own: true, tx: H(8), block: '13' },
      { pool: '2', recipient: A(4), payTo: A(5), own: false, tx: H(7), block: '12' },
    ]);
  });

  it('gives the block of every event, ascending, for the sparkline, and caps the latest list', () => {
    const r = buildRadarEnv('prod', l, own);
    expect(r.eventBlocks).toEqual([5, 6, 8, 9, 10, 11, 12, 13]);
    const many = { ...empty(), PocketDeployed: Array.from({ length: 20 }, (_, i) => ev({ pocket: A(100 + i), owner: A(2) }, BigInt(i + 1), i + 1)) };
    expect(buildRadarEnv('prod', many, own).recent).toHaveLength(RECENT_LIMIT);
    expect(recentBlocks(many)).toEqual([20n, 19n, 18n, 17n, 16n, 15n, 14n, 13n]);
  });

  it('is plain JSON (no bigint anywhere)', () => {
    expect(() => JSON.stringify(buildRadarEnv('prod', l, own))).not.toThrow();
  });
});

