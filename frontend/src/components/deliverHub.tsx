// "Deliver anywhere": one personal link, any channel the sender already uses. Every tile is a URI or API on the sender's
// own device (sms:, mailto:, messenger share URLs, navigator.share, a QR drawn here, the clipboard). Pocket Drop's servers
// never receive the link and it never asks for a phone number; the chosen channel (carrier, mail provider, WhatsApp or
// Telegram servers via wa.me / t.me) does carry the full link. Next to it, "Intercepted? Still safe" shows why the channel does not decide
// safety in Confirmed mode: whoever reads the message can only bind; claiming needs the sender's PQ-signed confirm.
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { useMemo, useRef, useState } from 'react';
import { ChannelIcon, ShieldGlyph } from './channelIcons';
import { Qr } from './qr';
import { channels, deliverMessage, deliverySafety, detectPlatform, openModeWarning, type Channel, type ChannelId } from '../lib/deliver';

const TONE: Record<ChannelId, string> = {
  sms: 'text-sky-700 bg-sky-50 ring-sky-200', whatsapp: 'text-emerald-700 bg-emerald-50 ring-emerald-200', telegram: 'text-cyan-700 bg-cyan-50 ring-cyan-200',
  email: 'text-amber-800 bg-amber-50 ring-amber-200', qr: 'text-zinc-800 bg-zinc-50 ring-zinc-200', share: 'text-violet-700 bg-violet-50 ring-violet-200', copy: 'text-zinc-800 bg-white ring-zinc-200',
};
const TESTID: Partial<Record<ChannelId, string>> = { whatsapp: 'whatsapp', share: 'web-share', copy: 'copy-link' };

async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); } catch {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ } ta.remove();
  }
}

interface Fly { key: number; x: number; y: number }

export function DeliverHub({ url, amountText, id, mode, headline = 'Your link is ready' }: { url: string; amountText: string; id: string; mode: 'Confirmed' | 'Open'; headline?: string }) {
  const [question, setQuestion] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [used, setUsed] = useState<ChannelId | null>(null);
  const [fly, setFly] = useState<Fly | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const src = useRef<HTMLDivElement>(null);
  const platform = useMemo(() => (typeof navigator === 'undefined' ? 'other' : detectPlatform(navigator.userAgent, navigator.maxTouchPoints ?? 0)), []);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const msg = deliverMessage({ amountText, url, mode, checkQuestion: mode === 'Confirmed' ? question : '' });
  const list = channels(msg, platform, canShare);

  // The link "flies" from the link box to the tapped tile. Purely visual; navigation is never delayed (iOS only opens
  // sms:/mailto: inside the tap itself).
  const launch = (el: HTMLElement, c: Channel) => {
    setUsed(c.id);
    const r = root.current?.getBoundingClientRect(); const a = src.current?.getBoundingClientRect(); const b = el.getBoundingClientRect();
    if (r && a && b) setFly({ key: Date.now(), x: b.left + b.width / 2 - (a.left + 24 - r.left) - r.left, y: b.top + b.height / 2 - (a.top + a.height / 2 - r.top) - r.top });
    if (c.id === 'qr') setShowQr((v) => !v);
    if (c.id === 'copy') { void copyText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); }
    if (c.id === 'share') void navigator.share({ title: msg.subject, text: msg.body.replace(` ${url}`, ''), url }).catch(() => undefined);
  };

  return (
    <motion.div ref={root} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative space-y-3 overflow-hidden rounded-2xl border border-zinc-300 bg-stoneBg p-4" data-testid="share-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-zinc-900">{headline}</span>
        <span className="font-mono text-[11px] uppercase tracking-wide text-zinc-500">Deliver anywhere</span>
      </div>
      <div ref={src} className="relative break-all rounded-xl border border-zinc-200 bg-white p-3 pl-10 font-mono text-xs text-zinc-800" data-testid="claim-link" data-url={url}>
        <span className="absolute left-3 top-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[10px] text-white" aria-hidden>↗</span>{url}
      </div>
      {mode === 'Confirmed' && (
        <label className="block text-xs text-zinc-700">
          <span className="font-medium text-zinc-900">Check question (optional)</span>: they answer it when they send you their 4 words, so you know the words come from them.
          <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={140} placeholder="e.g. the street we grew up on" data-testid="deliver-question"
            className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900" />
          <span className="mt-1 block text-[11px] text-zinc-500">Only in the message you send. Never stored, never on chain.</span>
        </label>
      )}
      {mode === 'Open' && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900" data-testid="deliver-open-note"><b>Open link.</b> A text message, WhatsApp, Telegram and email each carry the full link, key included, through your carrier, WhatsApp&apos;s or Telegram&apos;s servers, or your mail provider. Whoever reads it first can claim the QOR. Show the QR in person, or make a Confirmed link instead.</p>}
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-7" role="list" data-testid="deliver-channels" data-platform={platform}>
        {list.map((c) => {
          const inner = (<>
            <motion.span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl text-[22px] ring-1 ${TONE[c.id]}`} whileTap={{ scale: 0.9 }} animate={used === c.id ? { scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.35 }}>
              <ChannelIcon id={c.id} />
            </motion.span>
            <span className="text-[11px] font-medium leading-tight text-zinc-800">{c.id === 'copy' && copied ? 'Copied' : c.id === 'qr' && showQr ? 'Hide QR' : c.label}</span>
          </>);
          const cls = 'flex min-h-[72px] w-full flex-col items-center justify-start gap-1 rounded-xl p-1 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-zinc-900';
          const tid = TESTID[c.id] ?? `deliver-${c.id}`;
          return (
            <li key={c.id}>
              {c.href
                ? <a href={c.href} className={cls} data-testid={tid} data-channel={c.id} title={mode === 'Open' && openModeWarning(c.id) ? `${c.hint}. ${openModeWarning(c.id)}` : c.hint} aria-label={`${c.label}: ${c.hint}${mode === 'Open' && openModeWarning(c.id) ? `. ${openModeWarning(c.id)}` : ''}`}
                    {...(c.id === 'whatsapp' || c.id === 'telegram' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    onClick={(e) => launch(e.currentTarget, c)}>{inner}</a>
                : <button type="button" className={cls} data-testid={tid} data-channel={c.id} title={mode === 'Open' && openModeWarning(c.id) ? `${c.hint}. ${openModeWarning(c.id)}` : c.hint} aria-label={`${c.label}: ${c.hint}${mode === 'Open' && openModeWarning(c.id) ? `. ${openModeWarning(c.id)}` : ''}`} aria-pressed={c.id === 'qr' ? showQr : undefined}
                    onClick={(e) => launch(e.currentTarget, c)}>{inner}</button>}
            </li>
          );
        })}
      </ul>
      <AnimatePresence>
        {fly && (
          <motion.span key={fly.key} aria-hidden className="pointer-events-none absolute z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-[11px] text-white shadow-lg"
            style={{ left: (src.current?.offsetLeft ?? 0) + 12, top: (src.current?.offsetTop ?? 0) + 10 }}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }} animate={{ x: fly.x, y: fly.y, scale: 0.5, opacity: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} onAnimationComplete={() => setFly(null)}>↗</motion.span>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {showQr && (
          <motion.div key="qr" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex flex-col items-center gap-1" data-testid="deliver-qr">
            <Qr text={url} alt="QR code of the claim link" testId="deliver-qr-img" />
            <span className="text-[11px] text-zinc-600">Let them scan it with their phone camera. The QR is drawn in this browser.</span>
          </motion.div>
        )}
      </AnimatePresence>
      {mode === 'Open' && used && openModeWarning(used) && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900" role="alert" data-testid="deliver-open-warning" data-channel={used}>{openModeWarning(used)}</p>}
      <p className="text-xs text-zinc-600">Link {id}. Pocket Drop&apos;s servers never receive the link, and it never asks for a phone number: each tile opens an app on this device. The key is after the #, which browsers never send to our servers. The channel you pick does carry the whole link, key included: your carrier for a text, your mail provider for email, WhatsApp&apos;s or Telegram&apos;s servers for those buttons.</p>
      <StillSafe mode={mode} />
    </motion.div>
  );
}

/** Bind → Confirm → Claim, with the interceptor stopped at Confirm (Confirmed mode). Static when motion is reduced. */
export function StillSafe({ mode }: { mode: 'Confirmed' | 'Open' }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const s = deliverySafety(mode);
  const play = seen && !reduce;
  const steps = [
    { k: 'bind', t: 'Bind', d: 'Anyone with the link' },
    { k: 'confirm', t: 'Confirm', d: 'You check 4 words, PQ-signed' },
    { k: 'claim', t: 'Claim', d: 'Only the key you confirmed' },
  ];
  if (mode === 'Open') {
    return <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900" data-testid="still-safe" data-mode="Open"><b>Open link:</b> {s.why}</p>;
  }
  return (
    <section ref={ref} className="rounded-xl border border-emerald-200 bg-white p-3" data-testid="still-safe" data-mode="Confirmed" aria-labelledby="still-safe-h">
      <div className="flex items-center gap-2">
        <motion.span className="inline-flex text-xl text-emerald-700" initial={false} animate={play ? { scale: [0.8, 1.15, 1] } : { scale: 1 }} transition={{ duration: 0.6, delay: 1.6 }}><ShieldGlyph /></motion.span>
        <h3 id="still-safe-h" className="text-sm font-semibold text-zinc-900">Intercepted? Still safe.</h3>
      </div>
      <p className="mt-1 text-xs text-zinc-700">A SIM swap, a recycled number, a forwarded chat or a photographed QR gives someone the link. They can only <b>bind</b>. {s.why}</p>
      <div className="relative mt-3 grid grid-cols-3 gap-1" aria-hidden>
        <div className="absolute left-[16%] right-[16%] top-[13px] h-px bg-zinc-200" />
        {steps.map((st) => (
          <div key={st.k} className="relative flex flex-col items-center text-center">
            <span className="z-[1] inline-flex h-7 w-7 items-center justify-center rounded-full border border-zinc-300 bg-white font-mono text-[10px] text-zinc-700">{st.t[0]}</span>
            <span className="mt-1 text-[11px] font-semibold text-zinc-900">{st.t}</span>
            <span className="text-[10px] leading-tight text-zinc-600">{st.d}</span>
          </div>
        ))}
        {/* your friend: passes all three */}
        <motion.span className="absolute top-[7px] z-[2] h-3.5 w-3.5 rounded-full bg-emerald-600 ring-2 ring-white" style={{ left: 'calc(16.6% - 7px)' }}
          initial={false} animate={play ? { left: ['calc(16.6% - 7px)', 'calc(50% - 7px)', 'calc(83.3% - 7px)'] } : { left: 'calc(83.3% - 7px)' }}
          transition={{ duration: 1.6, times: [0, 0.5, 1], ease: 'easeInOut' }} />
        {/* interceptor: binds, stopped at Confirm */}
        <motion.span className="absolute top-[7px] z-[2] h-3.5 w-3.5 rounded-full bg-red-600 ring-2 ring-white" style={{ left: 'calc(16.6% - 7px)', marginTop: 10 }}
          initial={false} animate={play ? { left: ['calc(16.6% - 7px)', 'calc(40% - 7px)', 'calc(36% - 7px)'] } : { left: 'calc(36% - 7px)' }}
          transition={{ duration: 1.2, times: [0, 0.75, 1], ease: 'easeOut', delay: 0.3 }} />
        <motion.span className="absolute z-[3] text-[11px] font-bold text-red-700" style={{ left: 'calc(40% - 2px)', top: 12 }} initial={false}
          animate={play ? { opacity: [0, 1], scale: [0.5, 1] } : { opacity: 1, scale: 1 }} transition={{ delay: 1.3, duration: 0.3 }}>✕</motion.span>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-3 text-[10px] text-zinc-600"><span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-600 align-middle" />your friend</span><span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-red-600 align-middle" />whoever intercepted it: refused at Confirm, you cancel</span></p>
    </section>
  );
}
