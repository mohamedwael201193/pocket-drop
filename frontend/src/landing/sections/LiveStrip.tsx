import { motion, useReducedMotion } from 'framer-motion';
import { Count, Tag } from '../bits';
import { useLiveData } from '../live';
import { Link } from 'react-router-dom';
import numbers from '../../data/numbers.json';

// v5.2 production accounts per role (numbers.json, the file README and llms.txt are checked against). Zero figures are not shown.
const A = numbers.v52Accounts;
const ROLES = ([[A.poolClaimers, 'pool claimers'], [A.dropRecipients, 'link recipients'], [A.dropSenders, 'drop senders'], [A.pocketOwners, 'Pocket owners']] as [number, string][]).filter(([n]) => n > 0);
const READ_ON = new Date(A.readAtUtc).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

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
        <motion.div className="pd-accts" {...rise(items.length + 1)}>
          <span className="pd-accts__lead"><Count to={A.all} className="pd-accts__n" /> distinct accounts on the v5.2 contracts</span>
          {A.outside.all > 0 && <span className="pd-accts__out"><b>{A.outside.all}</b> outside the team’s accounts</span>}
          {ROLES.map(([n, r]) => <span key={r} className="pd-accts__role"><b>{n}</b> {r}</span>)}
          <Tag kind="RECORDED" title={`src/data/numbers.json, read ${READ_ON}`} />
        </motion.div>
        <p className="pd-strip__note">
          <Tag kind={l.countsSource === 'live' ? 'LIVE' : 'SNAPSHOT'} /> <span>From the v5 and v4 contracts on Diana testnet. Most accounts are ours or test runs; <Link to="/radar">Radar lists every one</Link>.</span>
        </p>
      </div>
    </section>
  );
}
