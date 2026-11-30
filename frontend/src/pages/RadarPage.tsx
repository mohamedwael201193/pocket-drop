import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Notice, SourceBadge, TxLink, cx } from '../components/ui';
import { Dash, Reveal } from '../components/bits';
import { Stage } from '../components/stage';
import { CountUp } from '../components/alive';
import { compareWithApi, distinctAccounts, distinctExternal, envStats, pqSample, V2_RELEASE_BLOCK, type EnvStats } from '../lib/radar';
import { API_BASE, addrUrl } from '../lib/config';
import { CURRENT_VERSION, INST, genOf, isProdLike, type Env } from '../lib/v4';
import { useHealth } from '../lib/queries';
import { fetchStats } from '../lib/api';
import { PHONE } from '../data/proofs';

const card = 'rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm';
const short = (a: string) => `${a.slice(0, 8)}…${a.slice(-6)}`;
const ago = (t: number) => { const s = Math.max(0, Math.floor(Date.now() / 1000) - t); return s < 90 ? `${s} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 172800 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };

/** True once `ms` have passed while `waiting` stays true (for a "still reading" note instead of an endless spinner). */
function useSlow(waiting: boolean, ms = 12_000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (!waiting) { setSlow(false); return; } const t = setTimeout(() => setSlow(true), ms); return () => clearTimeout(t); }, [waiting, ms]);
  return slow;
}

/** Placeholder with the card's shape while an instance's logs are read; says so when the RPC is slow, and why when it fails. */
function EnvSkeleton({ env, error }: { env: Env; error: unknown }) {
  const slow = useSlow(!error);
  return (
    <div className={card} data-testid={`radar-${env}-loading`} aria-busy={!error}>
      <div className="h-6 w-2/3 animate-pulse rounded-lg bg-stoneCard motion-reduce:animate-none" />
      <p className="mt-2 text-xs text-zinc-600">{isProdLike(env) ? 'Production' : 'Lab'} · {genOf(env)}: reading contract events from Diana…</p>
      <div className="mt-4 grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-stoneCard motion-reduce:animate-none" />)}</div>
      <div className="mt-5 space-y-3">{[90, 70, 50, 60].map((w) => <div key={w} className="h-2.5 animate-pulse rounded-full bg-stoneCard motion-reduce:animate-none" style={{ width: `${w}%` }} />)}</div>
      {error ? <div className="mt-4"><Notice tone="error">Could not read the logs: {(error as Error).message}</Notice></div>
        : slow && <p className="mt-4 text-xs text-amber-800" data-testid={`radar-${env}-slow`}>Still reading: the public RPC is slow right now. The same counts are on <a className="underline" href={`${API_BASE}/api/stats`} target="_blank" rel="noopener noreferrer">/api/stats</a>.</p>}
    </div>
  );
}

function Bar({ label, value, max, tone = 'bg-zinc-900' }: { label: string; value: number; max: number; tone?: string }) {
  const pct = max > 0 ? Math.max(value > 0 ? 4 : 0, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs"><span className="text-zinc-700">{label}</span><span className="font-mono text-zinc-900">{value}</span></div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-stoneCard"><motion.div className={cx('h-full rounded-full', tone)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} /></div>
    </div>
  );
}

const RoleRow = ({ label, n, out }: { label: string; n: number; out: number }) => (
  <div className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b border-zinc-100 py-2 text-sm last:border-0" data-testid="role-row">
    <span className="text-zinc-700">{label}</span>
    <span className="w-14 text-right font-mono text-sm text-zinc-900">{n}</span>
    <span className="w-20 text-right font-mono text-sm text-emerald-800" title="Not in backend/config/own-accounts.json">{out}</span>
  </div>
);

function EnvCard({ s }: { s: EnvStats }) {
  const i = INST[s.env];
  const max = Math.max(1, s.drops.created);
  return (
    <div className={card} data-testid={`radar-${s.env}`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-2xl text-zinc-900">{isProdLike(s.env) ? 'Production' : 'Lab (60 s delays)'} · {genOf(s.env)}{genOf(s.env) === CURRENT_VERSION ? '' : ' (previous)'}</h2><SourceBadge kind="LIVE" title="Read from chain logs just now" /></div>
      <p className="mt-1 font-mono text-xs text-zinc-500">router <a className="underline" href={addrUrl(i.router)} target="_blank" rel="noopener noreferrer">{i.router.slice(0, 10)}…</a> · factory <a className="underline" href={addrUrl(i.factory)} target="_blank" rel="noopener noreferrer">{i.factory.slice(0, 10)}…</a></p>
      <p className="mt-1 text-xs text-zinc-600" data-testid={`${s.env}-hybrid-note`}>{s.hybridEvents === null || s.hybridEvents === undefined
        ? 'Hybrid relays could not be read from the native lane just now; the counts below are from EVM logs only.'
        : <>Includes <b>{s.hybridEvents}</b> event{s.hybridEvents === 1 ? '' : 's'} from hybrid-signed relays (secp256k1 + ML-DSA-87). Those run as cross-VM calls, which leave no EVM log, so they are read from the native lane.</>}</p>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {([['Pockets deployed', s.pockets, 'pockets-deployed'], ['Drops created', s.drops.created, 'drops-created'], ['Pools created', s.pools.created, 'pools-created']] as const).map(([l, v, t]) => (
          <div key={l} className="rounded-2xl bg-stoneCard p-3"><div className="font-money text-4xl leading-none text-zinc-900" data-testid={`${s.env}-${t}`}><CountUp value={v} /></div><div className="text-xs text-zinc-600">{l}</div></div>
        ))}
      </div>
      <div className="mt-5 space-y-3">
        <Bar label="Created" value={s.drops.created} max={max} />
        <Bar label="Opened (bound)" value={s.drops.bound} max={max} tone="bg-amber-600" />
        <Bar label="Confirmed by sender" value={s.drops.confirmed} max={max} tone="bg-sky-700" />
        <Bar label="Claimed into a Pocket" value={s.drops.claimed} max={max} tone="bg-emerald-600" />
        <Bar label="Pool slots claimed" value={s.pools.slotsClaimed} max={Math.max(max, s.pools.slotsClaimed)} tone="bg-teal-800" />
      </div>
      <div className="mt-5" data-testid={`${s.env}-roles`}>
        <h3 className="mb-1 text-sm font-semibold text-zinc-900">Accounts per role (each address once per role)</h3>
        <div className="grid grid-cols-[1fr_auto_auto] gap-4 border-b border-zinc-200 pb-1 text-[11px] text-zinc-500"><span>Role</span><span className="w-14 text-right">Accounts</span><span className="w-20 text-right">of which outside the team&apos;s accounts</span></div>
        <RoleRow label="Pocket owners" n={s.roles.pocketOwners} out={s.rolesOutside.pocketOwners} />
        <RoleRow label="Drop senders" n={s.roles.dropSenders} out={s.rolesOutside.dropSenders} />
        <RoleRow label="Drop recipients" n={s.roles.dropRecipients} out={s.rolesOutside.dropRecipients} />
        <RoleRow label="Pool hosts" n={s.roles.poolHosts} out={s.rolesOutside.poolHosts} />
        <RoleRow label="Pool claimers" n={s.roles.poolClaimers} out={s.rolesOutside.poolClaimers} />
      </div>
      {s.recent.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-1 text-sm font-semibold text-zinc-900">Latest events</h3>
          <ul className="space-y-1.5 text-xs" data-testid={`${s.env}-recent`}>{s.recent.map((r) => (
            <li key={r.tx + r.kind} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b border-zinc-100 py-1.5 last:border-0">
              <span className="min-w-0 text-zinc-700">{r.kind} {r.kind === 'Pocket deployed' ? <a className="font-mono underline" href={addrUrl(r.id)} target="_blank" rel="noopener noreferrer" title={r.id}>{short(r.id)}</a> : <span className="font-mono">{r.id}</span>}
</span>
              <span className="flex items-center gap-2 text-zinc-500">{r.at ? <time dateTime={new Date(r.at * 1000).toISOString()} title={new Date(r.at * 1000).toLocaleString()}>{ago(r.at)}</time> : <span>block {r.block.toString()}</span>}<TxLink hash={r.tx} check /></span>
            </li>
          ))}</ul>
        </div>
      )}
      {s.claimers.length > 0 && (
        <details className="mt-4 text-xs" data-testid={`${s.env}-claimers`}>
          <summary className="cursor-pointer text-sm font-semibold text-zinc-900">Every pool claim ({s.claimers.length})</summary>
          <ul className="mt-2 space-y-1.5">{s.claimers.map((c) => (
            <li key={c.tx} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b border-zinc-100 py-1.5 last:border-0">
              <span className="min-w-0">Pool <span className="font-mono">{c.pool}</span> · <a className="font-mono underline" href={addrUrl(c.recipient)} target="_blank" rel="noopener noreferrer" title={c.recipient}>{short(c.recipient)}</a></span>
              <TxLink hash={c.tx} />
            </li>
          ))}</ul>
        </details>
      )}
    </div>
  );
}

function useEnv(e: Env) { return useQuery({ queryKey: ['radar', e], queryFn: () => envStats(e), refetchInterval: 60_000, retry: 1 }); }

export default function RadarPage() {
  const prod = useEnv('prod');
  const lab = useEnv('lab');
  const prodV51 = useEnv('prodV51');
  const labV51 = useEnv('labV51');
  const prodV5 = useEnv('prodV5');
  const labV5 = useEnv('labV5');
  const prodV4 = useEnv('prodV4');
  const labV4 = useEnv('labV4');
  const all = [prod, lab, prodV51, labV51, prodV5, labV5, prodV4, labV4];
  const allIn = all.every((x) => !!x.data);
  const pq = useQuery({ queryKey: ['pq-sample'], queryFn: () => pqSample(30, 120), refetchInterval: 120_000, retry: 1 });
  const { data: h } = useHealth();
  const roleSum = (s?: EnvStats) => (s ? Object.values(s.roles).reduce((a, b) => a + b, 0) : 0);
  const roleTotal = all.reduce((n, x) => n + roleSum(x.data), 0);
  const accDistinct = distinctAccounts(all.map((x) => x.data));
  const outDistinct = distinctExternal(all.map((x) => x.data));
  const api = useQuery({ queryKey: ['api-stats'], queryFn: fetchStats, refetchInterval: 120_000, retry: 1 });
  const apiV4 = api.data?.v4 as Record<string, Parameters<typeof compareWithApi>[1]> | undefined;
  const diffs = allIn && apiV4 ? (['prod', 'lab', 'prodV51', 'labV51', 'prodV5', 'labV5', 'prodV4', 'labV4'] as const).flatMap((e, i) => compareWithApi(all[i].data!, apiV4[e]).map((d) => `${e} ${d}`)) : null;
  // key eras describe the Pockets made before v5; every v5, v5.1 and v5.2 Pocket was deployed long after the v2 key release
  const eras = prodV4.data?.keyEras;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8" data-testid="radar">
      <Stage live eyebrow={<>Radar · v5.2 and previous v5.1, v5, v4 <SourceBadge kind="LIVE" /></>} title="What is actually on-chain">Every number is counted from contract events on Diana testnet when you opened this page. Every account that used a contract counts in the totals; accounts listed in the team&apos;s own-accounts file (TEAM-RUN) are never counted as outside. Nothing is added by hand.</Stage>

      <div className="grid gap-5 lg:grid-cols-2">
        <Reveal>{prod.data ? <EnvCard s={prod.data} /> : <EnvSkeleton env="prod" error={prod.error} />}</Reveal>
        <Reveal delay={0.08}>{lab.data ? <EnvCard s={lab.data} /> : <EnvSkeleton env="lab" error={lab.error} />}</Reveal>
      </div>
      <h2 className="mt-8 font-serif text-xl text-zinc-900" data-testid="radar-previous">Previous contracts (v5.1, v5 and v4)</h2>
      <p className="mt-1 text-sm text-zinc-600">Everything made before the v5.2 deploy on 26 Nov 2026 stays on the contracts it was made on (v5.1, v5, or v4 before 25 Nov) and keeps working. Counted here separately, never added into the v5.2 numbers above.</p>
      <div className="mt-3 grid gap-5 lg:grid-cols-2">
        <Reveal>{prodV51.data ? <EnvCard s={prodV51.data} /> : <EnvSkeleton env="prodV51" error={prodV51.error} />}</Reveal>
        <Reveal delay={0.08}>{labV51.data ? <EnvCard s={labV51.data} /> : <EnvSkeleton env="labV51" error={labV51.error} />}</Reveal>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Reveal>{prodV5.data ? <EnvCard s={prodV5.data} /> : <EnvSkeleton env="prodV5" error={prodV5.error} />}</Reveal>
        <Reveal delay={0.08}>{labV5.data ? <EnvCard s={labV5.data} /> : <EnvSkeleton env="labV5" error={labV5.error} />}</Reveal>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Reveal>{prodV4.data ? <EnvCard s={prodV4.data} /> : <EnvSkeleton env="prodV4" error={prodV4.error} />}</Reveal>
        <Reveal delay={0.08}>{labV4.data ? <EnvCard s={labV4.data} /> : <EnvSkeleton env="labV4" error={labV4.error} />}</Reveal>
      </div>

      <Reveal>
        <div className={cx(card, 'mt-5')} data-testid="usage">
          <h2 className="font-serif text-2xl text-zinc-900">Accounts that used it</h2>
          <p className="mt-1 text-sm text-zinc-700"><span className="font-mono text-2xl" data-testid="accounts-distinct">{allIn ? accDistinct : <span className="inline-block h-6 w-10 animate-pulse rounded bg-stoneCard align-middle motion-reduce:animate-none" aria-label="loading" />}</span> distinct accounts across all eight instances (v5.2, v5.1, v5 and v4, production and lab). One account that, say, owns a Pocket and also claimed a pool slot counts once. Addresses, not people. Of them, <span className="font-mono" data-testid="accounts-outside">{allIn ? outDistinct : '…'}</span> are outside the team&apos;s accounts (not in <code className="font-mono">backend/config/own-accounts.json</code>; TEAM-RUN accounts are never counted as outside).</p>
          <p className="mt-1 text-xs text-zinc-600"><span className="font-mono" data-testid="accounts-roles-total">{allIn ? roleTotal : <span className="inline-block h-3 w-6 animate-pulse rounded bg-stoneCard align-middle motion-reduce:animate-none" aria-label="loading" />}</span> account roles in total (an account counted once per role: Pocket owner, drop sender, drop recipient, pool host, pool claimer).</p>
        </div>
      </Reveal>

      <Reveal>
        <div className={cx(card, 'mt-5')} data-testid="key-eras">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-2xl text-zinc-900">Legacy keys still on chain</h2><SourceBadge kind="LIVE" title="PocketDeployed logs and Pocket balances read just now" /></div>
          {eras ? (
            <>
              <p className="mt-2 text-lg text-zinc-900" data-testid="key-eras-line"><b className="font-mono">{eras.v1Era.total}</b> v4 production Pockets were deployed before the v2 key release, <b className="font-mono">{eras.v1Era.stillHoldingQor}</b> of them still hold QOR. <b className="font-mono">{eras.v2Era.total}</b> were deployed after it.</p>
              <div className="mt-3 space-y-3">
                <Bar label="Before v2" value={eras.v1Era.total} max={Math.max(1, eras.v1Era.total + eras.v2Era.total)} tone="bg-amber-600" />
                <Bar label="Before v2 and still holding QOR" value={eras.v1Era.stillHoldingQor} max={Math.max(1, eras.v1Era.total + eras.v2Era.total)} tone="bg-red-700" />
                <Bar label="After v2" value={eras.v2Era.total} max={Math.max(1, eras.v1Era.total + eras.v2Era.total)} tone="bg-emerald-600" />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-600">Classified by the block each Pocket was deployed in, against block {V2_RELEASE_BLOCK.toString()}, the first block after the v2 key derivation went live. The chain cannot show how a key was derived: Pockets the app made before that block use v1 keys (the ML-DSA key follows from the classical key, so they are not quantum-safe); team scripts may use independent keys; a v1 browser can still deploy a Pocket later, so &quot;after v2&quot; means made after v2 shipped, not proof of v2. Pockets that were never deployed are not visible. Legacy users see a banner with a one-tap move to a new key.</p>
            </>
          ) : <p className="mt-2 text-sm text-zinc-500">Reading Pocket deployments… <Dash /></p>}
          <p className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-700" data-testid="api-agrees">
            {diffs === null ? (api.error ? <>/api/stats could not be read: {(api.error as Error).message}</> : <>Checking that <code className="font-mono">/api/stats</code> counts the same… <Dash /></>)
              : diffs.length === 0 ? <><b className="text-emerald-800">/api/stats agrees</b> with this page for all four instances (Pockets, drops created and claimed, pools, Pocket owners). The API reports v3, v4 and v5 separately.</>
              : <><b className="text-amber-800">/api/stats differs</b> on {diffs.join(', ')}. The API caches for 30 s, so a new event can show here first.</>}
          </p>
        </div>
      </Reveal>

      <Reveal>
        <div className={cx(card, 'mt-5')} data-testid="pq-sample">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-2xl text-zinc-900">Why Pockets exist</h2><SourceBadge kind="LIVE" title="pqcKeyStatus read from the chain just now for each sampled account" /></div>
          {pq.data ? (
            <>
              <p className="mt-2 text-lg text-zinc-900" data-testid="pq-line">PQ not enforceable on <b className="font-mono">{pq.data.notEnforceable}</b> of <b className="font-mono">{pq.data.sampled}</b> sampled accounts.</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">A live sample: the distinct senders of EVM transactions in the last {pq.data.window} blocks (head {pq.data.head.toString()}), each checked with the <code className="font-mono">pqcKeyStatus</code> precompile. &quot;Not enforceable&quot; means possessionProven is false, so a post-quantum signature check cannot be applied to that account. It is a sample of recent activity, not a census of the chain{h ? '' : ''}.</p>
              <div className="mt-3"><Bar label="possessionProven = false" value={pq.data.notEnforceable} max={Math.max(1, pq.data.sampled)} tone="bg-amber-600" /></div>
            </>
          ) : pq.error ? <Notice tone="error">Could not sample accounts: {(pq.error as Error).message}</Notice> : <p className="mt-2 text-sm text-zinc-500">Sampling recent accounts… <Dash /></p>}
        </div>
      </Reveal>

      <Reveal>
        <div className={cx(card, 'mt-5')}>
          <div className="flex items-center justify-between gap-2"><h2 className="font-serif text-2xl text-zinc-900">Phone timings</h2><SourceBadge kind="RECORDED" /></div>
          <p className="mt-2 text-sm text-zinc-700">On-chain steps on real phones: Android {PHONE.androidLabel}, iPhone {PHONE.iphoneLabel} (register key, open window, claim; the v3 flow). {PHONE.note} Source: {PHONE.source}.</p>
        </div>
      </Reveal>
    </div>
  );
}
