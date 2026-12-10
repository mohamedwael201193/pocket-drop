import { describe, expect, it } from 'vitest';
import type { Address, Hex } from 'viem';
import { radarPayload } from '../src/radar.js';
import { getV4Stats, type EvLog, type V4Reader } from '../src/statsv4.js';
import { getStats, resetStatsCache } from '../src/stats.js';

const A = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as Address;
const H = (n: number) => ('0x' + n.toString(16).padStart(64, '0')) as Hex;
const ev = (args: Record<string, unknown>, block: bigint, tx = 1): EvLog => ({ args, blockNumber: block, transactionHash: H(tx) });
const own = new Map([[A(1).toLowerCase(), 'team']]);

describe('radar in the stats scan', () => {
  const reader = (): V4Reader => ({
    head: async () => 100n, balance: async () => 0n,
    events: async (_a, name) => (name === 'PocketDeployed' ? [ev({ pocket: A(10), owner: A(2) }, 90n)] : []),
    blockTime: async (b) => 1_000 + Number(b),
  });

  it('getV4Stats returns a radar entry per instance, with block times and the legacy-key block', async () => {
    const s: any = await getV4Stats(reader(), own);
    expect(Object.keys(s.radar)).toHaveLength(8);
    expect(s.radar.prod.pockets).toBe(1);
    expect(s.radar.prod.recent[0]).toMatchObject({ kind: 'Pocket deployed', block: '90', at: 1090 });
    expect(s.radar.prod.keyEras.v1Era.total).toBe(1);
    expect(s.radar.prod.hybridEvents).toBe(0);
  });

  it('a block-time read that fails leaves the row without a time instead of failing the scan', async () => {
    const r = { ...reader(), blockTime: async () => { throw new Error('rpc'); } };
    const s: any = await getV4Stats(r, own);
    expect(s.radar.prod.recent[0].at).toBeUndefined();
  });

  it('getStats keeps the radar detail out of /api/stats and hands it back beside it', async () => {
    resetStatsCache();
    const pub: any = {
      getBlockNumber: async () => 100n, getLogs: async () => [], getBalance: async () => 0n,
      getBlock: async () => ({ timestamp: 5n }),
    };
    const cfg: any = { contract: A(99), deployBlock: 90n, statsLookback: 1000n, rest: 'http://127.0.0.1:1' };
    const s: any = await getStats(pub, cfg, own, Date.now, 0);
    expect(s.ok).toBe(true);
    expect(s.value.v4.radar).toBeUndefined();
    expect(Object.keys(s.radar)).toHaveLength(8);
    const p: any = radarPayload(s);
    expect(p.headBlock).toBe('100');
    expect(Object.keys(p.envs)).toContain('labV4');
  });

  it('radarPayload refuses a scan that had no radar detail', () => {
    expect(() => radarPayload({ value: {}, radar: null })).toThrow(/not available/);
  });
});
