// /api/stats never times out: it answers within a time budget, and if the chain scan is not done by then it answers
// with the last complete result (marked stale, with its age) while the scan keeps running and refreshes the store.
//
// Where the last complete result comes from, in order: this instance's memory; the shared store (Upstash, when
// configured); the snapshot bundled with the deployment (config/stats-snapshot.json). Every answer carries
// `freshness` so a reader can tell a fresh scan from a served copy, and `generatedAt` is always the time the numbers
// were read from the chain, never the time of the response.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type Freshness = { stale: boolean; source: 'scan' | 'memory' | 'store' | 'bundled'; ageSec: number | null; reason?: string; budgetMs: number };
export type Store = { get(): Promise<string | null>; set(v: string): Promise<void> };
export type ServeResult = { value: Record<string, unknown>; freshness: Freshness };

/** /api/stats and /api/radar re-read the chain at most about once per 5 minutes; younger results are reused. */
export const SCAN_REUSE_SEC = 300;

const KEY = 'pd:stats:last';
const SNAP_KEY = 'pd:stats:v4snap';
const TTL_SEC = 30 * 24 * 3600;

// Per-feed state: /api/stats and /api/radar each keep their own last result and their own running scan.
type FeedState = { memory: { at: number; value: Record<string, unknown> } | null; inflight: Promise<Record<string, unknown>> | null };
const feeds = new Map<string, FeedState>();
const feed = (name: string) => { let f = feeds.get(name); if (!f) { f = { memory: null, inflight: null }; feeds.set(name, f); } return f; };
export const resetServeState = () => { feeds.clear(); };

export function upstashStore(url: string | null, token: string | null, f: typeof fetch = fetch, key = KEY): Store | null {
  if (!url || !token) return null;
  const base = url.replace(/\/$/, '');
  const H = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  return {
    async get() {
      const r = await f(`${base}/get/${encodeURIComponent(key)}`, { headers: H });
      if (!r.ok) return null;
      const j = (await r.json()) as { result?: string | null };
      return typeof j.result === 'string' ? j.result : null;
    },
    async set(v: string) {
      await f(`${base}/pipeline`, { method: 'POST', headers: H, body: JSON.stringify([['SET', key, v, 'EX', String(TTL_SEC)]]) });
    },
  };
}

/** Candidates for config/stats-snapshot.json: the working directory and the path next to this module (serverless
 *  bundles do not guarantee the working directory is the project root, as for own-accounts and the v4 snapshot). */
export function bundledCandidates(): string[] {
  const out = [path.join(process.cwd(), 'config', 'stats-snapshot.json')];
  try { out.push(fileURLToPath(new URL('../config/stats-snapshot.json', import.meta.url))); } catch { /* no file URL */ }
  return [...new Set(out)];
}

export function loadBundled(file?: string): Record<string, unknown> | null {
  for (const f of file ? [file] : bundledCandidates()) {
    try { const v = JSON.parse(fs.readFileSync(f, 'utf8')); if (v && typeof v === 'object') return v; } catch { /* try next */ }
  }
  return null;
}

/** The rolling v4 log snapshot in the shared store (see SnapStore in stats.ts). */
export function upstashSnapStore(url: string | null, token: string | null, f: typeof fetch = fetch) {
  const s = upstashStore(url, token, f, SNAP_KEY);
  if (!s) return null;
  return {
    async load() { const v = await s.get(); if (!v) return null; try { const j = JSON.parse(v); return j && j.version === 1 && /^\d+$/.test(String(j.toBlock)) && j.scans ? j : null; } catch { return null; } },
    save: (x: unknown) => s.set(JSON.stringify(x)),
  };
}

const ageOf = (v: Record<string, unknown>, now: number) => {
  const t = Date.parse(String(v.generatedAt ?? ''));
  return Number.isFinite(t) ? Math.max(0, Math.round((now - t) / 1000)) : null;
};

/** Vercel keeps a function alive for promises passed to waitUntil (request context); elsewhere this is a no-op. */
export function waitUntil(p: Promise<unknown>) {
  const ctx = (globalThis as Record<symbol, { get?: () => { waitUntil?: (p: Promise<unknown>) => void } }>)[Symbol.for('@vercel/request-context')];
  try { ctx?.get?.()?.waitUntil?.(p); } catch { /* not on Vercel */ }
}

export async function serveStats(opts: {
  scan: () => Promise<Record<string, unknown>>;
  store?: Store | null;
  bundled?: () => Record<string, unknown> | null;
  budgetMs?: number;
  now?: () => number;
  keepAlive?: (p: Promise<unknown>) => void;
  /** Which feed this is (default "stats"); each feed keeps its own memory and its own running scan. */
  name?: string;
  /** Reuse a result younger than this many seconds (this instance's memory, then the shared store) instead of
   *  re-reading the chain. A full scan is the API's heaviest work, so this caps it at about one per window for every
   *  instance and edge region together. 0 (default) always scans. */
  reuseSec?: number;
}): Promise<ServeResult> {
  const { scan, store = null, bundled = loadBundled, budgetMs = 40_000, now = Date.now, keepAlive = waitUntil, name = 'stats', reuseSec = 0 } = opts;
  const st = feed(name);
  if (reuseSec > 0 && !st.inflight) {
    const t0 = now();
    const young = (v: Record<string, unknown> | null | undefined) => { const a = v ? ageOf(v, t0) : null; return a !== null && a < reuseSec ? a : null; };
    const m = young(st.memory?.value);
    if (st.memory && m !== null) return { value: st.memory.value, freshness: { stale: false, source: 'memory', ageSec: m, budgetMs } };
    if (store) {
      const raw = await store.get().catch(() => null);
      if (raw) { try { const v = JSON.parse(raw); const a = young(v); if (a !== null) { st.memory = { at: t0, value: v }; return { value: v, freshness: { stale: false, source: 'store', ageSec: a, budgetMs } }; } } catch { /* scan */ } }
    }
  }
  // One scan at a time per instance; a slow scan is shared by every request that arrives while it runs.
  if (!st.inflight) {
    st.inflight = scan()
      .then(async (v) => {
        st.memory = { at: now(), value: v };
        if (store) await store.set(JSON.stringify(v)).catch(() => undefined);
        return v;
      })
      .finally(() => { st.inflight = null; });
  }
  const running = st.inflight;
  keepAlive(running.catch(() => undefined));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((r) => { timer = setTimeout(() => r('timeout'), budgetMs); });
  let reason = 'scan still running after the time budget';
  try {
    const first = await Promise.race([running, timeout]);
    if (first !== 'timeout') return { value: first, freshness: { stale: false, source: 'scan', ageSec: 0, budgetMs } };
  } catch (e) {
    if ((e as { notConfigured?: number })?.notConfigured) throw e; // a missing setting is an error, not a reason to serve a copy
    reason = `scan failed: ${e instanceof Error ? e.message : String(e)}`.slice(0, 160);
  } finally {
    clearTimeout(timer);
  }
  const t = now();
  if (st.memory) return { value: st.memory.value, freshness: { stale: true, source: 'memory', ageSec: ageOf(st.memory.value, t), reason, budgetMs } };
  if (store) {
    const s = await store.get().catch(() => null);
    if (s) { try { const v = JSON.parse(s); return { value: v, freshness: { stale: true, source: 'store', ageSec: ageOf(v, t), reason, budgetMs } }; } catch { /* fall through */ } }
  }
  const b = bundled();
  if (b) return { value: b, freshness: { stale: true, source: 'bundled', ageSec: ageOf(b, t), reason, budgetMs } };
  throw new Error(reason);
}
