import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/lib/chain', () => ({ pub: {} }));
vi.mock('../src/lib/claim4', () => ({ keyStatus: async () => null }));
import { compareRadar, compareWithApi, distinctAccounts, distinctExternal, keyEras, V2_RELEASE_BLOCK, type EnvStats } from '../src/lib/radar';
import own from '../src/data/own.json';

const ownAddr = Object.values((own as { accounts: Record<string, string> }).accounts)[0];
const ext = '0x00000000000000000000000000000000000000e1';

describe('legacy-key telemetry', () => {
  it('splits deployed Pockets at the v2 release block and counts v1-era ones still holding QOR', async () => {
    const d = [
      { args: { pocket: '0x01', owner: ownAddr }, blockNumber: V2_RELEASE_BLOCK - 1n },
      { args: { pocket: '0x02', owner: ext }, blockNumber: V2_RELEASE_BLOCK - 9n },
      { args: { pocket: '0x03', owner: ext }, blockNumber: V2_RELEASE_BLOCK },
    ];
    const k = await keyEras(d, async (a) => (a === '0x02' ? 1n : 0n));
    expect(k.v1Era).toEqual({ total: 2, own: 1, external: 1, stillHoldingQor: 1, stillHoldingExternal: 1 });
    expect(k.v2Era).toEqual({ total: 1, own: 0, external: 1 });
  });
});

describe('API agreement', () => {
  const mine = { pockets: 3, drops: { created: 2, claimed: 1 }, pools: { created: 1 }, pocketsOwn: { own: 2, external: 1 } } as unknown as EnvStats;
  it('agrees when the API counts the same and names every differing field otherwise', () => {
    expect(compareWithApi(mine, { pockets: 3, drops: { created: 2, claimed: 1 }, pools: { created: 1 }, pocketsOwn: { own: 2, external: 1 } })).toEqual([]);
    expect(compareWithApi(mine, { pockets: 4, drops: { created: 2, claimed: 0 }, pools: { created: 1 }, pocketsOwn: { own: 2, external: 1 } })).toEqual(['pockets', 'drops claimed']);
    expect(compareWithApi(mine, undefined)).toEqual(['missing']);
  });
});

describe('distinct external accounts', () => {
  it('counts one account once across roles and instances, case-insensitive', () => {
    const a = '0x00000000000000000000000000000000000000aa', b = '0x00000000000000000000000000000000000000bb';
    expect(distinctExternal([{ externalAccounts: [a, b] }, { externalAccounts: [a] }, undefined])).toBe(2);
    expect(distinctExternal([{ externalAccounts: [] }])).toBe(0);
    expect(distinctAccounts([{ accounts: ['0xa', '0xb'] }, { accounts: ['0xa', '0xc'] }, undefined])).toBe(3);
  });
});

describe('log cache codec', () => {
  it('round-trips bigints in rows and args', async () => {
    const { _codec } = await import('../src/lib/radar');
    const rows = [{ eventName: 'LinkCreated', args: { linkId: 33n, sender: '0xab', amount: 10n ** 18n }, transactionHash: '0x01' as `0x${string}`, blockNumber: 10_748_000n }];
    expect(_codec.dec(_codec.enc(rows))).toEqual(rows);
  });
});

describe('browser count against the API radar numbers', () => {
  const split = { own: 1, external: 1 };
  const roles = { pocketOwners: 2, dropSenders: 1, dropRecipients: 1, poolHosts: 1, poolClaimers: 2 };
  const base = { pockets: 3, drops: { created: 2, claimed: 1 }, pools: { created: 1 }, pocketsOwn: split, roles, accounts: ['0xa', '0xb'], claimers: [{}, {}] } as unknown as EnvStats;
  it('agrees when every count matches', () => {
    expect(compareRadar(base, { ...base })).toEqual([]);
  });
  it('names the role counts, the account list and the pool claims that differ, on top of the headline counts', () => {
    const api = { ...base, pockets: 4, roles: { ...roles, poolClaimers: 3 }, accounts: ['0xa'], claimers: [{}] } as unknown as EnvStats;
    expect(compareRadar(base, api)).toEqual(['pockets', 'poolClaimers', 'distinct accounts', 'pool claims']);
  });
});
