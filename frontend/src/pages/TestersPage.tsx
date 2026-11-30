import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Mono, Page, PageTitle, SourceBadge } from '../components/ui';
import { SOURCE_URL, addrUrl, restTxUrl } from '../lib/config';
import { fetchQday, intruderFile } from '../lib/qday';
import testers from '../data/outside-testers.json';

const { pool, claims, call, challenge, account, definition, script } = testers;

function qorFromWei(wei: string): string {
  const n = Number(wei) / 1e18;
  if (!Number.isFinite(n)) return wei;
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function ChallengeLive() {
  const q = useQuery({ queryKey: ['qday'], queryFn: fetchQday, refetchInterval: 30_000, retry: 1 });
  if (q.isLoading) return <p className="text-sm text-zinc-600" data-testid="testers-qday-busy">Reading the bait Pockets from the chain…</p>;
  if (q.error || !q.data) return <p className="text-sm text-zinc-700" data-testid="testers-qday-error">The live bait status could not be read here. Open <Link to="/qday" className="underline">Q-Day Drill</Link>.</p>;
  const s = q.data;
  const file = intruderFile(s);
  const allKeys = s.baits.every((b) => b.keyUnchanged);
  const anyWindow = s.baits.some((b) => b.windowLive);
  return (
    <div className="space-y-3 text-sm text-zinc-700" data-testid="testers-qday-live">
      <p>
        Alarm {s.alarm.raised ? <b className="text-red-800">raised</b> : <b className="text-emerald-800">not raised</b>}.
        Registered ML-DSA-87 keys {allKeys ? 'unchanged on every bait' : <b className="text-red-800">changed on at least one bait</b>}.
        EVM windows {anyWindow ? <b className="text-red-800">open on at least one bait</b> : 'all closed'}.
      </p>
      <ul className="space-y-1 font-mono text-xs text-zinc-800" data-testid="testers-qday-balances">
        {s.baits.map((b) => (
          <li key={b.id}>{b.id}: {qorFromWei(b.pocketWei)} QOR{b.deployed ? '' : ' (not deployed yet; funds wait at the predicted address)'}</li>
        ))}
      </ul>
      <p data-testid="testers-qday-attempts">
        Attack log on this load: <b className="text-emerald-800">{file.refused} refused</b>
        {' · '}
        <b className={file.succeeded ? 'text-red-800' : 'text-zinc-900'} data-testid="testers-qday-succeeded">{file.succeeded} succeeded</b>.
        The full log is on <Link to="/qday" className="underline">Q-Day Drill</Link>.
      </p>
    </div>
  );
}

export default function TestersPage() {
  return (
    <Page narrow testId="testers-page">
      <PageTitle eyebrow={<>Proof · Public pool testers <SourceBadge kind="RECORDED" /></>} title="Public pool testers">
        {claims.length} addresses outside the team&apos;s accounts claimed from the v5.2 public pool. None of them is in the team&apos;s own-accounts list; TEAM-RUN accounts are never counted as outside.
        Anyone can re-verify each transaction.
      </PageTitle>

      <section className="space-y-3 rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="testers-calls">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl text-zinc-900">Public calls on X</h2>
          <SourceBadge kind="RECORDED" />
        </div>
        <p className="text-sm text-zinc-700">
          Account: <a href={account} target="_blank" rel="noopener noreferrer" className="underline decoration-zinc-300 underline-offset-2" data-testid="testers-x-account">{account}</a>.
        </p>
        <p className="text-sm text-zinc-700">
          A public call asked people to try receiving from the public pool. Valid entries are entered into a draw for one winner of 3,500 QOR on mainnet, announced 1 Dec.{' '}
          <a href={call} target="_blank" rel="noopener noreferrer" className="underline decoration-zinc-300 underline-offset-2" data-testid="testers-x-link">The post</a>.
        </p>
        <p className="text-sm text-zinc-700">
          A break challenge offered 10,000 QOR on mainnet to anyone who moves QOR out of a bait Pocket without its ML-DSA-87 key, or forges a spend, bind or claim. It ends 1 Dec.{' '}
          <a href={challenge} target="_blank" rel="noopener noreferrer" className="underline decoration-zinc-300 underline-offset-2" data-testid="testers-x-challenge">The post</a>.
        </p>
      </section>

      <section className="mt-5 space-y-3 rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="testers-challenge">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl text-zinc-900">Break-challenge result</h2>
          <SourceBadge kind="LIVE" />
        </div>
        <p className="text-sm text-zinc-700">Numbers below are read from the chain and <code className="font-mono">/api/qday</code> when you open this page.</p>
        <ChallengeLive />
      </section>

      <section className="mt-5 space-y-3 rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="testers-pool">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl text-zinc-900">The pool</h2>
          <SourceBadge kind="RECORDED" />
        </div>
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-zinc-600">Contracts</dt>
          <dd className="min-w-0 text-zinc-800">{pool.version} production DropPool, pool {pool.id}</dd>
          <dt className="text-zinc-600">DropPool</dt>
          <dd className="min-w-0"><a href={addrUrl(pool.contract)} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-zinc-300 underline-offset-2"><Mono>{pool.contract}</Mono></a></dd>
          <dt className="text-zinc-600">Slots</dt>
          <dd className="text-zinc-800">{pool.slots} × {pool.perSlotQor} QOR</dd>
          <dt className="text-zinc-600">Host</dt>
          <dd className="min-w-0 text-zinc-800">{pool.hostLabel} host Pocket <a href={addrUrl(pool.host)} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-zinc-300 underline-offset-2"><Mono>{pool.host}</Mono></a></dd>
        </dl>
        <p className="text-xs text-zinc-600">{definition} This page is a snapshot of those claims; later claims appear in the live counts on <Link to="/radar" className="underline">Radar</Link>.</p>
      </section>

      <section className="mt-5 space-y-3 rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="testers-list">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl text-zinc-900">{claims.length} pool claimers outside the team&apos;s accounts</h2>
          <SourceBadge kind="RECORDED" />
        </div>
        <p className="text-sm text-zinc-700">All {claims.length} are v5.2 production pool claimers, each a distinct address. No one outside the team has sent or received a personal link yet. Totals per role, with the outside column, are live on Radar.</p>
        <ul className="divide-y divide-zinc-100">
          {claims.map((c, i) => (
            <li key={c.tx} className="space-y-1 py-3" data-testid={`testers-claim-${i}`}>
              <p className="text-xs text-zinc-600">Claimer</p>
              <p><Mono className="text-sm text-zinc-900">{c.address}</Mono></p>
              <p className="text-xs text-zinc-600">Transaction</p>
              <p className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3">
                <Link to={`/check/${c.tx}`} className="break-all font-mono text-xs text-zinc-800 underline decoration-zinc-300 underline-offset-2" data-testid={`testers-check-${i}`}>{c.tx}</Link>
                <a href={restTxUrl(c.tx)} target="_blank" rel="noopener noreferrer" className="text-xs text-zinc-600 underline decoration-zinc-300 underline-offset-2">raw Diana record</a>
              </p>
            </li>
          ))}
        </ul>
        <p className="text-xs text-zinc-600">
          Each hash opens the checker, which reads Diana directly; the raw record comes from the Diana REST endpoint. Re-check: <code className="font-mono">{script}</code>. The recorded file is{' '}
          <a className="underline" href={`${SOURCE_URL}/blob/main/frontend/evidence/outside-testers.json`} target="_blank" rel="noopener noreferrer" data-testid="testers-json">outside-testers.json</a>.
        </p>
      </section>
    </Page>
  );
}
