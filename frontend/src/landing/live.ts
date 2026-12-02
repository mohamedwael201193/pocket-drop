import { createContext, useContext, useEffect, useState } from 'react';
import snapshot from './data/snapshot.json';
import { API_BASE } from './links';

type Inst = { pockets: number; drops: { claimed: number; created: number }; pools: { created: number; slotsClaimed: number }; hybridRelayEvents?: number };
export type Bait = { id: string; description: string; pocket: string; pocketWei: string; deployed: boolean; alarm: unknown[]; classicalKey?: string };
export type Row = { tx: string; height: number; bait: string; call: string; failed: boolean; lane?: string; time?: string };
export interface LiveState {
  /** 'live' once /api/health and /api/qday answered on this visit; 'snapshot' while waiting or when the API is down (values we captured earlier). */
  source: 'live' | 'snapshot';
  /** Same, for the counts read from /api/stats (pockets, links, pool slots). They can stay 'snapshot' while the rest is live. */
  countsSource: 'live' | 'snapshot';
  capturedAt: string;
  headBlock: number | null;
  relayHybrid: boolean; classicalOpen: boolean;
  pockets: number; linksClaimed: number; slotsClaimed: number; hybridEvents: number;
  baits: Bait[]; refused: Row[]; alarm: boolean;
  /** `summary` of /api/stats (current v5.2 production only); null until the API answers with it. */
  v52: V52 | null;
}
export interface V52 {
  linksFunded: string; linksPaid: string; heldNow: string | null; reconciles: boolean | null;
  outsideClaims: number; qorexClaims: number; pqChecks: number; poolPaid: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- API payloads are read defensively field by field */
/** Every refused attempt /api/qday reports: anyone's on-chain attempts plus the team bot's hourly attacks (both use the
 *  published classical keys). The API's on-chain scan only looks at the latest router transactions, so the bot rows keep
 *  the count from shrinking when the router is busy. Deduplicated by hash, newest first. */
export const refusedRows = (q: any): Row[] => {
  const all = [...(q?.log?.onChain?.rows ?? []), ...(q?.log?.teamBot?.rows ?? [])].filter((r: Row) => r && r.failed);
  const seen = new Set<string>();
  return all.filter((r: Row) => { const k = String(r.tx).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a: Row, b: Row) => b.height - a.height);
};
export const derive = (h: any, s: any, q: any, source: LiveState['source'], capturedAt: string): LiveState => {
  const inst = Object.values(s?.v4 ?? {}).filter((x: any) => x && typeof x === 'object' && 'pockets' in x) as Inst[];
  const sum = (f: (i: Inst) => number) => inst.reduce((n, i) => n + (f(i) || 0), 0);
  return {
    source, countsSource: source, capturedAt,
    headBlock: h?.headBlock ? Number(h.headBlock) : null,
    relayHybrid: h?.relay?.mode === 'hybrid', classicalOpen: !!h?.relay?.classicalPathOpen,
    pockets: sum((i) => i.pockets), linksClaimed: sum((i) => i.drops?.claimed), slotsClaimed: sum((i) => i.pools?.slotsClaimed), hybridEvents: sum((i) => i.hybridRelayEvents ?? 0),
    baits: Array.isArray(q?.baits) ? q.baits : [], refused: refusedRows(q), alarm: !!q?.alarm?.raised,
    v52: v52Of(s?.summary),
  };
};
/** The plain v5.2 block of /api/stats, read defensively; null when absent or malformed. */
export const v52Of = (m: any): V52 | null => {
  const e = m?.escrow?.links;
  if (!m || m.label !== 'LIVE' || !e || typeof e.funded !== 'string') return null;
  return {
    linksFunded: e.funded, linksPaid: String(e.paidToRecipients ?? '0'), heldNow: typeof e.heldNow === 'string' ? e.heldNow : null, reconciles: typeof e.reconciles === 'boolean' ? e.reconciles : null,
    outsideClaims: Number(m.outsideLinkClaims?.count ?? 0), qorexClaims: Number(m.qorexAppClaims?.count ?? 0), pqChecks: Number(m.postQuantum?.onChainChecksPassed ?? 0), poolPaid: String(m.escrow?.pools?.paidToClaimers ?? '0'),
  };
};
/* eslint-enable @typescript-eslint/no-explicit-any */

export const SNAPSHOT: LiveState = derive(snapshot.health, snapshot.stats, snapshot.qday, 'snapshot', snapshot.capturedAt);
const get = (p: string, signal: AbortSignal) => fetch(API_BASE + p, { signal }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });

type Counts = Pick<LiveState, 'pockets' | 'linksClaimed' | 'slotsClaimed' | 'hybridEvents' | 'countsSource' | 'v52'>;
const countsOf = (l: LiveState): Counts => ({ pockets: l.pockets, linksClaimed: l.linksClaimed, slotsClaimed: l.slotsClaimed, hybridEvents: l.hybridEvents, countsSource: l.countsSource, v52: l.v52 });

/** Merge: health + qday make the page LIVE on their own; the stats counts join when /api/stats answers (it is the slowest
 *  read). Until then the counts keep their last value and their own SNAPSHOT label. */
export const mergeLive = (prev: LiveState, h: unknown, q: unknown, s: unknown | null): LiveState => {
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- payload checked field by field in derive */
  const hh = h as any;
  const next = derive(hh, s, q, 'live', hh?.time ?? new Date().toISOString());
  return s ? next : { ...next, ...countsOf(prev) };
};

/** Reads /api/health and /api/qday (LIVE as soon as both answer) and /api/stats (counts) once on load and every 60 s.
 *  Until health and qday answer, the snapshot stays (labelled). */
export function useLive(): LiveState {
  const [st, setSt] = useState<LiveState>(SNAPSHOT);
  useEffect(() => {
    const ac = new AbortController();
    const run = async () => {
      const statsP = get('/api/stats', ac.signal).catch(() => null);
      try {
        const [h, q] = await Promise.all([get('/api/health', ac.signal), get('/api/qday', ac.signal)]);
        if (!h?.ok) return;
        setSt((prev) => mergeLive(prev, h, q, null));
        const s = await statsP;
        if (s?.ok) setSt((prev) => mergeLive(prev, h, q, s));
      } catch { /* API down or slow: keep the labelled snapshot */ }
    };
    void run();
    const t = setInterval(run, 60_000);
    return () => { ac.abort(); clearInterval(t); };
  }, []);
  return st;
}
export const qor = (wei: string) => (Number(BigInt(wei) / 10n ** 14n) / 1e4).toFixed(2);

export const LiveCtx = createContext<LiveState>(SNAPSHOT);
export const useLiveData = () => useContext(LiveCtx);
