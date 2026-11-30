import { useInView } from 'framer-motion';
import { useRef } from 'react';
import { Rise, Tag } from '../bits';
import { SEAL } from '../data/recorded';
import { explorerTx as explorer } from '../links';

/** Confirmed mode in one screen: the friend's 4 words next to the words of the key that really bound the link, and the
 *  five recorded transactions of the v5.2 intercepted-text drill. */
function Words({ label, words, ok }: { label: string; words: string[]; ok: boolean }) {
  return (
    <div className={`pd-seal__row ${ok ? 'is-ok' : 'is-bad'}`}>
      <span className="pd-seal__label">{label}</span>
      <div className="pd-seal__words">{words.map((w, i) => <span key={w} className="pd-seal__w" style={{ ['--i' as string]: i }}>{w}</span>)}</div>
    </div>
  );
}

export function Seal() {
  // One class on the card drives the whole reveal in CSS: words flip in, the verdict lands, then the hashes in order.
  const card = useRef<HTMLDivElement>(null);
  const on = useInView(card, { once: true, amount: 0.35 });
  return (
    <section className="pd-seal" id="confirmed">
      <div className="pd-wrap pd-seal__grid">
        <div className="pd-seal__copy">
          <p className="pd-kicker">Confirmed mode</p>
          <Rise className="pd-h2" text="Someone saw the link first. The money still waits." />
          <p className="pd-lead">The key that opens a Confirmed link shows 4 words. Your friend sends them back, you compare and confirm with your ML-DSA-87 key. Until then the chain refuses every claim.</p>
          <ol className="pd-seal__how">
            <li><b>Bind</b> the opener’s key is tied to the link</li>
            <li><b>4 words</b> read out of band, by text or a call</li>
            <li><b>Confirm</b> the sender signs that exact key</li>
            <li><b>Claim</b> only that key can take it</li>
          </ol>
        </div>
        <div ref={card} className={`pd-seal__card ${on ? 'is-in' : ''}`} data-dark>
          <div className="pd-seal__head"><span>4-word check</span><Tag kind="RECORDED" title="evidence/v4/e2e/intercept-sms-v52.json" /></div>
          <Words label="Your friend reads you" words={SEAL.friendWords} ok />
          <Words label="Key that bound the link" words={SEAL.boundWords} ok={false} />
          <p className="pd-seal__verdict"><i aria-hidden>≠</i> Not the same key. Cancel, and the QOR returns to your Pocket.</p>
          <ol className="pd-seal__txs">
            {SEAL.steps.map((s, i) => (
              <li key={s.hash} style={{ ['--i' as string]: i }}>
                <a href={explorer(s.hash)} className={`pd-seal__tx is-${s.result}`}>
                  <span className="pd-seal__dot" aria-hidden />
                  <span className="pd-seal__what">{s.what}</span>
                  <span className="pd-seal__h">{s.hash.slice(2, 8)}…{s.hash.slice(-4)}</span>
                  <span className="pd-seal__r">{s.result === 'reverted' ? 'refused' : 'mined'}</span>
                </a>
              </li>
            ))}
          </ol>
          <p className="pd-seal__src">Intercepted-text drill on v5.2 production, {SEAL.ranOn}. Each hash opens the checker.</p>
        </div>
      </div>
    </section>
  );
}
