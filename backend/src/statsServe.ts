// /api/stats never times out: it answers within a time budget, and if the chain scan is not done by then it answers
// with the last complete result (marked stale, with its age) while the scan keeps running and refreshes the store.
//
// Where the last complete result comes from, in order: this instance's memory; the shared store (Upstash, when
// configured); the snapshot bundled with the deployment (config/stats-snapshot.json). Every answer carries
// `freshness` so a reader can tell a fresh scan from a served copy, and `generatedAt` is always the time the numbers
// were read from the chain, never the time of the response.
import fs from 'node:fs';
import path from 'node:path';

export type Freshness = { stale: boolean; source: 'scan' | 'memory' | 'store' | 'bundled'; ageSec: number | null; reason?: string; budgetMs: number };
export type Store = { get(): Promise<string | null>; set(v: string): Promise<void> };
export type ServeResult = { value: Record<string, unknown>; freshness: Freshness };

const KEY = 'pd:stats:last';

let memory: { at: number; value: Record<string, unknown> } | null = null;
let inflight: Promise<Record<string, unknown>> | null = null;
export const resetServeState = () => { memory = null; inflight = null; };

export function upstashStore(url: string | null, token: string | null, f: typeof fetch = fetch): Store | null {
  if (!url || !token) return null;
  const base = url.replace(/\/$/, '');
  const H = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  return {
    async get() {
      const r = await f(`${base}/get/${encodeURIComponent(KEY)}`, { headers: H });
      if (!r.ok) return null;
      const j = (await r.json()) as { result?: string | null };
      return typeof j.result === 'string' ? j.result : null;
    },
    async set(v: string) {
      await f(`${base}/pipeline`, { method: 'POST', headers: H, body: JSON.stringify([['SET', KEY, v, 'EX', String(7 * 24 * 3600)]]) });
    },
  };
}

export function loadBundled(file = path.join(process.cwd(), 'config', 'stats-snapshot.json')): Record<string, unknown> | null {
  try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); return v && typeof v === 'object' ? v : null; } catch { return null; }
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
}): Promise<ServeResult> {
  const { scan, store = null, bundled = loadBundled, budgetMs = 40_000, now = Date.now, keepAlive = waitUntil } = opts;
  // One scan at a time per instance; a slow scan is shared by every request that arrives while it runs.
  if (!inflight) {
    inflight = scan()
      .then(async (v) => {
        memory = { at: now(), value: v };
        if (store) await store.set(JSON.stringify(v)).catch(() => undefined);
        return v;
      })
      .finally(() => { inflight = null; });
  }
  const running = inflight;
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
  if (memory) return { value: memory.value, freshness: { stale: true, source: 'memory', ageSec: ageOf(memory.value, t), reason, budgetMs } };
  if (store) {
    const s = await store.get().catch(() => null);
    if (s) { try { const v = JSON.parse(s); return { value: v, freshness: { stale: true, source: 'store', ageSec: ageOf(v, t), reason, budgetMs } }; } catch { /* fall through */ } }
  }
  const b = bundled();
  if (b) return { value: b, freshness: { stale: true, source: 'bundled', ageSec: ageOf(b, t), reason, budgetMs } };
  throw new Error(reason);
}
