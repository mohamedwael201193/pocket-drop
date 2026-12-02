import { useQuery } from '@tanstack/react-query';
import { API_BASE } from '../lib/config';
import { v52Of, type V52 } from '../lib/v52';
import { SourceBadge } from './ui';

/** The plain v5.2 numbers of /api/stats `summary` (escrow reconciled against the live contract balance). */
export const fetchV52 = async (): Promise<V52 | null> => {
  const r = await fetch(`${API_BASE}/api/stats`);
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  return v52Of(j?.summary);
};

export function V52LiveView({ v }: { v: V52 | null | undefined }) {
  if (!v) return <p className="text-xs text-zinc-500" data-testid="v52-panel-wait">Reading the v5.2 contracts…</p>;
  const cells: [string, string][] = [
    ['QOR held in escrow now', v.heldNow ?? '?'],
    ['QOR paid to link recipients', v.linksPaid],
    ['QOR paid to pool claimers', v.poolPaid],
    ['Personal links claimed by outside accounts', String(v.outsideClaims)],
    ['Claimed inside the QoreX app', String(v.qorexClaims)],
    ['ML-DSA-87 signatures accepted by pqcVerify', String(v.pqChecks)],
  ];
  return (
    <div data-testid="v52-panel">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {cells.map(([k, n]) => <div key={k} className="rounded-lg border border-zinc-200 p-2"><dt className="text-[11px] text-zinc-500">{k}</dt><dd className="font-mono text-base text-zinc-900">{n}</dd></div>)}
      </dl>
      <p className="mt-2 text-xs text-zinc-600">{v.reconciles === true ? 'The PocketDrop balance on chain equals funded − paid − drip and fees − refunded, summed from its events.' : 'Escrow check against the balance not available right now.'} Source: <a className="underline" href={`${API_BASE}/api/stats`} target="_blank" rel="noreferrer">/api/stats</a> (<code>summary</code>, with <code>curl</code> lines to check each number yourself).</p>
    </div>
  );
}

export function V52Live() {
  const { data } = useQuery({ queryKey: ['v52-summary'], queryFn: fetchV52, refetchInterval: 60_000 });
  return (
    <section className="mb-3 rounded-2xl border border-zinc-200 bg-white p-4" aria-label="v5.2 production, live">
      <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-zinc-900">Live now on v5.2 production</h2><SourceBadge kind="LIVE" /></div>
      <V52LiveView v={data} />
    </section>
  );
}
