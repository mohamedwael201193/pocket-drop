import { beforeEach, describe, expect, it } from 'vitest';
import { resetServeState, serveStats, type Store } from '../src/statsServe.js';

const mem = (): Store & { v: string | null } => { const s = { v: null as string | null, async get() { return s.v; }, async set(x: string) { s.v = x; } }; return s; };
const later = <T>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));
const noKeep = () => undefined;

describe('serveStats', () => {
  beforeEach(() => resetServeState());

  it('returns the fresh scan when it finishes inside the budget', async () => {
    const r = await serveStats({ scan: async () => ({ generatedAt: 'x', n: 1 }), budgetMs: 100, bundled: () => null, keepAlive: noKeep });
    expect(r.value.n).toBe(1);
    expect(r.freshness).toMatchObject({ stale: false, source: 'scan' });
  });

  it('serves the bundled snapshot on a cold slow scan, then memory once the scan lands', async () => {
    const bundled = { generatedAt: new Date(Date.now() - 3_600_000).toISOString(), n: 0 };
    const r1 = await serveStats({ scan: () => later(60, { generatedAt: new Date().toISOString(), n: 2 }), budgetMs: 10, bundled: () => bundled, keepAlive: noKeep });
    expect(r1.freshness).toMatchObject({ stale: true, source: 'bundled' });
    expect(r1.freshness.ageSec).toBeGreaterThanOrEqual(3599);
    await later(80, 0);
    const r2 = await serveStats({ scan: () => later(60, { n: 3 }), budgetMs: 10, bundled: () => null, keepAlive: noKeep });
    expect(r2.value.n).toBe(2);
    expect(r2.freshness.source).toBe('memory');
  });

  it('writes each finished scan to the shared store and reads it on a cold instance', async () => {
    const store = mem();
    await serveStats({ scan: async () => ({ n: 7 }), budgetMs: 100, store, bundled: () => null, keepAlive: noKeep });
    expect(JSON.parse(store.v!).n).toBe(7);
    resetServeState();
    const r = await serveStats({ scan: () => later(50, { n: 8 }), budgetMs: 5, store, bundled: () => ({ n: 0 }), keepAlive: noKeep });
    expect(r.value.n).toBe(7);
    expect(r.freshness.source).toBe('store');
  });

  it('falls back when the scan fails and says why', async () => {
    const r = await serveStats({ scan: async () => { throw new Error('rpc down'); }, budgetMs: 100, bundled: () => ({ n: 0 }), keepAlive: noKeep });
    expect(r.freshness).toMatchObject({ stale: true, source: 'bundled' });
    expect(r.freshness.reason).toContain('rpc down');
  });

  it('shares one scan between concurrent requests and hands it to keepAlive', async () => {
    let calls = 0; const kept: Promise<unknown>[] = [];
    const scan = async () => { calls++; return later(20, { n: 1 }); };
    await Promise.all([1, 2, 3].map(() => serveStats({ scan, budgetMs: 100, bundled: () => null, keepAlive: (p) => kept.push(p) })));
    expect(calls).toBe(1);
    expect(kept.length).toBe(3);
  });

  it('does not hide a missing setting behind a copy', async () => {
    await expect(serveStats({ scan: async () => { throw Object.assign(new Error('no rpc'), { notConfigured: 503 }); }, budgetMs: 100, bundled: () => ({ n: 0 }), keepAlive: noKeep })).rejects.toThrow('no rpc');
  });

  it('throws when nothing at all is available', async () => {
    await expect(serveStats({ scan: () => later(50, {}), budgetMs: 5, bundled: () => null, keepAlive: noKeep })).rejects.toThrow(/budget/);
  });

  it('keeps one feed per name, so a second endpoint never serves the first one\'s copy or joins its scan', async () => {
    const a = await serveStats({ name: 'stats', scan: async () => ({ who: 'stats' }), budgetMs: 100, bundled: () => null, keepAlive: noKeep });
    const b = await serveStats({ name: 'radar', scan: async () => ({ who: 'radar' }), budgetMs: 100, bundled: () => null, keepAlive: noKeep });
    expect(a.value.who).toBe('stats');
    expect(b.value.who).toBe('radar');
    const slow = await serveStats({ name: 'radar', scan: () => later(60, { who: 'late' }), budgetMs: 10, bundled: () => null, keepAlive: noKeep });
    expect(slow.freshness).toMatchObject({ stale: true, source: 'memory' });
    expect(slow.value.who).toBe('radar');
  });
  it('reuses a young result from memory or the shared store instead of re-reading the chain', async () => {
    const now = () => Date.parse('2026-12-13T11:00:00Z');
    let scans = 0;
    const scan = async () => { scans++; return { generatedAt: '2026-12-13T11:00:00Z', n: scans }; };
    let saved: string | null = JSON.stringify({ generatedAt: '2026-12-13T10:58:00Z', n: 0 });
    const store: Store = { get: async () => saved, set: async (v) => { saved = v; } };
    const a = await serveStats({ scan, store, now, reuseSec: 300, keepAlive: () => undefined });
    expect(scans).toBe(0);
    expect(a.freshness).toMatchObject({ stale: false, source: 'store', ageSec: 120 });
    const b = await serveStats({ scan, store, now, reuseSec: 300, keepAlive: () => undefined });
    expect(b.freshness.source).toBe('memory');
    expect(scans).toBe(0);
    resetServeState();
    saved = JSON.stringify({ generatedAt: '2026-12-13T10:50:00Z', n: 0 });
    const c = await serveStats({ scan, store, now, reuseSec: 300, keepAlive: () => undefined });
    expect(scans).toBe(1);
    expect(c.freshness.source).toBe('scan');
  });
});
