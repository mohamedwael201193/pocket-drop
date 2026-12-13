// The data behind the /radar page, built on the server from the same log scan as /api/stats (so the page no longer has to
// read about three thousand log ranges from the public RPC in every visitor's browser). The shape matches the page's own
// EnvStats (frontend/src/lib/radar.ts): same counting rules, same "own" split, same ordering. Blocks and ids are strings
// so the payload is plain JSON; the page turns them back into bigint.
import type { OwnMap } from './stats.js';
import type { EvLog } from './statsv4.js';

export type RadarSplit = { own: number; external: number };
export interface RadarRecent { kind: string; ref: string; tx: string; block: string; who: string; own: boolean; at?: number }
export interface RadarClaimer { pool: string; recipient: string; payTo: string; own: boolean; tx: string; block: string }
export type RadarLogs = Record<'PocketDeployed' | 'LinkCreated' | 'LinkBound' | 'LinkConfirmed' | 'LinkClaimed' | 'LinkCancelled' | 'PoolCreated' | 'PoolClaimed', EvLog[]>;

const ROLES = ['pocketOwners', 'dropSenders', 'dropRecipients', 'poolHosts', 'poolClaimers'] as const;
type Role = (typeof ROLES)[number];

/** How many of the newest events the page lists under "Latest events". */
export const RECENT_LIMIT = 8;

const byBlockDesc = <T extends { blockNumber: bigint }>(a: T, b: T) => (a.blockNumber === b.blockNumber ? 0 : a.blockNumber < b.blockNumber ? 1 : -1);

/** Everything the page shows for one instance except the legacy-key block (`keyEras`) and the hybrid count, which the caller adds. */
export function buildRadarEnv(env: string, l: RadarLogs, own: OwnMap, times: Map<string, number> = new Map()) {
  const isOwn = (a: string) => own.has(a.toLowerCase());
  const split = (xs: string[]): RadarSplit => { let o = 0; for (const a of xs) if (isOwn(a)) o++; return { own: o, external: xs.length - o }; };
  const ownerOf = new Map(l.PocketDeployed.map((d) => [String(d.args.pocket).toLowerCase(), String(d.args.owner)]));
  const via = (p: unknown) => ownerOf.get(String(p).toLowerCase()) ?? String(p);
  const owners = l.PocketDeployed.map((d) => String(d.args.owner));
  const senders = l.LinkCreated.map((c) => via(c.args.sender));
  const recipients = l.LinkBound.map((b) => String(b.args.recipient));
  const hosts = l.PoolCreated.map((p) => via(p.args.host));
  const claimerAddrs = l.PoolClaimed.map((c) => String(c.args.recipient));
  const roleLists: Record<Role, string[]> = { pocketOwners: owners, dropSenders: senders, dropRecipients: recipients, poolHosts: hosts, poolClaimers: claimerAddrs };
  const uniq = (xs: string[]) => new Set(xs.filter(Boolean).map((a) => a.toLowerCase()));
  const roleSets = Object.fromEntries(ROLES.map((r) => [r, uniq(roleLists[r])])) as Record<Role, Set<string>>;
  const everyone = new Set(ROLES.flatMap((r) => [...roleSets[r]]));
  const external = [...everyone].filter((a) => !isOwn(a));
  const roles = Object.fromEntries(ROLES.map((r) => [r, roleSets[r].size])) as Record<Role, number>;
  const rolesOutside = Object.fromEntries(ROLES.map((r) => [r, [...roleSets[r]].filter((a) => !isOwn(a)).length])) as Record<Role, number>;
  const tag = (who: string) => ({ who, own: !!who && isOwn(who) });
  const recipientOf = new Map(l.LinkBound.map((b) => [String(b.args.linkId), String(b.args.recipient)]));
  const recent = [
    ...l.PocketDeployed.map((x) => ({ ...x, kind: 'Pocket deployed', ref: String(x.args.pocket), ...tag(String(x.args.owner)) })),
    ...l.LinkCreated.map((x) => ({ ...x, kind: 'Drop created', ref: String(x.args.linkId), ...tag(via(x.args.sender)) })),
    ...l.LinkClaimed.map((x) => ({ ...x, kind: 'Drop claimed', ref: String(x.args.linkId), ...tag(recipientOf.get(String(x.args.linkId)) ?? '') })),
    ...l.PoolCreated.map((x) => ({ ...x, kind: 'Pool created', ref: String(x.args.poolId), ...tag(via(x.args.host)) })),
    ...l.PoolClaimed.map((x) => ({ ...x, kind: 'Pool slot claimed', ref: String(x.args.poolId), ...tag(String(x.args.recipient)) })),
  ].sort(byBlockDesc).slice(0, RECENT_LIMIT).map((x): RadarRecent => {
    const at = times.get(x.blockNumber.toString());
    return { kind: x.kind, ref: x.ref, tx: x.transactionHash, block: x.blockNumber.toString(), who: x.who, own: x.own, ...(at !== undefined ? { at } : {}) };
  });
  const claimers = l.PoolClaimed.map((c) => ({ ...c, pool: String(c.args.poolId), recipient: String(c.args.recipient), payTo: String(c.args.payTo ?? '') }))
    .sort(byBlockDesc)
    .map((c): RadarClaimer => ({ pool: c.pool, recipient: c.recipient, payTo: c.payTo, own: isOwn(c.recipient), tx: c.transactionHash, block: c.blockNumber.toString() }));
  const everyEvent = Object.values(l).flat();
  return {
    env,
    pockets: l.PocketDeployed.length, pocketsOwn: split(owners),
    drops: { created: l.LinkCreated.length, bound: l.LinkBound.length, confirmed: l.LinkConfirmed.length, claimed: l.LinkClaimed.length, cancelled: l.LinkCancelled.length },
    dropSenders: split(senders), dropRecipients: split(recipients),
    pools: { created: l.PoolCreated.length, slotsClaimed: l.PoolClaimed.length }, poolHosts: split(hosts), poolClaimers: split(claimerAddrs),
    recent, claimers,
    externalAccounts: external.sort(), accounts: [...everyone].sort(), roles, rolesOutside,
    eventBlocks: everyEvent.map((x) => Number(x.blockNumber)).sort((a, b) => a - b),
  };
}

/** The distinct block numbers whose timestamps the "Latest events" list needs. */
export function recentBlocks(l: RadarLogs): bigint[] {
  const top = [...l.PocketDeployed, ...l.LinkCreated, ...l.LinkClaimed, ...l.PoolCreated, ...l.PoolClaimed].sort(byBlockDesc).slice(0, RECENT_LIMIT);
  return [...new Set(top.map((x) => x.blockNumber))];
}

export type RadarEnv = ReturnType<typeof buildRadarEnv> & { keyEras: unknown; hybridEvents: number | null };

/** Shared-store key of the last complete radar payload (the same Upstash database as the stats copy). */
export const RADAR_KEY = 'pd:radar:last';
/** Same edge policy as /api/stats: a fresh answer is kept 30 s and the last one is served while the edge re-reads (up to a day). */
export const RADAR_CACHE = { 'cache-control': 'public, max-age=0, must-revalidate', 'vercel-cdn-cache-control': 'max-age=600, stale-while-revalidate=86400' };
export const RADAR_STALE_CACHE = { 'cache-control': 'public, max-age=0, must-revalidate', 'vercel-cdn-cache-control': 'max-age=15, stale-while-revalidate=86400' };

/** The JSON body of /api/radar for one finished stats scan. `generatedAt` is the time the numbers were read from the chain. */
export function radarPayload(s: { value: unknown; radar: unknown }): Record<string, unknown> {
  const v = (s.value ?? {}) as { generatedAt?: string; headBlock?: string };
  if (!s.radar || typeof s.radar !== 'object') throw new Error('radar detail is not available from this scan');
  return { headBlock: v.headBlock ?? null, generatedAt: v.generatedAt ?? new Date().toISOString(), envs: s.radar };
}
