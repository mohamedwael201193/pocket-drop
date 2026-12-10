// v4 statistics for /api/stats, computed exactly like the /radar page does from chain logs (so the two agree), plus
// legacy-key telemetry: which deployed Pockets were made while the app still derived keys the v1 way.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAbi, type Address, type Hex } from 'viem';
import { V4_INSTANCES, type V4Env } from './v4.js';
import type { OwnMap } from './stats.js';
import { ranges } from './limit.js';
import { buildRadarEnv, recentBlocks, type RadarEnv } from './radar.js';
import { buildSummary, checkQorexClaims, linkLedger, loadQorexClaims, poolLedger, type QorexClaim } from './summary.js';

/** First Diana block at or after the moment the v2 browser derivation went live in production
 *  (frontend deployment dpl_ELW885X5Vs2sNUwyzQwp1guDVtwR, ready 2026-11-20 04:24:18 UTC, commit 0643538 contains 43cc149). */
export const V2_RELEASE_BLOCK = 10412597n;
export const V4_FROM: Record<V4Env, { drop: bigint; pool: bigint }> = {
  prod: { drop: 10761515n, pool: 10761519n }, lab: { drop: 10761527n, pool: 10761528n }, // v5.2 (current)
  prodV51: { drop: 10757682n, pool: 10757686n }, labV51: { drop: 10757734n, pool: 10757736n }, // v5.1 (previous)
  prodV5: { drop: 10746804n, pool: 10746804n }, labV5: { drop: 10746809n, pool: 10746809n }, // v5 (previous)
  prodV4: { drop: 10388441n, pool: 10388334n }, labV4: { drop: 10388447n, pool: 10388349n }, // v4 (previous)
};

export const V4_EVENTS = parseAbi([
  'event PocketDeployed(address indexed pocket, address indexed owner, bytes32 salt)',
  'event LinkCreated(uint256 indexed linkId, address indexed sender, uint8 mode, uint256 amount, uint256 drip, uint256 relayerFee, uint64 expiry, bytes32 linkKeyHash)',
  'event LinkBound(uint256 indexed linkId, address indexed recipient, address payTo, bytes32 recipientKeyHash, uint64 bindDeadline, bool rebind, address relayer)',
  'event LinkConfirmed(uint256 indexed linkId, address indexed recipient, bytes32 recipientKeyHash)',
  'event LinkClaimed(uint256 indexed linkId, address indexed recipient, address payTo, uint256 amount, address relayer)',
  'event LinkCancelled(uint256 indexed linkId, address indexed sender, uint256 refunded)',
  'event PoolCreated(uint256 indexed poolId, address indexed host, uint32 slots, uint96 perSlot, uint64 expiry, bytes32 linkKeyHash)',
  'event PoolClaimed(uint256 indexed poolId, address indexed recipient, address payTo, uint32 taken, address relayer)',
]);
type EvName = (typeof V4_EVENTS)[number]['name'];
export interface EvLog { args: Record<string, unknown>; blockNumber: bigint; transactionHash: Hex }

export interface V4Reader {
  head(): Promise<bigint>;
  /** Events rebuilt from hybrid relays (a MsgCrossVMCall leaves no EVM log; see xvm.ts). Optional: older readers have none. */
  hybrid?(env: V4Env): Promise<(EvLog & { eventName: string })[]>;
  events(address: Address, name: EvName, from: bigint, to: bigint): Promise<EvLog[]>;
  /** Balance at block `at` (default: latest). The stats ledger reads the escrow balances at the head its events were read to. */
  balance(a: Address, at?: bigint): Promise<bigint>;
  /** Block timestamp (unix seconds) for the radar's "Latest events" list. Optional: without it those rows show the block number. */
  blockTime?(n: bigint): Promise<number | undefined>;
}

export interface Split { own: number; external: number }
export function buildV4Env(env: V4Env, l: Record<EvName, EvLog[]>, own: OwnMap) {
  const isOwn = (a: string) => own.has(a.toLowerCase());
  const bump = (s: Split, a: string) => { if (isOwn(a)) s.own++; else s.external++; };
  const ownerOf = new Map(l.PocketDeployed.map((d) => [String(d.args.pocket).toLowerCase(), String(d.args.owner)]));
  const via = (p: unknown) => ownerOf.get(String(p).toLowerCase()) ?? String(p);
  const S = (): Split => ({ own: 0, external: 0 });
  const pocketsOwn = S(); for (const d of l.PocketDeployed) bump(pocketsOwn, String(d.args.owner));
  const dropSenders = S(); for (const c of l.LinkCreated) bump(dropSenders, via(c.args.sender));
  const dropRecipients = S(); for (const b of l.LinkBound) bump(dropRecipients, String(b.args.recipient));
  const poolHosts = S(); for (const p of l.PoolCreated) bump(poolHosts, via(p.args.host));
  const poolClaimers = S(); for (const c of l.PoolClaimed) bump(poolClaimers, String(c.args.recipient));
  // Distinct accounts (metrics honesty): the per-role counts above count EVENTS (one per Pocket, link, rebind, slot).
  // These count each address once per role, and `all` counts each address once across every role.
  const roleAddrs: Record<'pocketOwners' | 'dropSenders' | 'dropRecipients' | 'poolHosts' | 'poolClaimers', string[]> = {
    pocketOwners: l.PocketDeployed.map((d) => String(d.args.owner)),
    dropSenders: l.LinkCreated.map((c) => via(c.args.sender)),
    dropRecipients: l.LinkBound.map((b) => String(b.args.recipient)),
    poolHosts: l.PoolCreated.map((p) => via(p.args.host)),
    poolClaimers: l.PoolClaimed.map((c) => String(c.args.recipient)),
  };
  const distinctSplit = (xs: string[]): Split => { const s = S(); for (const a of new Set(xs.map((x) => x.toLowerCase()))) bump(s, a); return s; };
  const distinctAccounts = {
    ...(Object.fromEntries(Object.entries(roleAddrs).map(([k, v]) => [k, distinctSplit(v)])) as Record<keyof typeof roleAddrs, Split>),
    all: distinctSplit(Object.values(roleAddrs).flat()),
    note: 'Each address counted once per role; `all` counts each address once across all roles. Addresses, not people.',
  };
  return {
    env, pockets: l.PocketDeployed.length, pocketsOwn, distinctAccounts,
    drops: { created: l.LinkCreated.length, bound: l.LinkBound.length, confirmed: l.LinkConfirmed.length, claimed: l.LinkClaimed.length, cancelled: l.LinkCancelled.length },
    dropSenders, dropRecipients, pools: { created: l.PoolCreated.length, slotsClaimed: l.PoolClaimed.length }, poolHosts, poolClaimers,
  };
}

/** Legacy-key telemetry from what the chain shows: deploy block vs the v2 release block, owner own/external, live balance. */
export async function keyEras(deployed: EvLog[], own: OwnMap, balance: (a: Address) => Promise<bigint>) {
  const isOwn = (a: string) => own.has(a.toLowerCase());
  const v1 = deployed.filter((d) => d.blockNumber < V2_RELEASE_BLOCK);
  const v2 = deployed.filter((d) => d.blockNumber >= V2_RELEASE_BLOCK);
  const bal = await Promise.all(v1.map((d) => balance(d.args.pocket as Address).catch(() => null)));
  const split = (xs: EvLog[]): Split => ({ own: xs.filter((d) => isOwn(String(d.args.owner))).length, external: xs.filter((d) => !isOwn(String(d.args.owner))).length });
  const holding = v1.filter((_, i) => (bal[i] ?? 0n) > 0n);
  return {
    v2ReleaseBlock: V2_RELEASE_BLOCK.toString(),
    v1Era: { total: v1.length, ...split(v1), stillHoldingQor: holding.length, stillHoldingExternal: holding.filter((d) => !isOwn(String(d.args.owner))).length, unreadable: bal.filter((b) => b === null).length },
    v2Era: { total: v2.length, ...split(v2) },
    method: 'Classified by the block each Pocket was deployed in, against the first block after the v2 key derivation went live in production. The chain cannot show how a key was derived: v1-era Pockets made by the app use v1 keys; builder scripts (own) may use independent keys; a v1 browser can still deploy a counterfactual Pocket after the release, so v2-era is "made after v2 shipped", not proof of v2. Pockets never deployed are not visible.',
  };
}

export async function getV4Stats(r: V4Reader & { scanInfo?: () => unknown }, own: OwnMap, qorex: QorexClaim[] = loadQorexClaims()) {
  const head = await r.head();
  const out: Record<string, unknown> = {};
  let summary: ReturnType<typeof buildSummary> | null = null;
  const radar: Record<string, RadarEnv> = {};
  await Promise.all((['prod', 'lab', 'prodV51', 'labV51', 'prodV5', 'labV5', 'prodV4', 'labV4'] as V4Env[]).map(async (env) => {
    const i = V4_INSTANCES[env]; const f = V4_FROM[env];
    const names: [Address, EvName, bigint][] = [
      [i.factory, 'PocketDeployed', f.drop], [i.drop, 'LinkCreated', f.drop], [i.drop, 'LinkBound', f.drop], [i.drop, 'LinkConfirmed', f.drop],
      [i.drop, 'LinkClaimed', f.drop], [i.drop, 'LinkCancelled', f.drop], [i.pool, 'PoolCreated', f.pool], [i.pool, 'PoolClaimed', f.pool],
    ];
    const hyP = r.hybrid ? r.hybrid(env).catch(() => null) : Promise.resolve([]);
    const res = await Promise.all(names.map(([a, n, from]) => r.events(a, n, from, head)));
    const l = Object.fromEntries(names.map(([, n], k) => [n, res[k]])) as Record<EvName, EvLog[]>;
    const hy = await hyP;
    // Events and escrow balances must describe the same block: a hybrid relay that landed after `head` is not counted yet.
    const merged = mergeHybrid(l, (hy ?? []).filter((e) => e.blockNumber <= head));
    const built = buildV4Env(env, merged, own);
    const eras = await keyEras(merged.PocketDeployed, own, r.balance);
    out[env] = { ...built, keyEras: eras, hybridRelayEvents: hy === null ? null : hy.length };
    const times = new Map<string, number>();
    if (r.blockTime) await Promise.all(recentBlocks(merged).map(async (b) => { const t = await r.blockTime!(b).catch(() => undefined); if (t !== undefined) times.set(b.toString(), t); }));
    radar[env] = { ...buildRadarEnv(env, merged, own, times), keyEras: eras, hybridEvents: hy === null ? null : hy.length };
    if (env === 'prod') {
      const [drop, pool] = await Promise.all([r.balance(i.drop as Address, head).catch(() => null), r.balance(i.pool as Address, head).catch(() => null)]);
      summary = buildSummary({
        headBlock: head.toString(), contracts: { router: i.router, factory: i.factory, drop: i.drop, pool: i.pool },
        ledger: linkLedger(merged, own), pool: poolLedger(merged), balances: { drop, pool },
        accounts: { all: built.distinctAccounts.all, poolClaimers: built.distinctAccounts.poolClaimers, dropRecipients: built.distinctAccounts.dropRecipients }, pockets: built.pockets,
        pqEvents: { bound: merged.LinkBound.length, claimed: merged.LinkClaimed.length, poolClaimed: merged.PoolClaimed.length },
        hybridRelays: hy === null ? null : hy.length, qorex: checkQorexClaims(qorex, merged), generatedAt: new Date().toISOString(),
      });
    }
  }));
  return { ...(summary ? { summary } : {}), radar, headBlock: head.toString(), prod: out.prod, lab: out.lab, prodV51: out.prodV51, labV51: out.labV51, prodV5: out.prodV5, labV5: out.labV5, prodV4: out.prodV4, labV4: out.labV4, current: 'v5.2', ...(r.scanInfo ? { scan: r.scanInfo() } : {}), note: 'prod/lab = current v5.2 contracts, prodV51/labV51 = previous v5.1 contracts, prodV5/labV5 = previous v5 contracts, prodV4/labV4 = previous v4 contracts (reported separately, never summed here). Same method as /radar: factory, drop and pool logs since deployment, plus the events of hybrid relays (MsgCrossVMCall, which leaves no EVM log) rebuilt from the native lane; own = listed in config/own-accounts.json. Counts are addresses, not people.' };
}

/** Add hybrid-relay events to the log lists. A PocketDeployed for a Pocket already in the logs is dropped (never counted twice). */
export function mergeHybrid(l: Record<EvName, EvLog[]>, hy: (EvLog & { eventName: string })[]): Record<EvName, EvLog[]> {
  const out = Object.fromEntries(Object.entries(l).map(([k, v]) => [k, [...v]])) as Record<EvName, EvLog[]>;
  const deployed = new Set(l.PocketDeployed.map((d) => String(d.args.pocket).toLowerCase()));
  for (const e of hy) {
    const list = out[e.eventName as EvName];
    if (!list) continue;
    if (e.eventName === 'PocketDeployed') { const k = String(e.args.pocket).toLowerCase(); if (deployed.has(k)) continue; deployed.add(k); }
    list.push({ args: e.args, blockNumber: e.blockNumber, transactionHash: e.transactionHash });
  }
  return out;
}

/** Committed copy of the v4 logs up to `toBlock` (config/v4-log-snapshot.json, written by scripts/snapshot-v4-logs.ts).
 *  Chain logs never change once a block is final, so the reader serves blocks up to `toBlock` from this file and reads
 *  only `toBlock + 1 .. head` from the RPC. Without it, /api/stats re-scanned about 1,000 log ranges per call and ran
 *  past the 60 s function limit. Keys are `<address lowercase>:<fromBlock>`. */
export interface V4LogSnapshot { version: 1; toBlock: string; generatedAt: string; scans: Record<string, SnapLog[]> }
export interface SnapLog { e: string; b: string; t: string; a: Record<string, unknown> }

const BIG = '__bigint:';
export const encodeArgs = (a: Record<string, unknown>) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'bigint' ? BIG + v.toString() : v]));
export const decodeArgs = (a: Record<string, unknown>) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'string' && v.startsWith(BIG) ? BigInt(v.slice(BIG.length)) : v]));
export const snapKey = (address: string, from: bigint) => `${address.toLowerCase()}:${from}`;

/** Default locations of config/v4-log-snapshot.json (working directory and next to this module, as for own-accounts). */
export function loadV4Snapshot(file?: string): V4LogSnapshot | null {
  const candidates = file ? [file] : [path.join(process.cwd(), 'config', 'v4-log-snapshot.json')];
  if (!file) { try { candidates.push(fileURLToPath(new URL('../config/v4-log-snapshot.json', import.meta.url))); } catch { /* no file URL */ } }
  for (const f of candidates) {
    try {
      const j = JSON.parse(fs.readFileSync(f, 'utf8')) as V4LogSnapshot;
      if (j && j.version === 1 && /^\d+$/.test(j.toBlock) && j.scans) return j;
    } catch { /* try next */ }
  }
  return null;
}

/** Reads logs the fast way for Diana: one getLogs per range for ALL v4 events of a contract (memoised, so the 5 drop events
 *  cost one scan), ranges fetched in parallel with at most `concurrency` calls in flight across the whole reader.
 *  With a snapshot, blocks up to `snapshot.toBlock` come from the committed file and only newer blocks are read. */
export type SnapshotV4Reader = V4Reader & {
  scanInfo(): { snapshotToBlock: string | null; rangesRead: number };
  /** Everything this reader has read so far as a snapshot up to `toBlock`; null when nothing finished. */
  exportSnapshot(toBlock: bigint): V4LogSnapshot | null;
  rawScan(address: Address, from: bigint, to: bigint): Promise<(EvLog & { eventName: string })[]>;
};

export function makeV4Reader(pub: any, chunk = 9000n, hybrid?: V4Reader['hybrid'], concurrency = 8, snapshot: V4LogSnapshot | null = null): SnapshotV4Reader {
  let inFlight = 0; const queue: (() => void)[] = [];
  let rangesRead = 0;
  const slot = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (inFlight >= concurrency) await new Promise<void>((r) => queue.push(r));
    inFlight++;
    try { return await fn(); } finally { inFlight--; queue.shift()?.(); }
  };
  const snapTo = snapshot ? BigInt(snapshot.toBlock) : null;
  const live = (address: Address, from: bigint, to: bigint) => from > to ? Promise.resolve([] as (EvLog & { eventName: string })[]) :
    Promise.all(ranges(from, to, chunk).map(([f, t]) => slot(() => { rangesRead++; return pub.getLogs({ address, events: V4_EVENTS, fromBlock: f, toBlock: t }) as Promise<any[]>; })))
      .then((parts) => parts.flat().map((x: any) => ({ eventName: x.eventName as string, args: x.args ?? {}, blockNumber: x.blockNumber, transactionHash: x.transactionHash })));
  const scans = new Map<string, Promise<(EvLog & { eventName: string })[]>>();
  const done = new Map<string, (EvLog & { eventName: string })[]>();
  const scan = (address: Address, from: bigint, to: bigint) => {
    const k = `${address.toLowerCase()}:${from}:${to}`;
    let p = scans.get(k);
    if (!p) {
      const snap = snapshot?.scans[snapKey(address, from)];
      if (snap && snapTo !== null && snapTo >= from && to > snapTo) {
        const old = snap.map((l) => ({ eventName: l.e, args: decodeArgs(l.a), blockNumber: BigInt(l.b), transactionHash: l.t as Hex }));
        p = live(address, snapTo + 1n, to).then((fresh) => [...old, ...fresh]);
      } else {
        p = live(address, from, to);
      }
      p.then((v) => { done.set(snapKey(address, from), v); }, () => scans.delete(k));
      scans.set(k, p);
    }
    return p;
  };
  return {
    ...(hybrid ? { hybrid } : {}),
    head: () => pub.getBlockNumber(),
    balance: (a, at) => slot(() => pub.getBalance(at === undefined ? { address: a } : { address: a, blockNumber: at })),
    blockTime: (n) => slot(() => pub.getBlock({ blockNumber: n }) as Promise<{ timestamp: bigint }>).then((b) => Number(b.timestamp)),
    async events(address, name, from, to) {
      return (await scan(address, from, to)).filter((e) => e.eventName === name).map(({ args, blockNumber, transactionHash }) => ({ args, blockNumber, transactionHash }));
    },
    /** Raw scan (all v4 events of one contract), used by the snapshot writer. */
    rawScan: (address: Address, from: bigint, to: bigint) => live(address, from, to),
    scanInfo: () => ({ snapshotToBlock: snapshot?.toBlock ?? null, rangesRead }),
    exportSnapshot(toBlock) {
      if (!done.size) return null;
      const out: V4LogSnapshot['scans'] = {};
      for (const [k, logs] of done) out[k] = logs.filter((l) => l.blockNumber <= toBlock).map((l) => ({ e: l.eventName, b: l.blockNumber.toString(), t: l.transactionHash, a: encodeArgs(l.args) }));
      return { version: 1, toBlock: toBlock.toString(), generatedAt: new Date().toISOString(), scans: out };
    },
  };
}

/** Every (contract, fromBlock) pair getV4Stats scans, so the snapshot writer covers exactly what the reader asks for. */
export function v4ScanTargets(): [Address, bigint][] {
  const out = new Map<string, [Address, bigint]>();
  for (const env of ['prod', 'lab', 'prodV51', 'labV51', 'prodV5', 'labV5', 'prodV4', 'labV4'] as V4Env[]) {
    const i = V4_INSTANCES[env]; const f = V4_FROM[env];
    for (const [a, from] of [[i.factory, f.drop], [i.drop, f.drop], [i.pool, f.pool]] as [Address, bigint][]) out.set(snapKey(a, from), [a, from]);
  }
  return [...out.values()];
}
