// "Ask for QOR" card on the Pocket page: the owner's ML-DSA-87 intent opens a request on PocketRequest and the app
// hands back a link (/ask/<id>) with no address and no secret in it. The payer's app reads the payee from chain.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button, CopyButton, Fingerprint, Mono, Notice, SourceBadge, TxLink } from './ui';
import { BusySteps } from './busySteps';
import { useAccount, useKeyAccount, usePocketView } from '../lib/account';
import { ASK_LIMITS, askAddress, askFor, askUrl, myAsks, rememberAsk } from '../lib/ask';
import { chainTimestamp } from '../lib/v4';
import { explainError, type RouteResult } from '../lib/api';
import { fmtQor, parseQor } from '../lib/chain';
import { fingerprint } from '../lib/protocol';
import { keyHashOfAccount } from '../lib/identity';

const TTLS = [{ s: 3600, l: '1 hour' }, { s: 86400, l: '1 day' }, { s: 7 * 86400, l: '7 days' }, { s: 30 * 86400, l: '30 days' }];

export function AskCard() {
  const a = useAccount();
  const key = useKeyAccount();
  const { data: pv } = usePocketView();
  const qc = useQueryClient();
  const [amt, setAmt] = useState(''); const [note, setNote] = useState(''); const [ttl, setTtl] = useState(7 * 86400);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<{ id: bigint | null; res: RouteResult; url: string | null } | null>(null);
  const ctx = a.actionCtx;
  const owned = !!pv && !!a.acct && pv.owner?.toLowerCase() === a.acct.evm.toLowerCase();
  const supported = !!askAddress(a.env);
  const amount = parseQor(amt);
  const amountOk = amount !== null && amount >= ASK_LIMITS.min && amount <= ASK_LIMITS.max;
  const noteOk = new TextEncoder().encode(note.trim()).length <= 140;
  const canAct = supported && !!ctx && key.ready && (!pv?.deployed || owned) && amountOk && noteOk && !busy;
  const words = a.acct ? fingerprint(keyHashOfAccount(a.acct)) : null;
  const mine = myAsks().filter((x) => x.env === a.env).slice(0, 5);

  async function go() {
    if (!ctx || amount === null) return;
    setBusy(true); setErr(null); setMade(null);
    try {
      const expiry = BigInt((await chainTimestamp()) + ttl);
      const { res, id } = await askFor(ctx, amount, note, expiry);
      if (id !== null) rememberAsk(a.env, id, note.trim());
      setMade({ id, res, url: id !== null ? askUrl(window.location.origin, a.env, id, note) : null });
      await qc.invalidateQueries({ queryKey: ['pocket'] });
    } catch (e) { setErr(explainError(e)); } finally { setBusy(false); }
  }

  return (
    <section data-testid="ask-card" className="rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-2xl text-zinc-900">Ask for QOR</h2><SourceBadge kind="LIVE" />
      </div>
      <p className="text-sm text-zinc-600">
        Make a payment request link. Your post-quantum key (ML-DSA-87) signs the request, the link carries no address to swap,
        and payment can only reach this Pocket while it still has the key that asked.
      </p>
      {!supported ? <div className="mt-3"><Notice tone="info">Ask by link runs on the current contracts. Switch to them to use it.</Notice></div> : (
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr]">
          <label className="text-sm text-zinc-700">Amount (QOR)
            <input data-testid="ask-amount" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0.5"
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm" />
          </label>
          <label className="text-sm text-zinc-700">Valid for
            <select data-testid="ask-ttl" value={ttl} onChange={(e) => setTtl(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm">
              {TTLS.map((t) => <option key={t.s} value={t.s}>{t.l}</option>)}
            </select>
          </label>
          <label className="text-sm text-zinc-700 sm:col-span-2">Note (optional, travels in the link; its hash is on chain)
            <input data-testid="ask-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} placeholder="dinner on Friday"
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm" />
          </label>
          {amt && !amountOk && <p className="text-xs text-red-700 sm:col-span-2">Ask for {fmtQor(ASK_LIMITS.min)} to {fmtQor(ASK_LIMITS.max)} QOR.</p>}
          <div className="sm:col-span-2">
            <Button data-testid="ask-create" busy={busy} disabled={!canAct} onClick={go}>Sign the request and make the link</Button>
            <BusySteps active={busy} testId="ask-create-progress" />
            {!key.ready && <p className="mt-2 text-xs text-zinc-500">Activate your quantum-safe key first (above).</p>}
          </div>
        </div>
      )}
      {err && <div className="mt-3"><Notice tone="error" testId="ask-error">{err}</Notice></div>}
      {made && (
        <div data-testid="ask-made" role="status" className="notice-in step-done mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm text-emerald-900">Request {made.id !== null ? `#${made.id}` : ''} is on chain: <TxLink hash={made.res.txHash} check testId="ask-tx" /></p>
          {made.url ? (
            <div className="mt-2 flex flex-wrap items-center gap-2"><Mono className="break-all text-xs">{made.url}</Mono><CopyButton text={made.url} label="Copy link" testId="ask-copy" /></div>
          ) : <p className="mt-2 text-xs text-zinc-600">The request id was not in the relay result yet; refresh in a moment.</p>}
          {words && (
            <div className="mt-3 text-sm text-zinc-700">
              <p>The payer will see these 4 words for your key. Read them out on a call or in person, so they know the link came from you:</p>
              <div className="mt-2"><Fingerprint words={words} testId="ask-words" /></div>
            </div>
          )}
        </div>
      )}
      {mine.length > 0 && (
        <div className="mt-4 text-xs text-zinc-600">Your recent requests: {mine.map((m) => (
          <a key={m.id} className="mr-2 underline" href={askUrl('', a.env, BigInt(m.id), m.note)} data-testid="ask-mine">#{m.id}</a>
        ))}</div>
      )}
    </section>
  );
}
