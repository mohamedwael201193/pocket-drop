// The /radar numbers from the API (GET /api/radar), so the page can show them at once instead of reading about three thousand
// log ranges from the public RPC in the visitor's browser (measured: 394 s on a first visit). The API counts with the same rules
// as lib/radar.ts, from the same contract logs; the page can still recount everything in the browser ("Verify in my browser").
// The last answer is kept in localStorage, so a returning visitor sees numbers on the first paint.
import { z } from 'zod';
import { API_BASE } from './config';
import { ALL_ENVS, LINK_PREFIX, type Env } from './v4';
import type { EnvStats, PqSample } from './radar';

const split = z.object({ own: z.number(), external: z.number() });
const roles = z.object({ pocketOwners: z.number(), dropSenders: z.number(), dropRecipients: z.number(), poolHosts: z.number(), poolClaimers: z.number() });
const rawEnv = z.object({
  pockets: z.number(), pocketsOwn: split,
  drops: z.object({ created: z.number(), bound: z.number(), confirmed: z.number(), claimed: z.number(), cancelled: z.number() }),
  dropSenders: split, dropRecipients: split,
  pools: z.object({ created: z.number(), slotsClaimed: z.number() }), poolHosts: split, poolClaimers: split,
  recent: z.array(z.object({ kind: z.string(), ref: z.string(), tx: z.string(), block: z.string(), who: z.string(), own: z.boolean(), at: z.number().optional() })),
  claimers: z.array(z.object({ pool: z.string(), recipient: z.string(), payTo: z.string(), own: z.boolean(), tx: z.string(), block: z.string() })),
  externalAccounts: z.array(z.string()), accounts: z.array(z.string()), roles, rolesOutside: roles,
  eventBlocks: z.array(z.number()),
  keyEras: z.object({
    v1Era: split.extend({ total: z.number(), stillHoldingQor: z.number(), stillHoldingExternal: z.number() }),
    v2Era: split.extend({ total: z.number() }),
  }).passthrough(),
  hybridEvents: z.number().nullable(),
}).passthrough();
export const feedSchema = z.object({
  headBlock: z.string().nullable(),
  generatedAt: z.string(),
  envs: z.record(rawEnv),
  freshness: z.object({ stale: z.boolean(), source: z.string(), ageSec: z.number().nullable() }).passthrough().optional(),
}).passthrough();
export type RawFeed = z.infer<typeof feedSchema>;

export interface RadarFeed {
  envs: Partial<Record<Env, EnvStats>>;
  /** when the API read the numbers from the chain (ISO) */
  generatedAt: string;
  headBlock: string | null;
  /** how the API got this copy: a fresh scan, its memory, the shared store (null for a copy kept in this browser) */
  served: { stale: boolean; source: string; ageSec: number | null } | null;
  /** true when this copy came from this browser's storage, not from the network just now */
  fromBrowserCache: boolean;
}

/** Turn the API's plain JSON back into the page's EnvStats (blocks as bigint, ids with the instance's link prefix). */
export function toEnvStats(env: Env, r: z.infer<typeof rawEnv>, generatedAt?: string): EnvStats {
  const pre = LINK_PREFIX[env];
  return {
    env, pockets: r.pockets, pocketsOwn: r.pocketsOwn, drops: r.drops, dropSenders: r.dropSenders, dropRecipients: r.dropRecipients,
    pools: r.pools, poolHosts: r.poolHosts, poolClaimers: r.poolClaimers,
    recent: r.recent.map((x) => ({ kind: x.kind, id: x.kind === 'Pocket deployed' ? x.ref : `${pre}${x.ref}`, tx: x.tx as `0x${string}`, block: BigInt(x.block), who: x.who, own: x.own, ...(x.at !== undefined ? { at: x.at } : {}) })),
    claimers: r.claimers.map((c) => ({ pool: `${pre}${c.pool}`, recipient: c.recipient, payTo: c.payTo, own: c.own, tx: c.tx as `0x${string}`, block: BigInt(c.block) })),
    hybridEvents: r.hybridEvents, eventBlocks: r.eventBlocks, keyEras: r.keyEras as EnvStats['keyEras'],
    externalAccounts: r.externalAccounts, accounts: r.accounts, roles: r.roles, rolesOutside: r.rolesOutside,
    source: 'api', generatedAt,
  };
}

export function fromRaw(raw: RawFeed, served: RadarFeed['served'], fromBrowserCache = false): RadarFeed {
  const envs: RadarFeed['envs'] = {};
  for (const e of ALL_ENVS) { const r = raw.envs[e]; if (r) envs[e] = toEnvStats(e, r, raw.generatedAt); }
  return { envs, generatedAt: raw.generatedAt, headBlock: raw.headBlock, served, fromBrowserCache };
}

const KEY = 'pd.radar.feed.v1';
/** A copy older than this is not shown as a first paint (the page waits for the API instead). */
export const MAX_CACHED_AGE_MS = 7 * 24 * 3600 * 1000;
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const store = (): Store | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export function saveFeed(raw: RawFeed, now = Date.now(), s: Store | null = store()) {
  try { s?.setItem(KEY, JSON.stringify({ savedAt: now, raw })); } catch { /* full or private mode: just do not cache */ }
}
/** The copy this browser kept from the last visit, or null (none, unreadable, or too old). `savedAt` is when it was stored. */
export function readCachedFeed(now = Date.now(), s: Store | null = store()): (RadarFeed & { savedAt: number }) | null {
  try {
    const t = s?.getItem(KEY); if (!t) return null;
    const j = JSON.parse(t) as { savedAt?: unknown; raw?: unknown };
    const p = feedSchema.safeParse(j.raw);
    if (!p.success || typeof j.savedAt !== 'number' || now - j.savedAt > MAX_CACHED_AGE_MS) return null;
    return { ...fromRaw(p.data, p.data.freshness ?? null, true), savedAt: j.savedAt };
  } catch { return null; }
}

export async function fetchRadarFeed(f: typeof fetch = fetch, timeoutMs = 45_000): Promise<RadarFeed> {
  const r = await f(`${API_BASE}/api/radar`, typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? { signal: AbortSignal.timeout(timeoutMs) } : undefined);
  if (!r.ok) throw new Error(`/api/radar answered ${r.status}`);
  const p = feedSchema.safeParse(await r.json());
  if (!p.success) throw new Error('/api/radar answered something unexpected');
  saveFeed(p.data);
  return fromRaw(p.data, p.data.freshness ?? null);
}

/** One request at a time: the eight instance queries (and the page header) all wait on the same one. */
let inflight: Promise<RadarFeed> | null = null;
let last: { at: number; feed: RadarFeed } | null = null;
export const resetFeedState = () => { inflight = null; last = null; };
export function getRadarFeed(f: typeof fetch = fetch, now: () => number = Date.now, reuseMs = 5_000): Promise<RadarFeed> {
  if (last && now() - last.at < reuseMs) return Promise.resolve(last.feed);
  if (!inflight) inflight = fetchRadarFeed(f).then((x) => { last = { at: now(), feed: x }; return x; }).finally(() => { inflight = null; });
  return inflight;
}

/** One instance for the page: from the API when it answers; if it does not, counted from the chain in this browser (the old way). */
export async function loadEnvStats(env: Env, feed: () => Promise<RadarFeed> = getRadarFeed, chain: (e: Env) => Promise<EnvStats> = async (e) => (await import('./radar')).envStats(e)): Promise<EnvStats> {
  try {
    const x = (await feed()).envs[env];
    if (x) return x;
  } catch { /* fall back to the chain */ }
  return chain(env);
}

/** The first paint for one instance: what this browser kept from the last visit. `updatedAt` feeds react-query's staleness. */
export function cachedEnv(env: Env, now = Date.now(), s: Store | null = store()): { data: EnvStats; updatedAt: number } | null {
  const c = readCachedFeed(now, s); const e = c?.envs[env];
  return c && e ? { data: { ...e, source: 'cache' }, updatedAt: c.savedAt } : null;
}

/** `cachedEnv` for the live page: the browser copy is read and parsed once per page load, not once per render. */
let boot: ReturnType<typeof readCachedFeed> | undefined;
export const resetBootCopy = () => { boot = undefined; };
export function bootEnv(env: Env): { data: EnvStats; updatedAt: number } | null {
  if (boot === undefined) boot = readCachedFeed();
  const e = boot?.envs[env];
  return boot && e ? { data: { ...e, source: 'cache' }, updatedAt: boot.savedAt } : null;
}

const PQ_KEY = 'pd.radar.pq.v1';
/** The last account sample, kept so a returning visitor sees it at once (it is a sample of recent activity, refreshed every two minutes). */
export function savePq(p: PqSample, now = Date.now(), s: Store | null = store()) {
  try { s?.setItem(PQ_KEY, JSON.stringify({ savedAt: now, p: { ...p, head: p.head.toString() } })); } catch { /* not cached */ }
}
export function readCachedPq(now = Date.now(), s: Store | null = store()): { data: PqSample; updatedAt: number } | null {
  try {
    const t = s?.getItem(PQ_KEY); if (!t) return null;
    const j = JSON.parse(t) as { savedAt?: number; p?: Record<string, unknown> };
    const p = j.p;
    if (!p || typeof j.savedAt !== 'number' || now - j.savedAt > MAX_CACHED_AGE_MS || !/^\d+$/.test(String(p.head))) return null;
    const n = (k: string) => (typeof p[k] === 'number' ? (p[k] as number) : null);
    const [sampled, notEnforceable, notRegistered, window] = [n('sampled'), n('notEnforceable'), n('notRegistered'), n('window')];
    if (sampled === null || notEnforceable === null || notRegistered === null || window === null) return null;
    return { data: { sampled, notEnforceable, notRegistered, window, head: BigInt(String(p.head)) }, updatedAt: j.savedAt };
  } catch { return null; }
}
