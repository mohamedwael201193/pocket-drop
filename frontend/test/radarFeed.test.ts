import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/lib/chain', () => ({ pub: {} }));
vi.mock('../src/lib/claim4', () => ({ keyStatus: async () => null }));
import { cachedEnv, feedSchema, fetchRadarFeed, getRadarFeed, loadEnvStats, MAX_CACHED_AGE_MS, readCachedFeed, resetFeedState, saveFeed, toEnvStats, type RawFeed } from '../src/lib/radarFeed';
import { LINK_PREFIX } from '../src/lib/v4';

const split = { own: 1, external: 2 };
const roles = { pocketOwners: 3, dropSenders: 2, dropRecipients: 2, poolHosts: 1, poolClaimers: 4 };
const rawEnv = (pockets = 5) => ({
  pockets, pocketsOwn: split, drops: { created: 4, bound: 3, confirmed: 2, claimed: 2, cancelled: 1 }, dropSenders: split, dropRecipients: split,
  pools: { created: 1, slotsClaimed: 3 }, poolHosts: split, poolClaimers: split,
  recent: [{ kind: 'Drop created', ref: '12', tx: '0x' + 'ab'.repeat(32), block: '11643000', who: '0x' + '01'.repeat(20), own: false, at: 1_765_000_000 }, { kind: 'Pocket deployed', ref: '0x' + '02'.repeat(20), tx: '0x' + 'cd'.repeat(32), block: '11642000', who: '0x' + '03'.repeat(20), own: true }],
  claimers: [{ pool: '9', recipient: '0x' + '04'.repeat(20), payTo: '0x' + '05'.repeat(20), own: false, tx: '0x' + 'ef'.repeat(32), block: '11641000' }],
  externalAccounts: ['0x' + '04'.repeat(20)], accounts: ['0x' + '01'.repeat(20), '0x' + '04'.repeat(20)], roles, rolesOutside: roles, eventBlocks: [1, 2, 3],
  keyEras: { v1Era: { total: 0, own: 0, external: 0, stillHoldingQor: 0, stillHoldingExternal: 0 }, v2Era: { total: 5, own: 1, external: 4 }, method: 'x' },
  hybridEvents: 7,
});
const raw = (over: Partial<RawFeed> = {}): RawFeed => ({ headBlock: '11643767', generatedAt: '2026-12-10T22:00:00.000Z', envs: { prod: rawEnv(5), lab: rawEnv(2) }, freshness: { stale: false, source: 'scan', ageSec: 0 }, ...over } as RawFeed);
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const reply = (body: unknown, status = 200) => async (_url?: unknown, _init?: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => resetFeedState());

describe('toEnvStats', () => {
  it('turns the API JSON into the page shape: bigint blocks, link ids with the instance prefix, pocket addresses as they are', () => {
    const s = toEnvStats('prodV51', rawEnv() as never, '2026-12-10T22:00:00.000Z');
    expect(s.env).toBe('prodV51');
    expect(s.recent[0]).toMatchObject({ kind: 'Drop created', id: `${LINK_PREFIX.prodV51}12`, block: 11_643_000n, at: 1_765_000_000 });
    expect(s.recent[1].id).toBe('0x' + '02'.repeat(20));
    expect(s.recent[1].at).toBeUndefined();
    expect(s.claimers[0]).toMatchObject({ pool: `${LINK_PREFIX.prodV51}9`, block: 11_641_000n });
    expect(s).toMatchObject({ source: 'api', generatedAt: '2026-12-10T22:00:00.000Z', hybridEvents: 7, pockets: 5 });
  });
});

describe('fetchRadarFeed', () => {
  it('reads /api/radar, validates it, keeps the copy for the next visit and reports how the API served it', async () => {
    const f = vi.fn(reply({ ok: true, ...raw({ freshness: { stale: true, source: 'store', ageSec: 90 } }) }));
    const x = await fetchRadarFeed(f as never);
    expect(String(f.mock.calls[0][0])).toMatch(/\/api\/radar$/);
    expect(Object.keys(x.envs).sort()).toEqual(['lab', 'prod']);
    expect(x.served).toEqual({ stale: true, source: 'store', ageSec: 90 });
    expect(x.fromBrowserCache).toBe(false);
  });
  it('rejects a bad status and an answer of the wrong shape', async () => {
    await expect(fetchRadarFeed(reply({ ok: false }, 502) as never)).rejects.toThrow('502');
    await expect(fetchRadarFeed(reply({ ok: true, envs: 'nope' }) as never)).rejects.toThrow('unexpected');
  });
  it('the schema ignores fields it does not know, so the API can add some', () => {
    expect(feedSchema.safeParse({ ...raw(), extra: 1 }).success).toBe(true);
  });
});

describe('browser copy', () => {
  it('round-trips a saved feed and tells the page it came from this browser', () => {
    const s = mem(); saveFeed(raw(), 1_000, s);
    const c = readCachedFeed(2_000, s)!;
    expect(c.fromBrowserCache).toBe(true);
    expect(c.savedAt).toBe(1_000);
    expect(c.envs.prod?.pockets).toBe(5);
    expect(cachedEnv('lab', 2_000, s)).toMatchObject({ updatedAt: 1_000, data: { pockets: 2, source: 'cache' } });
    expect(cachedEnv('prodV4', 2_000, s)).toBeNull();
  });
  it('drops a copy that is too old, corrupt, or missing', () => {
    const s = mem(); saveFeed(raw(), 1_000, s);
    expect(readCachedFeed(1_000 + MAX_CACHED_AGE_MS + 1, s)).toBeNull();
    s.setItem('pd.radar.feed.v1', '{not json');
    expect(readCachedFeed(2_000, s)).toBeNull();
    expect(readCachedFeed(2_000, mem())).toBeNull();
    expect(readCachedFeed(2_000, null)).toBeNull();
  });
});

describe('getRadarFeed and loadEnvStats', () => {
  it('the eight instance queries share one request', async () => {
    const f = vi.fn(reply({ ok: true, ...raw() }));
    await Promise.all(Array.from({ length: 8 }, () => getRadarFeed(f as never)));
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('takes an instance from the feed, and counts it in the browser when the API fails or lacks it', async () => {
    const chain = vi.fn(async (e: string) => ({ env: e, source: 'browser' }) as never);
    const ok = async () => ({ envs: { prod: { env: 'prod', source: 'api' } }, generatedAt: '', headBlock: null, served: null, fromBrowserCache: false }) as never;
    expect(await loadEnvStats('prod', ok, chain)).toMatchObject({ source: 'api' });
    expect(chain).not.toHaveBeenCalled();
    expect(await loadEnvStats('lab', ok, chain)).toMatchObject({ source: 'browser' });
    expect(await loadEnvStats('prod', async () => { throw new Error('down'); }, chain)).toMatchObject({ source: 'browser' });
    expect(chain).toHaveBeenCalledTimes(2);
  });
});

describe('account sample copy', () => {
  const sample = { sampled: 30, notEnforceable: 28, notRegistered: 27, head: 11_644_000n, window: 120 };
  it('round-trips the sample with its bigint head', async () => {
    const { savePq, readCachedPq } = await import('../src/lib/radarFeed');
    const s = mem(); savePq(sample, 500, s);
    expect(readCachedPq(900, s)).toEqual({ data: sample, updatedAt: 500 });
  });
  it('ignores a copy that is too old, damaged, or has fields missing', async () => {
    const { savePq, readCachedPq } = await import('../src/lib/radarFeed');
    const s = mem(); savePq(sample, 500, s);
    expect(readCachedPq(500 + MAX_CACHED_AGE_MS + 1, s)).toBeNull();
    s.setItem('pd.radar.pq.v1', JSON.stringify({ savedAt: 1, p: { sampled: 3, head: 'x' } }));
    expect(readCachedPq(2, s)).toBeNull();
    s.setItem('pd.radar.pq.v1', 'nope');
    expect(readCachedPq(2, s)).toBeNull();
    expect(readCachedPq(2, mem())).toBeNull();
  });
});
