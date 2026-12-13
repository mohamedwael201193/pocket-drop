import type { ServerResponse } from 'node:http';
import { buildDeps, clientIp, gate, send, type Req } from '../src/http.js';
import { reply } from '../src/handlers.js';
import { RULES } from '../src/ratelimit.js';
import { getStats, loadOwnAccounts } from '../src/stats.js';
import { log } from '../src/log.js';
import { RADAR_CACHE, RADAR_KEY, RADAR_STALE_CACHE, radarPayload } from '../src/radar.js';
import { SCAN_REUSE_SEC, serveStats, upstashSnapStore, upstashStore } from '../src/statsServe.js';

/** Answer well inside the 60 s function limit; the scan keeps running after the answer and refreshes the store. */
export const RADAR_BUDGET_MS = 40_000;

/** What the /radar page shows for all eight contract instances, counted on the server from the same log scan as /api/stats
 *  (rolling snapshot, so a scan reads only the newest blocks). The page paints from this in well under a second and can still
 *  recount everything from the chain in the visitor's browser. */
export default async function handler(req: Req, res: ServerResponse) {
  if (gate(req, res, 'GET')) return;
  const d = buildDeps();
  const rl = await d.limiter.hit('radar:ip', clientIp(req), RULES.radarIp);
  if (!rl.ok) return send(res, reply(429, { ok: false, error: { name: 'RateLimited', message: 'Too many requests.' } }, { 'retry-after': String(rl.retryAfterSec) }));
  try {
    const r = await serveStats({
      name: 'radar',
      budgetMs: RADAR_BUDGET_MS,
      reuseSec: SCAN_REUSE_SEC,
      store: upstashStore(d.cfg.upstashUrl, d.cfg.upstashToken, fetch, RADAR_KEY),
      bundled: () => null,
      scan: async () => {
        const s = await getStats(d.pub as any, d.cfg, loadOwnAccounts(), Date.now, 30_000, upstashSnapStore(d.cfg.upstashUrl, d.cfg.upstashToken));
        if (!s.ok) throw Object.assign(new Error(s.error), { notConfigured: s.status });
        return radarPayload(s);
      },
    });
    if (r.freshness.stale) log('warn', 'radar.served_stale', { source: r.freshness.source, ageSec: r.freshness.ageSec, reason: r.freshness.reason });
    send(res, { status: 200, body: { ok: true, ...r.value, freshness: r.freshness }, headers: r.freshness.stale ? RADAR_STALE_CACHE : RADAR_CACHE });
  } catch (e) {
    const nc = (e as { notConfigured?: number })?.notConfigured;
    if (nc) return send(res, reply(nc, { ok: false, error: { name: 'NotConfigured', message: (e as Error).message } }));
    log('error', 'radar.failed', { message: e instanceof Error ? e.message : String(e) });
    send(res, reply(502, { ok: false, error: { name: 'IndexFailed', message: 'Could not read chain logs.' } }));
  }
}
