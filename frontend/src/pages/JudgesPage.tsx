import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check } from '../components/icons';
import { Mono, PageTitle, Skeleton, SourceBadge, Notice } from '../components/ui';
import { RequirementsList } from '../components/RequirementsList';
import v4 from '../data/v4.json';
import { addrUrl, SOURCE_URL, TESTNET_BADGE, txUrl } from '../lib/config';
import { dropAbi, poolAbi } from '../lib/abi4';
import { INST } from '../lib/v4';
import { fmtQor, pub } from '../lib/chain';
import { useHealth } from '../lib/queries';
import tests from '../data/tests.json';
import { SamplePoolCard } from '../components/samplePool';
import { V52Live } from '../components/V52Live';
import { REQUIREMENTS } from '../data/requirements';
import selfRelay from '../../evidence/v4/e2e/self-relay-v5.json';
import delta from '../../evidence/v4/e2e/delta-run-2026-11-26.json';
import intercept from '../../evidence/v4/e2e/intercept-confirmed-v5.json';
import smsDrill from '../../evidence/v4/e2e/intercept-sms-v52.json';
import realPhone from '../../evidence/v4/e2e/real-phone-sms-v52.json';
import askRun from '../../evidence/v4/e2e/ask-by-link-v52.json';
import outsideConfirmed from '../data/outside-confirmed-v52.json';
import numbers from '../data/numbers.json';
import { AUDIT_MATRIX, QCAI_RUNS } from '../data/auditMatrix';
import type { Health } from '../lib/api';
import { COSTS_NOTE, RELAY_COSTS, deliveryCostUqor, deliveryFeeWei } from '../lib/fees';

const blob = (p: string) => `${SOURCE_URL}/blob/main/${p}`;
const CONTRACTS = [
  ['router', 'PocketRouter'],
  ['factory', 'PocketFactory'],
  ['vaultImpl', 'PocketVault (clone implementation)'],
  ['drop', 'PocketDrop'],
  ['pool', 'DropPool'],
] as const;
const ENVS = [
  ['prod', 'v5.2 production'],
  ['lab', 'v5.2 lab'],
  ['prodV51', 'v5.1 production (previous)'],
  ['labV51', 'v5.1 lab (previous)'],
  ['prodV5', 'v5 production (previous)'],
  ['labV5', 'v5 lab (previous)'],
  ['prodV4', 'v4 production (previous)'],
  ['labV4', 'v4 lab (previous)'],
] as const;

function useFacts() {
  return useQuery({
    queryKey: ['v4-facts'], refetchInterval: 30_000,
    queryFn: async () => {
      // production counts on the current v5.2 contracts and on the previous v5.1, v5 and v4 contracts, read separately
      const one = async (e: 'prod' | 'prodV51' | 'prodV5' | 'prodV4') => {
        const [links, pools, escrow, poolEscrow] = await Promise.all([
          pub.readContract({ address: INST[e].drop, abi: dropAbi, functionName: 'linkCount' }) as Promise<bigint>,
          pub.readContract({ address: INST[e].pool, abi: poolAbi, functionName: 'poolCount' }) as Promise<bigint>,
          pub.getBalance({ address: INST[e].drop }), pub.getBalance({ address: INST[e].pool }),
        ]);
        return { links, pools, escrow, poolEscrow };
      };
      const [v52, v51, v5, v4p] = await Promise.all([one('prod'), one('prodV51'), one('prodV5'), one('prodV4')]);
      return { v52, v51, v5, v4: v4p };
    },
  });
}

const qor3 = (v: string | null | undefined) => (v ? `${Number(v).toFixed(3)} QOR` : '…');
function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}
/** The wallets that keep the free lane running, and the warm-up job, as the API reads them now. */
function OpsStatus({ h }: { h: Health | undefined }) {
  const w = h?.warmUp;
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700" data-testid="ops-status">
      <SourceBadge kind="LIVE" title="Read from /api/health when you opened this page (refreshes every 30 s)" />
      <span>Relayer <b className="font-mono" data-testid="ops-relayer">{qor3(h?.relayer?.balance)}</b></span>
      <span>Gas sponsor <b className="font-mono" data-testid="ops-sponsor">{qor3(h?.sponsor?.balance)}</b></span>
      <span>Refill wallet <b className="font-mono" data-testid="ops-refill">{qor3(h?.relayer?.refill?.funderBalance)}</b></span>
      <span data-testid="ops-warmup">Last warm-up {!h ? '…' : w?.lastRunAt ? <>{w.url ? <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={w.url} target="_blank" rel="noopener noreferrer">{new Date(w.lastRunAt).toISOString().slice(11, 16)} UTC</a> : `${new Date(w.lastRunAt).toISOString().slice(11, 16)} UTC`}, {ago(w.lastRunAt)}, {w.conclusion ?? 'unknown'}</> : `not readable now${w?.error ? ` (${w.error})` : ''}`}</span>
    </p>
  );
}

function AuditMatrix() {
  return (
    <div className="overflow-x-auto rounded-xl bg-stoneBg p-2" data-testid="qcai-matrix">
      <table className="w-full border-collapse text-left text-xs">
        <thead><tr className="border-b border-zinc-200 text-zinc-500">
          <th className="py-1.5 pr-2 font-medium">Finding class</th>
          {QCAI_RUNS.map((r) => <th key={r.id} className="px-1 py-1.5 text-center font-medium" title={`${r.id}: ${r.code}, score ${r.score}`}>{r.id}<span className="block whitespace-nowrap font-mono text-[10px] font-normal">{r.code}</span><span className="block font-mono text-[10px] font-normal">{r.score}</span></th>)}
          <th className="py-1.5 pl-2 pr-2 font-medium">Status on v5.2</th><th className="py-1.5 pr-2 font-medium">Code</th><th className="py-1.5 font-medium">Test</th>
        </tr></thead>
        <tbody>{AUDIT_MATRIX.map((c) => (
          <tr key={c.cls} className="border-b border-zinc-200/70 align-top last:border-0">
            <td className="py-1.5 pr-2 text-zinc-900">{c.cls}</td>
            {QCAI_RUNS.map((r) => <td key={r.id} className="px-1 py-1.5 text-center">{c.runs.includes(r.id) ? '●' : <span className="text-zinc-300">·</span>}</td>)}
            <td className="py-1.5 pl-2 pr-2">{c.status}</td>
            <td className="whitespace-nowrap py-1.5 pr-2 font-mono"><a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={`${blob(`contracts-v4/src/${c.code.file}`)}#L${c.code.line}`} target="_blank" rel="noopener noreferrer">{c.code.file}:{c.code.line}</a></td>
            <td className="break-all py-1.5 font-mono text-[11px] text-zinc-500">{c.test}</td>
          </tr>))}
        </tbody>
      </table>
      <p className="px-1 pt-1.5 text-[11px] text-zinc-500">● raised in that run. 0 open, 0 real vulnerabilities. Full table with every test: docs/AUDIT.md section 0.</p>
    </div>
  );
}

function Item({ n, title, children, action }: { n: number; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-zinc-900 font-mono text-xs text-white">{n}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="text-sm font-semibold leading-snug text-zinc-900">{title}</h2>{action}</div>
        <div className="mt-1.5 space-y-2 text-sm leading-relaxed text-zinc-700">{children}</div>
      </div>
    </div>
  );
}

export default function JudgesPage() {
  const { data: f } = useFacts();
  const { data: h } = useHealth();
  const { hash } = useLocation();
  // /judges#costs (linked from Send) lands on that section
  useEffect(() => { if (hash) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })); }, [hash]);
  const q = v4.qcai as { stage1: string; stage2: string; stage3?: string; report: string | null; auditId?: string | null; score?: string | null; findings?: string | null; publicReport?: string | null; stage2AuditId?: string; stage2Score?: string; stage2PublicReport?: string; stage3AuditId?: string | null; stage3Score?: string | null; stage3Findings?: string | null; stage3PublicReport?: string | null; stage4?: string; stage4AuditId?: string | null; stage4Score?: string | null; stage4Findings?: string | null; stage4PublicReport?: string | null; stage4Triage?: string | null; stage5?: string; stage5AuditId?: string | null; stage5Score?: string | null; stage5Findings?: string | null; stage5PublicReport?: string | null; stage5Triage?: string | null; stage6?: string; stage6Score?: string | null; stage6Findings?: string | null; stage6Triage?: string | null; stage6Report?: string | null };
  const t = v4.tests;
  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-10 sm:px-6 sm:pb-16 lg:px-8" data-testid="judges">
      <PageTitle eyebrow="60-Second Verification" title="Judges & Auditors Checklist">
        Every number says where it came from. <SourceBadge kind="LIVE" /> was read from the chain or the API when you opened this page. <SourceBadge kind="RECORDED" /> comes from files in the repository. {TESTNET_BADGE}.
      </PageTitle>

      <OpsStatus h={h} />
      <V52Live />
      <div className="space-y-3">
        <Item n={1} title="Start here: the Q-Day Drill" action={<SourceBadge kind="LIVE" />}>
          <p>Five real Pockets on Diana have their classical (secp256k1) keys published on the page, as if a quantum computer had already broken them. Each Pocket holds a little QOR. Try to take it, from your own tab: the chain refuses, because only the post-quantum key can move funds. The page lists every attempt the chain refused (EVM reverts and hybrid relays that failed), and a live breach check.</p>
          <p className="text-xs text-zinc-500">The drill also found a bug in our own key derivation (the PQ key could be derived from the classical key) and the fix is part of this build. Details on the page.</p>
          <Link className="inline-block rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white" to="/qday" data-testid="judges-qday">Open the Q-Day Drill</Link>
        </Item>

        <RequirementsList requirements={REQUIREMENTS} health={h} />

        <Item n={2} title="The contracts are on Diana: current v5.2 and the previous v5.1, v5 and v4, each with production and a 60 s lab" action={<SourceBadge kind="RECORDED" title="Addresses and deploy transactions from contracts-v4/deployments/diana.json" />}>
          <p className="text-xs text-zinc-500">v5.2 (current, 26 Nov 2026) makes the guarantees behind the Stage 4 review items explicit in the code: finishing a recovery needs an ML-DSA-87 authorization signed by the owner, a guardian or the approved new owner (on the unanimous path the old owner is not accepted), the Pocket has its own reentrancy lock, payouts assert the lock, and drip bounds and zero addresses are checked explicitly (<a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/V5_2.md')} target="_blank" rel="noopener noreferrer">docs/V5_2.md</a>). New Pockets, drops and pools use v5.2; links and Pockets made on v5.1, v5 and v4 stay there and keep working. v5.1 (26 Nov 2026) fixed the open review items: the bind signs the address paid the delivery fee (a copied bind cannot take it), ERC-1271 and PqGuard approvals carry their own tag and are bound to the account and chain (never usable as a Pocket intent), the router holds no value, plus the Stage 4 cleanups. v5 changed only the signature library: exact ML-DSA-87 key and signature sizes are required before the precompile is called, and the key-status reply must have the exact canonical layout (<a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/V5.md')} target="_blank" rel="noopener noreferrer">docs/V5.md</a>). New Pockets, drops and pools use v5. Pockets, links and recorded evidence made on v4 stay on v4 and keep working.</p>
          <div className="space-y-2.5 rounded-xl bg-stoneBg p-3" data-testid="v4-addresses">
            {CONTRACTS.map(([k, label]) => (
              <div key={k} className="rounded-lg border border-zinc-200/80 bg-white/85 p-3">
                <div className="text-xs font-semibold text-zinc-900">{label}</div>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ENVS.map(([e, envLabel]) => (
                    <div key={e} className="min-w-0 rounded-md bg-stoneBg/75 px-2.5 py-1.5 font-mono text-xs">
                      <dt className="font-sans text-xs font-medium text-zinc-500">{envLabel}</dt>
                      <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <a
                          className="break-all text-zinc-900 underline decoration-zinc-300 underline-offset-2 hover:text-black"
                          href={addrUrl(v4.instances[e][k].address)}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`addr-${e}-${k}`}
                        >
                          {v4.instances[e][k].address}
                        </a>
                        <a
                          className="shrink-0 text-zinc-500 underline decoration-zinc-300 underline-offset-2 hover:text-black"
                          href={txUrl(v4.instances[e][k].deployTx)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          deploy tx
                        </a>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          {!f ? <Skeleton className="h-12 w-full" /> : (
            <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-xl bg-stoneBg p-3 font-mono text-xs sm:grid-cols-2" data-testid="v4-facts">
              <dt className="text-zinc-500">drops created, production v5.2 / v5.1 / v5 / v4 <SourceBadge kind="LIVE" /></dt><dd className="min-w-0 [overflow-wrap:anywhere]" data-testid="fact-links">{f.v52.links.toString()} / {f.v51.links.toString()} / {f.v5.links.toString()} / {f.v4.links.toString()}</dd>
              <dt className="text-zinc-500">pools created, production v5.2 / v5.1 / v5 / v4</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{f.v52.pools.toString()} / {f.v51.pools.toString()} / {f.v5.pools.toString()} / {f.v4.pools.toString()}</dd>
              <dt className="text-zinc-500">escrow held v5.2 (drops / pools)</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{fmtQor(f.v52.escrow)} / {fmtQor(f.v52.poolEscrow)} QOR</dd>
              <dt className="text-zinc-500">escrow held v5.1 (drops / pools)</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{fmtQor(f.v51.escrow)} / {fmtQor(f.v51.poolEscrow)} QOR</dd>
              <dt className="text-zinc-500">escrow held v5 (drops / pools)</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{fmtQor(f.v5.escrow)} / {fmtQor(f.v5.poolEscrow)} QOR</dd>
              <dt className="text-zinc-500">escrow held v4 (drops / pools)</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{fmtQor(f.v4.escrow)} / {fmtQor(f.v4.poolEscrow)} QOR</dd>
              <dt className="text-zinc-500">timelock / recovery / freeze / unanimous</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{Number(v4.instances.prod.readBack.TIMELOCK) / 3600} h / {Number(v4.instances.prod.readBack.RECOVERY_DELAY) / 3600} h / {Number(v4.instances.prod.readBack.FREEZE_PERIOD) / 3600} h / {Number(v4.instances.prod.readBack.UNANIMOUS_RECOVERY_DELAY) / 3600} h</dd>
            </dl>
          )}
          <p className="text-xs text-zinc-500">No owner, no admin, no upgradeability. The relayer only ever calls the routers (v5 and v4; hybrid cross-VM calls; the fallback EVM window is scoped to the same targets), so it cannot reach a Pocket or the drop contract directly.</p>
        </Item>

        <Item n={3} title="The attacks, including a stolen key, are refused on-chain" action={<SourceBadge kind="RECORDED" />}>
          <p>{v4.liveRows.filter((r) => r.status === 'reverted' || r.status === 'refused').length} attack rows, each a mined revert (or a chain refusal at broadcast) with an explorer link, including the stolen-key freeze and unanimous-recovery scenario. The Lab re-checks them against the chain live.</p>
          <p className="mt-2" data-testid="judges-intercept">Intercepted link, on v5 (the builder's own test accounts): someone who sees a Confirmed link first can bind their own key, but cannot take the money. The public API refused to relay their claim, and the claims they sent themselves were mined and reverted. The sender saw 4 words that were not the friend&apos;s, cancelled, and got {intercept.summary.senderRecoveredQor} QOR back. Confirmed is the default; above 0.5 QOR a first-to-open link needs an explicit OK.</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm" data-testid="judges-intercept-txs">
            {intercept.rows.filter((r) => r.hash && (r.step.startsWith('2 ') || r.step.startsWith('4 ') || r.step.startsWith('5 ') || r.step.startsWith('6 '))).map((r) => (
              <li key={r.hash} className="[overflow-wrap:anywhere]">{r.step.slice(2)}{'decodedError' in r && r.decodedError ? ` (${r.decodedError})` : ''}: <Link className="font-mono text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${r.hash}`}>{(r.hash as string).slice(0, 12)}…</Link></li>
            ))}
          </ul>
          <p className="mt-3" data-testid="judges-sms-drill">Intercepted text message, on v5.2 production (builder-run, {new Date(smsDrill.startedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}): the sender texted a Confirmed link with the app&apos;s <code>sms:</code> link; someone who read it first bound it and tried to claim. The chain refused, the 4 words did not match the friend&apos;s, the sender cancelled and texted a new link, which the friend claimed after the sender&apos;s post-quantum confirm.</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm" data-testid="judges-sms-drill-txs">
            {smsDrill.rows.filter((r) => 'hash' in r && r.hash && /^(X1|X2|C1|X3|C2|F3) /.test(r.step)).map((r) => (
              <li key={(r as { hash: string }).hash} className="[overflow-wrap:anywhere]">{r.step.slice(3)}: <Link className="font-mono text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${(r as { hash: string }).hash}`}>{(r as { hash: string }).hash.slice(0, 12)}…</Link></li>
            ))}
          </ul>
          <p className="mt-3" data-testid="judges-real-phone">Real test: real phone, real SMS ({new Date(realPhone.rows[0].atUtc).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, v5.2 production, Android, Chrome). Pool slot, Pass it on, Confirmed link {realPhone.link.app} sent as a real text message, opened from it, 4 words <span className="font-mono text-xs">{realPhone.link.words.join(' ')}</span> checked, confirmed, claimed. Screenshots in the README.</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm" data-testid="judges-real-phone-txs">
            {realPhone.rows.map((r) => (
              <li key={r.hash} className="[overflow-wrap:anywhere]">{r.step}: <Link className="font-mono text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${r.hash}`}>{r.hash.slice(0, 12)}…</Link></li>
            ))}
          </ul>
          <p className="mt-3" data-testid="judges-outside-confirmed">Real test: outside Confirmed claims ({new Date(outsideConfirmed.links[0].rows[1].atUtc).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, v5.2 production). {outsideConfirmed.links.filter((l) => l.sender === 'team').length} builder-sent Confirmed links were claimed by people outside the project&apos;s own accounts (s20 and s21 on their own phones into a Pocket; s22 in the official QoreX in-app browser on a phone, per the user&apos;s report — the chain cannot prove the device — into a given QoreX wallet, after a warning that the connected QoreX account differed from payTo). Then the first outside-to-outside transfer (s24): one of them sent a Confirmed link from their own Pocket to another outside person and confirmed it with their own ML-DSA-87 key; the builder only relayed.</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm" data-testid="judges-outside-confirmed-txs">
            {outsideConfirmed.links.map((l) => (
              <li key={l.app} className="[overflow-wrap:anywhere]">{l.app}{l.sender === 'outside' ? ', outside sender' : ''} (<span className="font-mono text-xs">{l.words.join(' ')}</span>, {l.amountQor} QOR): {l.rows.filter((r) => /^(sender compares|friend claims)/.test(r.step)).map((r, i) => (
                <span key={r.hash}>{i ? ', ' : ''}{r.step.startsWith('sender') ? 'confirm' : 'claim'} <Link className="font-mono text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${r.hash}`}>{r.hash.slice(0, 12)}…</Link></span>
              ))}</li>
            ))}
          </ul>
          <p className="mt-3 [overflow-wrap:anywhere]" data-testid="judges-accounts">Who has used it (v5.2 production, distinct accounts, read {new Date(numbers.v52Accounts.readAtUtc).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })} {numbers.v52Accounts.readAtUtc.slice(11, 16)} UTC): <b>{numbers.v52Accounts.all}</b> accounts, <b>{numbers.v52Accounts.outside.all}</b> of them outside the project&apos;s own accounts; {numbers.v52Accounts.poolClaimers} pool claimers ({numbers.v52Accounts.outside.poolClaimers} outside), {numbers.v52Accounts.dropRecipients} link recipients ({numbers.v52Accounts.outside.dropRecipients} outside), {numbers.v52Accounts.dropSenders} drop senders ({numbers.v52Accounts.outside.dropSenders} outside), {numbers.v52Accounts.pocketOwners} Pocket owners ({numbers.v52Accounts.outside.pocketOwners} outside), {numbers.v52Accounts.poolHosts} pool hosts. Addresses, not people. Live on <Link className="underline" to="/radar">/radar</Link>. <SourceBadge kind="RECORDED" /></p>
          <Link className="mt-2 inline-block rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white" to="/lab">Open the lab</Link>
        </Item>

        <Item n={4} title="Every sensitive action is a post-quantum intent, checked on-chain" >
          <p className="[overflow-wrap:anywhere]">An owner or guardian signs an ML-DSA-87 intent over <code className="break-words [overflow-wrap:anywhere]">&quot;qorechain-msg-v1|qorechain-diana|0x&quot; + lowercase hex(digest)</code>. The vault verifies it with <code>pqcVerify</code> (0x0A01) against the key from <code>pqcKeyStatus</code> (0x0A02), failing closed unless the key is registered, ML-DSA-87 and possession-proven. The relayer only pays gas; <code>PocketRouter</code> forwards only to factory Pockets, <code>PocketDrop</code> and <code>DropPool</code>.</p>
          <p className="text-xs text-zinc-500 [overflow-wrap:anywhere]">The digests this app signs are tested against the contract view functions by eth_call (frontend/test/digests4.live.test.ts).</p>
          <p data-testid="judges-check">Do not take our word for a signature: <Link className="underline decoration-zinc-300 underline-offset-2 hover:text-black" to="/check">Proof &gt; Check a transaction</Link> fetches any recorded transaction from the chain and re-verifies its ML-DSA-87 signatures in your browser with <code>@qorechain/qoresign</code>, including a refused Q-Day attack.</p>
        </Item>

        <Item n={5} title="The relayer holds no user secret, and every relay carries a post-quantum signature" action={<SourceBadge kind="LIVE" />}>
          {!h ? <Skeleton className="h-10 w-full" /> : (
            <ul className="list-disc space-y-1 pl-5" data-testid="judges-relayer">
              <li className="[overflow-wrap:anywhere]">Relayer <Mono>{h.relayer?.address}</Mono> holds {h.relayer?.balance ?? '–'} QOR.</li>
              {h.relay?.mode === 'hybrid'
                ? <li data-testid="judges-relay-mode" className="[overflow-wrap:anywhere]">Relays: <strong>hybrid</strong>. Each one is a <code>MsgCrossVMCall</code> signed with secp256k1 + ML-DSA-87; the chain checks both before the EVM runs. ECDSA-only path: <strong>{h.relay.classicalPathOpen ? 'open' : 'closed'}</strong>{h.relay.classicalPathOpen ? ` (EVM window, ${h.window.remainingBlocks ?? '–'} blocks left)` : ''}. <Link className="underline decoration-zinc-300 underline-offset-2 hover:text-black" to="/check/04AA17839F57179DA8EC58454F1CD1CEBDDA4D883C86376B4CD92720AF56D445">Re-verify one relay in your browser</Link>.</li>
                : <li data-testid="judges-relay-mode" className="[overflow-wrap:anywhere]">Relays: EVM window <strong>{h.window.live ? 'live' : 'closed'}</strong>, {h.window.remainingTxs ?? '–'} txs left, allowed targets: <Mono>{Array.isArray((h.window as { allowedTargets?: string[] }).allowedTargets) ? (h.window as { allowedTargets: string[] }).allowedTargets.join(', ') : '–'}</Mono></li>}
              <li>It cannot sign for anyone: <code>POST /api/route</code> simulates each signed intent with eth_call through the router and answers 422 with the decoded error, sending nothing, if it would revert.</li>
              {h.warning && <li className="text-amber-800">{h.warning.message}</li>}
              {(h.warnings ?? []).map((w) => <li key={w.kind} className="text-amber-800">{w.message}</li>)}
            </ul>
          )}
        </Item>

        <Item n={6} title="Relay it yourself: a live scoped EVM window opened by the user" action={<SourceBadge kind="RECORDED" />}>
          <p data-testid="judges-self-relay">This proves a live scoped EVM window per user, on the deployed v5 contracts (the same run on v5.2: frontend/evidence/v4/e2e/self-relay-v52.json). <code>PocketRouter.relay</code> has no caller check, so the user&apos;s own account can submit the call it signed. A fresh test account (it started with 0 QOR; the link&apos;s drip paid its fees) registered its ML-DSA-87 key, opened its own hybrid-signed window scoped to the one v5 router ({selfRelay.recipientWindow.blocks} blocks, {selfRelay.recipientWindow.maxTxs} txs, expiry height {selfRelay.recipientWindow.expiryHeight}), then sent its own claim and its own first spend, and closed the window. Our relayer and API are in none of these transactions. The app offers the same path when the relayer is down or slow, and as an Advanced setting on /pocket.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm" data-testid="judges-self-relay-txs">
            {selfRelay.rows.filter((r) => r.hash && (r.step.startsWith('recipient') || r.step.startsWith('U'))).map((r) => (
              <li key={r.hash} className="[overflow-wrap:anywhere]">{r.step}: <a className="font-mono text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" href={txUrl(r.hash as string)} target="_blank" rel="noreferrer">{(r.hash as string).slice(0, 14)}…</a></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-zinc-500 [overflow-wrap:anywhere]">Test accounts, Diana testnet. Re-checked by <code>reverify.mjs</code> section 11 (window scope and caps, submitter = that account, window closed now). Script: <code className="break-words [overflow-wrap:anywhere]">contracts-v4/script/self-relay-v5.mjs</code>.</p>
        </Item>

        <Item n={7} title="Measured delta: claim by link vs. a direct transfer to a fresh account" action={<SourceBadge kind="RECORDED" />}>
          <p data-testid="judges-delta">{delta.n} fresh test accounts (0 QOR, no key) each opened a {delta.amountQor} QOR Pocket Drop link: <b>{delta.pathA.filter((r) => r.spent).length} of {delta.n}</b> registered their ML-DSA-87 key, claimed and made a first post-quantum signed spend (median {delta.summary.medianSecondsToFirstSpend} s from opening the link). {delta.n} other fresh test accounts got the same {delta.amountQor} QOR by a direct transfer: <b>{delta.pathB.filter((r) => r.spent).length} of {delta.n}</b> could spend it. The chain refused both an EVM transfer (no registered post-quantum key, so no EVM window) and a classical Cosmos send.</p>
          <div className="mt-2">
            <table className="block w-full border-collapse text-left text-xs sm:table" data-testid="judges-delta-table">
              <thead className="hidden sm:table-header-group"><tr className="border-b border-zinc-200 text-zinc-500"><th className="py-1.5 pr-3 font-medium">Path A test account</th><th className="py-1.5 pr-3 font-medium">Claim</th><th className="py-1.5 pr-3 font-medium">First spend</th><th className="py-1.5 pr-3 font-medium">Path B test account</th><th className="py-1.5 font-medium">Direct transfer</th></tr></thead>
              <tbody className="block divide-y divide-zinc-200 sm:table-row-group sm:divide-y-0">{delta.pathA.map((a, i) => { const b = delta.pathB[i]; return (
                <tr key={a.id} className="block py-2.5 sm:table-row sm:border-b sm:border-zinc-100 sm:py-0 sm:last:border-0">
                  <td className="flex items-baseline justify-between gap-2 py-0.5 font-mono sm:table-cell sm:py-1.5 sm:pr-3"><span className="font-sans text-zinc-500 sm:hidden">Path A account</span><span>{a.account.slice(0, 10)}…</span></td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 sm:table-cell sm:py-1.5 sm:pr-3"><span className="text-zinc-500 sm:hidden">Claim</span><Link className="font-mono underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${a.txs.claim}`}>{a.txs.claim.slice(0, 8)}…</Link></td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 sm:table-cell sm:py-1.5 sm:pr-3"><span className="text-zinc-500 sm:hidden">First spend</span><span><Link className="font-mono underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${a.txs.firstSpend}`}>{a.txs.firstSpend.slice(0, 8)}…</Link> ({a.secondsToFirstSpend} s)</span></td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 font-mono sm:table-cell sm:py-1.5 sm:pr-3"><span className="font-sans text-zinc-500 sm:hidden">Path B account</span><span>{b ? `${b.account.slice(0, 10)}…` : ''}</span></td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 sm:table-cell sm:py-1.5"><span className="text-zinc-500 sm:hidden">Direct transfer</span><span>{b && <><Link className="font-mono underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${b.txs.directSend}`}>{b.txs.directSend.slice(0, 8)}…</Link> <span className="text-zinc-500">spend refused</span></>}</span></td>
                </tr>); })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-zinc-500 [overflow-wrap:anywhere]">The builder's own test accounts on Diana testnet; counts are accounts, not people. Every hash and the refusal texts are in <code>docs/DELTA_RUN.md</code>. Re-check: <code>node scripts/delta-verify.mjs</code>. Re-run: <code>node scripts/delta-run.mjs --n 5</code>.</p>
        </Item>

        <section id="costs" className="scroll-mt-20 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5" data-testid="cost-table">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="text-sm font-semibold leading-snug text-zinc-900">What each action costs, and who pays</h2>
            <SourceBadge kind="RECORDED" title="frontend/src/data/relayCosts.json, built from frontend/evidence/v4/e2e/hybrid-relay*.json by scripts/relay-costs.mjs" />
          </div>
          <p className="mt-1.5 text-xs text-zinc-500">{COSTS_NOTE} Users never hold QOR for gas: the relayer pays every network fee. The delivery fee in a drop pays it back for the relays that link needs (bind and claim, plus confirm in Confirmed mode): {fmtQor(deliveryFeeWei('Open'))} QOR Open, {fmtQor(deliveryFeeWei('Confirmed'))} QOR Confirmed (recorded {(deliveryCostUqor('Open') / 1e6).toFixed(3)} / {(deliveryCostUqor('Confirmed') / 1e6).toFixed(3)} QOR, plus 15 %). Everything else is paid from the project&apos;s relayer float on testnet. Each hash opens the checker, which re-reads the transaction from the chain.</p>
          <p className="mt-1.5 text-xs text-zinc-700" data-testid="cost-float"><SourceBadge kind="LIVE" /> Relayer float now: {h?.relayer?.balance ? <b data-testid="cost-float-qor">{Number(h.relayer.balance).toFixed(3)} QOR</b> : '…'}</p>
          <div className="mt-3">
            <table className="block w-full border-collapse text-left text-xs md:table">
              <thead className="hidden md:table-header-group"><tr className="border-b border-zinc-200 text-zinc-500"><th className="py-2 pr-3 font-medium">Action</th><th className="py-2 pr-3 font-medium">Asked by</th><th className="py-2 pr-3 font-medium">Paid from</th><th className="py-2 pr-3 text-right font-medium">Network fee (QOR)</th><th className="py-2 font-medium">Recorded tx</th></tr></thead>
              <tbody className="block divide-y divide-zinc-200 md:table-row-group md:divide-y-0">{RELAY_COSTS.map((r) => (
                <tr key={r.id} className="block py-3 md:table-row md:border-b md:border-zinc-100 md:py-0 md:align-top md:last:border-0" data-testid={`cost-${r.id}`}>
                  <td className="block pb-1 font-medium text-zinc-900 md:table-cell md:py-2 md:pr-3 md:font-normal">{r.label}</td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 text-zinc-700 md:table-cell md:py-2 md:pr-3"><span className="text-zinc-500 md:hidden">Asked by</span><span>{r.who}</span></td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 text-zinc-700 md:table-cell md:py-2 md:pr-3"><span className="text-zinc-500 md:hidden">Paid from</span><span>{r.payer}</span></td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 font-mono text-zinc-900 md:table-cell md:whitespace-nowrap md:py-2 md:pr-3 md:text-right"><span className="font-sans text-zinc-500 md:hidden">Network fee</span><span>{r.minUqor === r.maxUqor ? (r.maxUqor / 1e6).toFixed(3) : `${(r.minUqor / 1e6).toFixed(3)} to ${(r.maxUqor / 1e6).toFixed(3)}`}<span className="ml-1.5 text-[11px] text-zinc-500 md:ml-0 md:block">{r.n} tx{r.n === 1 ? '' : 's'}</span></span></td>
                  <td className="flex items-baseline justify-between gap-2 py-0.5 md:table-cell md:py-2"><span className="text-zinc-500 md:hidden">Recorded tx</span><span><Link className="font-mono underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${r.example}`}>{r.example.slice(0, 8)}…</Link>{r.exampleCode !== 0 && <span className="text-zinc-500"> (refused, code {r.exampleCode})</span>}</span></td>
                </tr>))}
              </tbody>
            </table>
          </div>
        </section>

        <Item n={8} title="Tests and coverage" action={<SourceBadge kind="RECORDED" title="Verified by the orchestrator; see contracts-v4/COVERAGE.md" />}>
          <ul className="grid gap-2 sm:grid-cols-3">
            {[[String(t.total), 'Foundry tests pass', `${t.unit} unit, ${t.fuzz} fuzz, ${t.invariantFns} invariant functions`], ['100%', 'line, statement, branch, function', 'coverage on every file in src/'], ['CI profile', 'fuzz 10,000 runs', 'invariants 256 runs x depth 50']].map(([big, a, b]) => (
              <li key={a} className="rounded-xl bg-stoneBg p-3"><div className="font-money text-3xl leading-none" data-testid={`test-${a.split(' ')[0]}`}>{big}</div><div className="mt-1 text-xs">{a}</div><div className="text-xs text-zinc-500">{b}</div></li>
            ))}
          </ul>
          <p className="text-sm" data-testid="test-others">Also {tests.frontend.passed} frontend and {tests.backend.passed} backend unit tests pass ({tests.frontend.failed + tests.backend.failed} failed, {tests.backend.skipped} skipped live-chain tests), recorded by <code>frontend/scripts/count-tests.mjs</code> on {tests.recordedAt.slice(0, 10)}.</p>
          <p className="text-xs text-zinc-500">{t.verifiedBy}. Foundry cannot fork the native precompiles, so the live suite (<code>contracts-v4/test/live/*.mjs</code>) is the end-to-end proof. <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('contracts-v4/COVERAGE.md')} target="_blank" rel="noopener noreferrer">COVERAGE.md</a></p>
        </Item>

        <Item n={9} title="QCAI audit (six stages)" action={<SourceBadge kind="RECORDED" title="Read from docs/AUDIT.md when this build was made" />}>
          {q.stage1 === 'complete' ? (
            <div data-testid="qcai" className="space-y-1">
              <p><b>Stage 1 (v4):</b> score {q.score}, {q.findings}. <b>Stage 2 (v4):</b> {q.stage2 === 'complete' ? <>score {q.stage2Score}.</> : 'not run yet.'} <b>Stage 3 (v5):</b> {q.stage3 === 'complete' ? <>score {q.stage3Score}{q.stage3Findings ? `, ${q.stage3Findings}` : ''}.</> : 'not run yet.'} <b>Stage 4 (v5.1):</b> {q.stage4 === 'complete' ? <>score {q.stage4Score}{q.stage4Findings ? `, ${q.stage4Findings}` : ''}; every finding triaged with tests (no real vulnerability found).</> : 'not run yet.'} <b>Stage 5 (v5.2, the deployed code):</b> {q.stage5 === 'complete' ? <>score {q.stage5Score}{q.stage5Findings ? `, ${q.stage5Findings}` : ''}; every finding triaged with tests (no real vulnerability found). The last three runs (v5, v5.1, v5.2) scored 85, 82 and 78 while the code got stricter; the same titles return after the checks they ask for exist, so each has a verdict and a test.</> : 'not run yet.'} The flattened source is in docs/audit/stage5 (SHA-256 ec71d762…1b7d).</p>
              <p data-testid="qcai-stage6"><b>Stage 6 (PocketRequest, Ask by link, the deployed add-on):</b> {q.stage6 === 'complete' ? <>score {q.stage6Score}{q.stage6Findings ? `, ${q.stage6Findings}` : ''}; 0 valid (4 false positives, 1 by design, 1 informational), each pinned by a regression test; no code change, no redeploy. <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob(q.stage6Triage ?? 'docs/audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md')} target="_blank" rel="noopener noreferrer">Triage</a>, <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob(q.stage6Report ?? 'docs/audit/stage6/QCAI-stage6-PocketRequest.pdf')} target="_blank" rel="noopener noreferrer">PDF</a> (no public report id was shown for this run).</> : 'not run yet.'} All are automated QCAI audits; there was no human audit.</p>
              <AuditMatrix />
              {q.auditId && <p className="break-all font-mono text-xs">Stage 1 ID {q.auditId}{q.stage2AuditId ? ` · Stage 2 ID ${q.stage2AuditId}` : ''}{q.stage3AuditId ? ` · Stage 3 ID ${q.stage3AuditId}` : ''}{q.stage4AuditId ? ` · Stage 4 ID ${q.stage4AuditId}` : ''}{q.stage5AuditId ? ` · Stage 5 ID ${q.stage5AuditId}` : ''}</p>}
              <p className="flex flex-wrap gap-3 text-xs"><a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/AUDIT.md')} target="_blank" rel="noopener noreferrer">docs/AUDIT.md (triage and resolutions)</a>{q.publicReport && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={q.publicReport} target="_blank" rel="noopener noreferrer">Stage 1 public report</a>}{q.stage2PublicReport && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={q.stage2PublicReport} target="_blank" rel="noopener noreferrer">Stage 2 public report</a>}<a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/audit/stage1/QCAI-stage1-2026-11-19.pdf')} target="_blank" rel="noopener noreferrer">Stage 1 PDF</a>{q.stage3PublicReport && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={q.stage3PublicReport} target="_blank" rel="noopener noreferrer">Stage 3 public report</a>}{q.stage3 === 'complete' && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/audit/stage3/QCAI-stage3-v5.pdf')} target="_blank" rel="noopener noreferrer">Stage 3 PDF (v5)</a>}{q.stage4PublicReport && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={q.stage4PublicReport} target="_blank" rel="noopener noreferrer" data-testid="qcai-stage4-report">Stage 4 public report (v5.1)</a>}{q.stage4 === 'complete' && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/audit/stage4/QCAI-stage4-v5.1.pdf')} target="_blank" rel="noopener noreferrer">Stage 4 PDF (v5.1)</a>}<a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/audit/stage5/PocketDrop-v5.2-flattened.sol')} target="_blank" rel="noopener noreferrer" data-testid="qcai-stage5-source">Stage 5 source (v5.2, flattened)</a>{q.stage5PublicReport && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={q.stage5PublicReport} target="_blank" rel="noopener noreferrer" data-testid="qcai-stage5-report">Stage 5 public report (v5.2)</a>}{q.stage5 === 'complete' && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/audit/stage5/QCAI-stage5-v5.2.pdf')} target="_blank" rel="noopener noreferrer">Stage 5 PDF (v5.2)</a>}{q.stage4Triage && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob(q.stage4Triage)} target="_blank" rel="noopener noreferrer" data-testid="qcai-stage4-triage">Stage 4 triage (finding, verdict, test)</a>}{q.stage5Triage && <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob(q.stage5Triage)} target="_blank" rel="noopener noreferrer" data-testid="qcai-stage5-triage">Stage 5 triage (finding, verdict, test)</a>}</p>
            </div>
          ) : <p data-testid="qcai"><b>Stage 1 in progress.</b> <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/AUDIT.md')} target="_blank" rel="noopener noreferrer">docs/AUDIT.md</a> appears when the report is in.</p>}
        </Item>

        <Item n={10} title="Re-verify it yourself in one command" >
          <p className="[overflow-wrap:anywhere]"><code className="break-words rounded bg-stoneBg px-1.5 py-0.5 font-mono text-xs [overflow-wrap:anywhere]">node frontend/scripts/reverify.mjs</code> reads the chain (no key, no dependency beyond Node 20) and checks: every v4 contract has code and its recorded keccak, the router points at the factory, drop and pool, the timelock constants match, and every recorded live transaction is mined with the status we claim.</p>
          <a className="inline-block text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('frontend/scripts/reverify.mjs')} target="_blank" rel="noopener noreferrer">reverify.mjs on GitHub</a>
        </Item>

        <Item n={11} title="Try the whole thing yourself">
          <p>Send creates a real drop from your Pocket (a quantum-safe key made in your browser); open the link in another browser to receive into that browser&apos;s Pocket, no wallet. The Pocket tab has the limit, veto, guardians, freeze, recovery and Q-Day Rescue. /radar shows the effect, counted from chain events.</p>
          <div className="flex flex-wrap gap-2"><Link className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white" to="/send">Send a drop</Link><Link className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-medium" to="/pocket">Open the Pocket</Link><Link className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-medium" to="/radar">Radar</Link></div>
          <SamplePoolCard compact />
        </Item>

        <Item n={12} title="New: Ask by link, a payment request bound to a post-quantum key" action={<SourceBadge kind="RECORDED" />}>
          <p data-testid="judges-ask">A Pocket asks for QOR with a link (<code>/ask/&lt;id&gt;</code>). The request is created by the asker&apos;s ML-DSA-87 intent through a new contract, <code>PocketRequest</code> (<a className="font-mono text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" href={addrUrl(askRun.requestContract)} target="_blank" rel="noreferrer">{askRun.requestContract.slice(0, 10)}…</a>), that plugs into the unchanged v5.2 Pockets. Unlike an ordinary wallet request, the link has no address to swap, the money can only reach the Pocket that asked, and the contract refuses payment if that Pocket has since moved to another key, lost its registered key, or is frozen by its guardians. Paying from a Pocket is its own ML-DSA-87 intent that signs the request id and the amount (&quot;Pay request #id&quot;). The pay page shows the asker&apos;s 4 words, which only help if the payer hears them from the asker on a call or in person.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm" data-testid="judges-ask-txs">
            {askRun.rows.filter((r) => r.hash && /^(A2|P1|C1|C2|E1|R[1-5]) /.test(r.step)).map((r) => (
              <li key={r.hash as string} className="[overflow-wrap:anywhere]">{r.step.replace(/ \(.*$/, '')}: <Link className="font-mono text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/check/${r.hash as string}`}>{(r.hash as string).slice(0, 12)}…</Link> <span className="text-zinc-500">{r.status === 'reverted' ? 'refused on chain' : 'mined'}</span></li>
            ))}
          </ul>
          <p className="mt-2 text-sm">Open the paid request live: <Link className="underline decoration-zinc-300 underline-offset-2 hover:text-black" to={`/ask/${askRun.requests.paid.id}?n=${encodeURIComponent(askRun.requests.paid.note)}`} data-testid="judges-ask-live">/ask/{askRun.requests.paid.id}</Link>.</p>
          <p className="mt-2 text-xs text-zinc-500 [overflow-wrap:anywhere]">The builder's own test accounts on Diana testnet, through the live relayer (hybrid lane). Tests: 53 unit (39 + 14 QCAI Stage 6 regressions), 4 with real ML-DSA-87 signatures, 6 on a fork of Diana through the live v5.2 factory and router. QCAI Stage 6 on this contract: 72 / MEDIUM, 0 valid findings. Re-checked by <code>reverify.mjs</code> section 16. Design and threat table: <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('docs/ASK.md')} target="_blank" rel="noopener noreferrer">docs/ASK.md</a>.</p>
        </Item>

        <Item n={13} title="What it does not do">
          <ul className="space-y-1.5">
            {[
              `No human audit. Automated QCAI audits: Stage 1 (v4) ${q.score ?? ''}, Stage 2 (v4) ${q.stage2Score ?? 'not run'}, Stage 3 (v5) ${q.stage3Score ?? 'not run'}, Stage 4 (v5.1) ${q.stage4Score ?? 'not run'}, Stage 5 (v5.2) ${q.stage5Score ?? 'not run'}, Stage 6 (PocketRequest) ${q.stage6Score ?? 'not run'} (findings and triage in docs/AUDIT.md). Testnet only.`,
              'A thief who holds the owner key can spend up to the daily limit before the guardians freeze the Pocket (the freeze is guardian-signed, so it is only as fast as your guardians).',
              'A Drop Pool slot goes to a distinct proof-of-possession account, not a person: one person can hold many accounts.',
              'The sender can still lose a link: whoever opens it first becomes the recipient (Confirmed mode adds a 4-word check).',
              'The browser key lives in the browser. Back it up and add guardians. QoreX can fund a Pocket, and one real QoreX signature has spent a Pocket through the router (builder-run), but the default flow signs with the browser key.',
              'The drip and relayer fee are paid at first open and cannot be recovered by the sender.',
              'Ask by link: the 4 words identify the key that asked, not the person. They protect a payer only when the asker reads them out on a call or in person.',
            ].map((l) => <li key={l} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden /><span>{l}</span></li>)}
          </ul>
          <Notice tone="warn">Testnet only. QOR on Diana has no monetary value. <a className="underline decoration-zinc-300 underline-offset-2 hover:text-black" href={blob('contracts-v4/KNOWN_ISSUES.md')} target="_blank" rel="noopener noreferrer">KNOWN_ISSUES.md</a></Notice>
          <a className="inline-block text-xs underline decoration-zinc-300 underline-offset-2 hover:text-black" href={SOURCE_URL} target="_blank" rel="noopener noreferrer">Source on GitHub</a>
        </Item>
      </div>
    </div>
  );
}
