import { motion, useReducedMotion } from 'framer-motion';
import { Count, Tag } from '../bits';
import { useLiveData } from '../live';
import { Link } from 'react-router-dom';

const EASE = [0.16, 1, 0.3, 1] as const;

export function LiveStrip() {
  const l = useLiveData();
  const still = useReducedMotion();
  const intact = l.baits.filter((b) => b.alarm.length === 0).length;
  const items: [number, string][] = [[l.pockets, 'Pockets created'], [l.linksClaimed, 'links claimed'], [l.slotsClaimed, 'pool slots claimed'], [l.hybridEvents, 'relays signed with both keys']];
  // Each figure rises in turn as the strip arrives; the rule above them draws left to right first.
  const rise = (i: number) => ({ initial: still ? false : { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.5 }, transition: { duration: 0.7, ease: EASE, delay: 0.15 + i * 0.08 } }) as const;
  return (
    <section className="pd-strip" aria-label="Network numbers">
      <div className="pd-wrap">
          <motion.i className="pd-strip__rule" aria-hidden initial={still ? false : { scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 1, ease: EASE }} />
        <div className="pd-strip__row">
          {items.map(([n, label], i) => (
            <motion.div className="pd-strip__item" key={label} {...rise(i)}><Count to={n} className="pd-num" /><span>{label}</span></motion.div>
          ))}
          <motion.div className="pd-strip__item pd-strip__item--q" {...rise(items.length)}><span className="pd-num">{intact}<small>/{l.baits.length || 5}</small></span><span>bait Pockets untouched</span></motion.div>
        </div>
        <p className="pd-strip__note">
          <Tag kind={l.countsSource === 'live' ? 'LIVE' : 'SNAPSHOT'} /> From the v5 and v4 contracts on Diana testnet. Most accounts are ours or test runs; <Link to="/radar">Radar lists every one</Link>.
        </p>
      </div>
    </section>
  );
}
