import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Notice, SourceBadge, TxLink, cx } from '../components/ui';
import { Dash, Reveal } from '../components/bits';
import { Stage } from '../components/stage';
import { CountUp } from '../components/alive';
import { compareRadar, compareWithApi, distinctAccounts, distinctExternal, envStats, pqSample, V2_RELEASE_BLOCK, type EnvStats } from '../lib/radar';
import { bootEnv, getRadarFeed, loadEnvStats, readCachedPq, savePq } from '../lib/radarFeed';
import { API_BASE, addrUrl } from '../lib/config';
import { ALL_ENVS, CURRENT_VERSION, INST, genOf, isProdLike, type Env } from '../lib/v4';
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
      <p className="mt-2 text-xs text-zinc-600">{isProdLike(env) ? 'Production' : 'Lab'} · {genOf(env)}: reading the contract events…</p>
      <div className="mt-4 grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-stoneCard motion-reduce:animate-none" />)}</div>
      <div className="mt-5 space-y-3">{[90, 70, 50, 60].map((w) => <div key={w} className="h-2.5 animate-pulse rounded-full bg-stoneCard motion-reduce:animate-none" style={{ width: `${w}%` }} />)}</div>
      {error ? <div className="mt-4"><Notice tone="error">Could not read the logs: {(error as Error).message}</Notice></div>
        : slow && <p className="mt-4 text-xs text-amber-800" data-testid={`radar-${env}-slow`}>Still reading: the API and the public RPC are slow right now. The same counts are on <a className="underline" href={`${API_BASE}/api/stats`} target="_blank" rel="noopener noreferrer">/api/stats</a>.</p>}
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
  <div className="flex items-center justify-between gap-3 border-b border-zinc-100 py-2 text-sm last:border-0" data-testid="role-row">
    <span className="text-zinc-700">{label}</span>
    <span className="font-mono text-sm text-zinc-900">{n}{out > 0 && <span className="ml-2 font-sans text-xs text-emerald-800" title="Not in backend/config/own-accounts.json">({out} outside the project&apos;s own accounts)</span>}</span>
  </div>
);

const sourceTitle = (s: EnvStats) => s.source === 'browser' ? 'Counted from chain logs in this browser just now'
  : s.generatedAt ? `Counted from Diana contract logs by the API ${ago(Math.floor(Date.parse(s.generatedAt) / 1000))}${s.source === 'cache' ? ' (copy kept in this browser)' : ''}` : 'Read from chain logs just now';

function EnvCard({ s }: { s: EnvStats }) {
  const i = INST[s.env];
  const max = Math.max(1, s.drops.created);
  return (
    <div className={card} data-testid={`radar-${s.env}`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-2xl text-zinc-900">{isProdLike(s.env) ? 'Production' : 'Lab (60 s delays)'} · {genOf(s.env)}{genOf(s.env) === CURRENT_VERSION ? '' : ' (previous)'}</h2><SourceBadge kind="LIVE" title={sourceTitle(s)} /></div>
      {s.source === 'cache' && <p className="mt-1 text-xs text-amber-800" data-testid={`${s.env}-cached`}>Showing the copy from your last visit{s.generatedAt ? `, counted ${ago(Math.floor(Date.parse(s.generatedAt) / 1000))}` : ''}. Updating…</p>}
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

/** One instance: the copy from the last visit paints at once, the API answers in about a second, and if the API is down the
 *  page counts from the chain in this browser (the old way, slow on a first visit). */
function useEnv(e: Env) {
  const first = bootEnv(e);
  return useQuery({ queryKey: ['radar', e], queryFn: () => loadEnvStats(e), refetchInterval: 60_000, retry: 1, ...(first ? { initialData: first.data, initialDataUpdatedAt: first.updatedAt } : {}) });
}

type Verify = { state: 'idle' } | { state: 'running'; done: number; since: number } | { state: 'done'; diffs: string[]; ms: number } | { state: 'error'; message: string };
/** Recount every event from the public RPC in this browser, then compare with what the API reported. */
function useVerify(apiData: (EnvStats | undefined)[], apiStats: Record<string, Parameters<typeof compareWithApi>[1]> | undefined) {
  const [v, setV] = useState<Verify>({ state: 'idle' });
  const run = async () => {
    const since = Date.now(); let done = 0;
    setV({ state: 'running', done, since });
    try {
      const mine = await Promise.all(ALL_ENVS.map((e) => envStats(e).then((x) => { setV({ state: 'running', done: ++done, since }); return x; })));
      const diffs = ALL_ENVS.flatMap((e, i) => [...(apiData[i] ? compareRadar(mine[i], apiData[i]!) : ['missing']), ...(apiStats ? compareWithApi(mine[i], apiStats[e]).map((d) => `${d} (/api/stats)`) : [])].map((d) => `${e} ${d}`));
      setV({ state: 'done', diffs, ms: Date.now() - since });
    } catch (e) { setV({ state: 'error', message: (e as Error).message }); }
  };
  return { v, run };
}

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
  const pqFirst = useMemo(() => readCachedPq(), []);
  const pq = useQuery({ queryKey: ['pq-sample'], queryFn: async () => { const x = await pqSample(30, 120); savePq(x); return x; }, refetchInterval: 120_000, retry: 1, ...(pqFirst ? { initialData: pqFirst.data, initialDataUpdatedAt: pqFirst.updatedAt } : {}) });
  const { data: h } = useHealth();
  const roleSum = (s?: EnvStats) => (s ? Object.values(s.roles).reduce((a, b) => a + b, 0) : 0);
  const roleTotal = all.reduce((n, x) => n + roleSum(x.data), 0);
  const accDistinct = distinctAccounts(all.map((x) => x.data));
  const outDistinct = distinctExternal(all.map((x) => x.data));
  const api = useQuery({ queryKey: ['api-stats'], queryFn: fetchStats, refetchInterval: 120_000, retry: 1 });
  const apiV4 = api.data?.v4 as Record<string, Parameters<typeof compareWithApi>[1]> | undefined;
  const verify = useVerify(all.map((x) => x.data), apiV4);
  const headSource = prod.data?.source; // 'api' | 'cache' | 'browser'
  const feed = useQuery({ queryKey: ['radar-feed'], queryFn: () => getRadarFeed(), refetchInterval: 60_000, retry: 0 });
  // key eras describe the Pockets made before v5; every v5, v5.1 and v5.2 Pocket was deployed long after the v2 key release
  const eras = prodV4.data?.keyEras;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8" data-testid="radar">
      <Stage live eyebrow={<>Radar · v5.2 and previous v5.1, v5, v4 <SourceBadge kind="LIVE" /></>} title="What is actually on-chain">Every number is counted from contract events on Diana testnet. The API reads them in the background and keeps the count, so this page opens at once; you can recount every event yourself from the public RPC in your browser (see Verify below). Every account that used a contract counts in the totals. The builder's own accounts are listed in own-accounts.json and are never counted as outside. Nothing is added by hand.</Stage>

      <p className="mb-4 text-xs text-zinc-600" data-testid="radar-source">
        {headSource === 'browser' ? <>The API could not be reached, so this page counted the events itself from the chain in your browser (slow the first time, quick after).</>
          : headSource === 'cache' ? <>Showing the copy from your last visit while the API sends the latest count…</>
          : prod.data?.generatedAt ? <>Counted from Diana contract logs by the API <b>{ago(Math.floor(Date.parse(prod.data.generatedAt) / 1000))}</b>{feed.data?.headBlock ? <> (head block {feed.data.headBlock})</> : null}{feed.data?.served?.stale ? <>, served from the API&apos;s saved copy while it re-reads the chain</> : null}. Every minute the page asks again.</>
          : <>Reading the count… <Dash /></>}
      </p>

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
          <p className="mt-1 text-sm text-zinc-700"><span className="font-mono text-2xl" data-testid="accounts-distinct">{allIn ? accDistinct : <span className="inline-block h-6 w-10 animate-pulse rounded bg-stoneCard align-middle motion-reduce:animate-none" aria-label="loading" />}</span> distinct accounts across all eight instances (v5.2, v5.1, v5 and v4, production and lab). One account that, say, owns a Pocket and also claimed a pool slot counts once. Addresses, not people.{allIn && outDistinct > 0 && <> Of them, <span className="font-mono" data-testid="accounts-outside">{outDistinct}</span> are outside the project&apos;s own accounts.</>}</p>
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
              <p className="mt-3 text-xs leading-relaxed text-zinc-600">Classified by the block each Pocket was deployed in, against block {V2_RELEASE_BLOCK.toString()}, the first block after the v2 key derivation went live. The chain cannot show how a key was derived: Pockets the app made before that block use v1 keys (the ML-DSA key follows from the classical key, so they are not quantum-safe); builder scripts may use independent keys; a v1 browser can still deploy a Pocket later, so &quot;after v2&quot; means made after v2 shipped, not proof of v2. Pockets that were never deployed are not visible. Legacy users see a banner with a one-tap move to a new key.</p>
            </>
          ) : <p className="mt-2 text-sm text-zinc-500">Reading Pocket deployments… <Dash /></p>}
          <div className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-700" data-testid="api-agrees">
            {verify.v.state === 'done' ? (verify.v.diffs.length === 0
              ? <p><b className="text-emerald-800">/api/radar and /api/stats agree</b> with your browser&apos;s own count for all eight instances (Pockets, drops, pools, Pocket owners, accounts per role, pool claims), recounted from the public RPC in {Math.round(verify.v.ms / 1000)} s. The API reports v3, v4 and v5 separately.</p>
              : <p><b className="text-amber-800">The API differs</b> from your browser&apos;s count on {verify.v.diffs.join(', ')}. The API keeps its count about a minute, so a brand-new event can show in one place first.</p>)
              : verify.v.state === 'running' ? <p aria-live="polite">Recounting in your browser: {verify.v.done} of {ALL_ENVS.length} instances read from the public RPC… <Dash /></p>
              : verify.v.state === 'error' ? <p>Could not recount in this browser: {verify.v.message}</p>
              : headSource === 'browser' ? <p>These numbers were just counted in your browser, so there is nothing to compare.</p>
              : !allIn ? <p>Waiting for the count… <Dash /></p>
              : <p>The API counts these events for you. To check it, recount every event from the public RPC in this browser and compare. The first run reads about three thousand log ranges and can take minutes; the browser keeps closed ranges, so later runs take seconds.</p>}
            {verify.v.state !== 'running' && allIn && headSource !== 'browser' && <button type="button" onClick={() => void verify.run()} data-testid="verify-browser" className="mt-2 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:border-zinc-500">{verify.v.state === 'idle' ? 'Verify in my browser' : 'Recount again'}</button>}
          </div>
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
