import type { ServerResponse } from 'node:http';
import { buildDeps, clientIp, gate, send, type Req } from '../src/http.js';
import { reply } from '../src/handlers.js';
import { RULES } from '../src/ratelimit.js';
import { getStats, loadOwnAccounts } from '../src/stats.js';
import { log } from '../src/log.js';
import { RADAR_KEY, radarPayload } from '../src/radar.js';
import { SCAN_REUSE_SEC, serveStats, upstashSnapStore, upstashStore } from '../src/statsServe.js';

/** Same answer for everyone: the CDN keeps a fresh scan 10 min and serves the last copy while it re-reads the chain (up to
 *  1 day; the warm-stats workflow reads it every hour). A longer CDN life means far fewer chain scans, so less compute. Browsers revalidate every time. */
export const STATS_CACHE = { 'cache-control': 'public, max-age=0, must-revalidate', 'vercel-cdn-cache-control': 'max-age=600, stale-while-revalidate=86400' };
/** A served copy (the scan was still running) is kept only 15 s, so the next request picks up the finished scan. */
export const STATS_STALE_CACHE = { 'cache-control': 'public, max-age=0, must-revalidate', 'vercel-cdn-cache-control': 'max-age=15, stale-while-revalidate=86400' };
/** Answer well inside the 60 s function limit; the scan keeps running after the answer and refreshes the store. */
export const STATS_BUDGET_MS = 40_000;

export default async function handler(req: Req, res: ServerResponse) {
  if (gate(req, res, 'GET')) return;
  const d = buildDeps();
  const rl = await d.limiter.hit('stats:ip', clientIp(req), RULES.statsIp);
  if (!rl.ok) return send(res, reply(429, { ok: false, error: { name: 'RateLimited', message: 'Too many requests.' } }, { 'retry-after': String(rl.retryAfterSec) }));
  const radarStore = upstashStore(d.cfg.upstashUrl, d.cfg.upstashToken, fetch, RADAR_KEY);
  try {
    const r = await serveStats({
      budgetMs: STATS_BUDGET_MS,
      reuseSec: SCAN_REUSE_SEC,
      store: upstashStore(d.cfg.upstashUrl, d.cfg.upstashToken),
      scan: async () => {
        const s = await getStats(d.pub as any, d.cfg, loadOwnAccounts(), Date.now, 30_000, upstashSnapStore(d.cfg.upstashUrl, d.cfg.upstashToken));
        if (!s.ok) throw Object.assign(new Error(s.error), { notConfigured: s.status });
        // The same scan also feeds /api/radar: keep its shared copy as fresh as this one (the warm-stats job reads /api/stats every hour).
        if (radarStore && s.radar) await radarStore.set(JSON.stringify(radarPayload(s))).catch(() => undefined);
        return s.value as Record<string, unknown>;
      },
    });
    if (r.freshness.stale) log('warn', 'stats.served_stale', { source: r.freshness.source, ageSec: r.freshness.ageSec, reason: r.freshness.reason });
    send(res, { status: 200, body: { ok: true, ...r.value, freshness: r.freshness }, headers: r.freshness.stale ? STATS_STALE_CACHE : STATS_CACHE });
  } catch (e) {
    const nc = (e as { notConfigured?: number })?.notConfigured;
    if (nc) return send(res, reply(nc, { ok: false, error: { name: 'NotConfigured', message: (e as Error).message } }));
    log('error', 'stats.failed', { message: e instanceof Error ? e.message : String(e) });
    send(res, reply(502, { ok: false, error: { name: 'IndexFailed', message: 'Could not read chain logs.' } }));
  }
}
