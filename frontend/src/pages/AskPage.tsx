// /ask/:id: someone asked you for QOR. Everything shown here is read from PocketRequest on Diana (LIVE): the amount,
// the asking Pocket (from chain, not from the link), the 4 words of the post-quantum key that asked, and whether the
// contract would accept a payment right now. Paying is "Pay request #id", one ML-DSA-87 intent from your own Pocket.
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Fingerprint, Mono, Notice, Page, PageTitle, Pill, Skel, SourceBadge, TxLink } from '../components/ui';
import { BusySteps } from '../components/busySteps';
import { ConnectChoices } from '../components/account';
import { useAccount, useKeyAccount, usePocketView } from '../lib/account';
import { PAY_STATUS_TEXT, cancelRequest, noteHashOf, payRequest, readRequest, ZERO32 } from '../lib/ask';
import { explainError, type RouteResult } from '../lib/api';
import { fmtQor } from '../lib/chain';
import { addrUrl } from '../lib/config';
import type { Env } from '../lib/v4';

const when = (s: number) => new Date(s * 1000).toLocaleString();

export default function AskPage() {
  const { id: raw } = useParams();
  const [q] = useSearchParams();
  const env: Env = q.get('env') === 'lab' ? 'lab' : 'prod';
  const id = raw && /^\d{1,12}$/.test(raw) ? BigInt(raw) : null;
  const note = (q.get('n') ?? '').slice(0, 140);
  const a = useAccount();
  const key = useKeyAccount();
  const { data: pv } = usePocketView();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [tx, setTx] = useState<{ what: string; res: RouteResult } | null>(null);
  const [heard, setHeard] = useState(false);

  const { data: r, isLoading, error } = useQuery({
    queryKey: ['ask', env, raw], enabled: id !== null, refetchInterval: 6000,
    queryFn: () => readRequest(env, id!),
  });

  const ctx = a.actionCtx;
  const sameEnv = a.env === env;
  const owned = !!pv && !!a.acct && pv.owner?.toLowerCase() === a.acct.evm.toLowerCase();
  const isPayee = !!r && !!a.activePocket && r.payee.toLowerCase() === a.activePocket.toLowerCase();
  const noteState = !r ? null : r.noteHash === ZERO32 ? (note ? 'unexpected' : 'none') : note && noteHashOf(note) === r.noteHash ? 'match' : 'mismatch';
  const enough = !!pv && !!r && pv.balance >= r.amount;
  const canPay = !!r && r.payStatus === 'Ok' && !isPayee && sameEnv && !!ctx && key.ready && owned && !!pv?.deployed && enough && heard && !busy;

  async function act(what: string, fn: () => Promise<RouteResult>) {
    setBusy(what); setErr(null);
    try { const res = await fn(); setTx({ what, res }); await qc.invalidateQueries({ queryKey: ['ask'] }); await qc.invalidateQueries({ queryKey: ['pocket'] }); }
    catch (e) { setErr(explainError(e)); } finally { setBusy(null); }
  }

  return (
    <Page narrow testId="ask-page">
      <PageTitle eyebrow={<>Payment request <SourceBadge kind="LIVE" /></>} title={id !== null ? `Request #${id}` : 'Payment request'}>
        Someone asked you for QOR from their Pocket. This page reads the request from the chain; the link only carries its number.
      </PageTitle>
      {id === null && <Notice tone="error" testId="ask-bad">This link has no valid request number.</Notice>}
      {isLoading && (
        // Same shape as the request card, so nothing jumps when the chain answers.
        <section className="rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="ask-loading">
          <div className="flex items-baseline justify-between gap-2"><Skel w="9rem" h="2.25rem" label={`Reading request #${raw} from Diana`} /><Skel w="4rem" h="1.25rem" /></div>
          <div className="mt-5 space-y-2"><Skel w="100%" h="0.9rem" /><Skel w="70%" h="0.9rem" /><Skel w="55%" h="0.9rem" /></div>
          <p className="mt-4 text-sm text-zinc-500">Reading request #{raw} from Diana…</p>
        </section>
      )}
      {error && <Notice tone="error">{explainError(error)}</Notice>}
      {id !== null && !isLoading && !error && !r && <Notice tone="warn" testId="ask-missing">There is no request #{String(id)} on {env === 'lab' ? 'the lab contracts' : 'Pocket Drop'}.</Notice>}
      {r && (
        <div className="space-y-4">
          <section className="rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="ask-request">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-serif text-4xl text-zinc-900" data-testid="ask-amount-view">{fmtQor(r.amount)} QOR</p>
              <Pill tone={r.state === 'Paid' ? 'ok' : r.payStatus === 'Ok' ? 'dark' : 'warn'} testId="ask-state">{r.state === 'Open' && r.payStatus !== 'Ok' ? r.payStatus : r.state}</Pill>
            </div>
            {note && (
              <p className="mt-2 text-sm text-zinc-700">Note: “{note}” {noteState === 'match'
                ? <span className="text-emerald-700" data-testid="ask-note-ok">(matches the hash the asker signed)</span>
                : <span className="text-red-700" data-testid="ask-note-bad">(does NOT match what the asker signed: the link was changed)</span>}</p>
            )}
            {!note && noteState === 'mismatch' && <p className="mt-2 text-xs text-zinc-500">The asker signed a note that is not in this link.</p>}
            <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className="text-zinc-500">Pays into</dt><dd><a className="underline" href={addrUrl(r.payee)} target="_blank" rel="noreferrer"><Mono className="break-all text-xs">{r.payee}</Mono></a> <span className="text-xs text-zinc-500">(from chain)</span></dd>
              <dt className="text-zinc-500">Asked</dt><dd>{when(r.askedAt)}</dd>
              <dt className="text-zinc-500">Expires</dt><dd>{when(r.expiry)}</dd>
              {r.state === 'Paid' && <><dt className="text-zinc-500">Paid by</dt><dd><Mono className="break-all text-xs">{r.payer}</Mono> at {when(r.paidAt)}</dd></>}
            </dl>
            <p className="mt-3 text-sm text-zinc-700" data-testid="ask-status-text">{PAY_STATUS_TEXT[r.payStatus]}</p>
          </section>

          <section className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6" data-testid="ask-words-box">
            <h2 className="font-serif text-xl text-zinc-900">Who is asking?</h2>
            <p className="mt-1 text-sm text-zinc-700">These 4 words come from the post-quantum key (ML-DSA-87) that signed this request:</p>
            <div className="mt-3"><Fingerprint words={r.words} testId="ask-words-view" /></div>
            <p className="mt-3 text-sm font-medium text-amber-900" data-testid="ask-caveat">
              Pay only if the person reads you these same 4 words on a call or in person. A link alone cannot prove who sent it,
              and the words only help if you hear them from the person.
            </p>
            <p className="mt-2 text-xs text-zinc-600">What the chain does guarantee: the money can only go to the Pocket above, only while it keeps the key with these words, and never while its guardians have frozen it.</p>
          </section>

          {r.payStatus === 'Ok' && !isPayee && (
            <section className="rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="ask-pay-box">
              <h2 className="font-serif text-xl text-zinc-900">Pay request #{String(r.id)}</h2>
              {!a.root ? <div className="mt-3"><ConnectChoices /></div> : !sameEnv ? (
                <Notice tone="warn">This request is on {env === 'lab' ? 'the lab contracts' : 'Pocket Drop'}. <button className="underline" onClick={() => a.setEnv(env)}>Switch</button> to pay it.</Notice>
              ) : !pv?.deployed || !owned || !key.ready ? (
                <Notice tone="info">Pay from your own Pocket. <Link className="underline" to="/pocket">Open your Pocket</Link> and add QOR first.</Notice>
              ) : (
                <>
                  <p className="text-sm text-zinc-600">From your Pocket ({fmtQor(pv.balance)} QOR). Your key signs the request number and the amount; the contract sends it to the asking Pocket.</p>
                  {!enough && <p className="mt-2 text-xs text-red-700">Your Pocket has less than {fmtQor(r.amount)} QOR.</p>}
                  <label className="mt-3 flex items-start gap-2 text-sm text-zinc-700">
                    <input type="checkbox" data-testid="ask-heard" checked={heard} onChange={(e) => setHeard(e.target.checked)} className="mt-1" />
                    The person read me these 4 words on a call or in person.
                  </label>
                  <div className="mt-3"><Button data-testid="ask-pay" busy={busy === 'pay'} disabled={!canPay} onClick={() => act('pay', () => payRequest(ctx!, r.id, r.amount))}>Pay request #{String(r.id)} ({fmtQor(r.amount)} QOR)</Button><BusySteps active={busy === 'pay'} testId="ask-pay-progress" /></div>
                </>
              )}
            </section>
          )}
          {isPayee && r.state === 'Open' && (
            <section className="rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6" data-testid="ask-own-box">
              <h2 className="font-serif text-xl text-zinc-900">This is your request</h2>
              <p className="mt-1 text-sm text-zinc-600">Share this page's link. You can cancel it while nobody has paid.</p>
              <div className="mt-3"><Button variant="secondary" data-testid="ask-cancel" busy={busy === 'cancel'} disabled={!ctx || !owned || !key.ready || !!busy || !sameEnv} onClick={() => act('cancel', () => cancelRequest(ctx!, r.id))}>Cancel request #{String(r.id)}</Button><BusySteps active={busy === 'cancel'} testId="ask-cancel-progress" /></div>
            </section>
          )}
          {err && <Notice tone="error" testId="ask-act-error">{err}</Notice>}
          {tx && <p className="notice-in step-done rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-3 font-mono text-xs text-emerald-950" role="status" data-testid="ask-act-done">{tx.what === 'pay' ? `Pay request #${String(r.id)}` : `Cancel request #${String(r.id)}`} mined: <TxLink hash={tx.res.txHash} check testId="ask-act-tx" /> <SourceBadge kind="LIVE" /></p>}
        </div>
      )}
    </Page>
  );
}
