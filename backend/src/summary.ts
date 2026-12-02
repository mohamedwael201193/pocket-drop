// The first block of /api/stats: the CURRENT v5.2 production contracts only, in plain numbers a reader can check in a minute.
// Every count comes from chain events (EVM logs plus the events of hybrid relays, the same lists /radar uses); escrow
// totals are summed from the events and reconciled against the live contract balances. Only `qorexAppClaims` is RECORDED
// (the chain cannot show which app a person used), and each recorded entry is checked against a LinkClaimed on chain.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatEther } from 'viem';
import type { EvLog } from './statsv4.js';
import type { OwnMap } from './stats.js';

type L = Record<'PocketDeployed' | 'LinkCreated' | 'LinkBound' | 'LinkConfirmed' | 'LinkClaimed' | 'LinkCancelled' | 'PoolCreated' | 'PoolClaimed', EvLog[]>;

const big = (v: unknown): bigint => { try { return v === undefined || v === null ? 0n : BigInt(v as never); } catch { return 0n; } };
const qor = (wei: bigint) => formatEther(wei);
const id = (v: unknown) => big(v).toString();
const hash = (h: string) => (h.startsWith('0x') ? h.toLowerCase() : h.toUpperCase());

export interface Escrow {
  links: { fundedWei: string; funded: string; paidToRecipientsWei: string; paidToRecipients: string; dripAndFeesWei: string; dripAndFees: string; refundedWei: string; refunded: string; heldByEventsWei: string; heldByEvents: string; unknownAmounts: number };
  pools: { fundedWei: string; funded: string; paidToClaimersWei: string; paidToClaimers: string; slots: number; slotsClaimed: number };
}

/** Link states and escrow totals from the event lists of one environment. */
export function linkLedger(l: L, own: OwnMap) {
  const isOwn = (a: unknown) => own.has(String(a).toLowerCase());
  const created = new Map<string, { amount: bigint; extras: bigint }>();
  for (const c of l.LinkCreated) created.set(id(c.args.linkId), { amount: big(c.args.amount), extras: big(c.args.drip) + big(c.args.relayerFee) });
  const claimed = new Set(l.LinkClaimed.map((c) => id(c.args.linkId)));
  const cancelled = new Set(l.LinkCancelled.map((c) => id(c.args.linkId)));
  const confirmed = new Set(l.LinkConfirmed.map((c) => id(c.args.linkId)));
  const bound = new Set(l.LinkBound.map((b) => id(b.args.linkId)));
  let funded = 0n, extrasPaid = 0n, paid = 0n, refunded = 0n, unknown = 0;
  for (const [k, c] of created) { funded += c.amount + c.extras; if (bound.has(k)) extrasPaid += c.extras; }
  for (const c of l.LinkClaimed) { if (c.args.amount === undefined) unknown++; paid += big(c.args.amount); }
  for (const c of l.LinkCancelled) { if (c.args.refunded === undefined) unknown++; refunded += big(c.args.refunded); }
  const open = [...created.keys()].filter((k) => !claimed.has(k) && !cancelled.has(k)).length;
  const outsideClaims = l.LinkClaimed.filter((c) => c.args.recipient !== undefined && !isOwn(c.args.recipient))
    .map((c) => ({ linkId: id(c.args.linkId), recipient: String(c.args.recipient), payTo: String(c.args.payTo ?? ''), amountQor: c.args.amount === undefined ? null : qor(big(c.args.amount)), block: c.blockNumber.toString(), tx: hash(c.transactionHash) }))
    .sort((a, b) => Number(BigInt(a.block) - BigInt(b.block)));
  const held = funded - paid - extrasPaid - refunded;
  return {
    links: { created: created.size, bound: bound.size, confirmed: confirmed.size, claimed: claimed.size, cancelled: cancelled.size, open },
    escrowLinks: { fundedWei: funded.toString(), funded: qor(funded), paidToRecipientsWei: paid.toString(), paidToRecipients: qor(paid), dripAndFeesWei: extrasPaid.toString(), dripAndFees: qor(extrasPaid), refundedWei: refunded.toString(), refunded: qor(refunded), heldByEventsWei: held.toString(), heldByEvents: qor(held), unknownAmounts: unknown },
    outsideClaims,
  };
}

export function poolLedger(l: L) {
  const per = new Map<string, bigint>();
  let funded = 0n, slots = 0;
  for (const p of l.PoolCreated) { const s = Number(big(p.args.slots)); slots += s; per.set(id(p.args.poolId), big(p.args.perSlot)); funded += big(p.args.perSlot) * BigInt(s); }
  let paid = 0n;
  for (const c of l.PoolClaimed) paid += per.get(id(c.args.poolId)) ?? 0n;
  return { pools: l.PoolCreated.length, slots, slotsClaimed: l.PoolClaimed.length, fundedWei: funded.toString(), funded: qor(funded), paidToClaimersWei: paid.toString(), paidToClaimers: qor(paid) };
}

/** Claims recorded as made from inside the QoreX app (config/qorex-claims.json). */
export interface QorexClaim { linkId: string; payTo: string; date: string; note?: string }
export function loadQorexClaims(file?: string): QorexClaim[] {
  const candidates = file ? [file] : [path.join(process.cwd(), 'config', 'qorex-claims.json')];
  if (!file) { try { candidates.push(fileURLToPath(new URL('../config/qorex-claims.json', import.meta.url))); } catch { /* no file URL */ } }
  for (const f of candidates) {
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')) as { claims?: QorexClaim[] }; if (Array.isArray(j.claims)) return j.claims; } catch { /* next */ }
  }
  return [];
}

/** A recorded QoreX claim counts only if a LinkClaimed for that link paid that exact address on chain. */
export function checkQorexClaims(recorded: QorexClaim[], l: L) {
  return recorded.map((r) => {
    const c = l.LinkClaimed.find((x) => id(x.args.linkId) === String(r.linkId));
    const onChain = !!c && String(c.args.payTo ?? '').toLowerCase() === r.payTo.toLowerCase();
    return { ...r, onChain, tx: c ? hash(c.transactionHash) : null, block: c ? c.blockNumber.toString() : null };
  });
}

export interface SummaryInput {
  headBlock: string;
  contracts: { router: string; factory: string; drop: string; pool: string };
  ledger: ReturnType<typeof linkLedger>;
  pool: ReturnType<typeof poolLedger>;
  balances: { drop: bigint | null; pool: bigint | null };
  accounts: { all: { own: number; external: number }; poolClaimers: { own: number; external: number }; dropRecipients: { own: number; external: number } };
  pockets: number;
  pqEvents: { bound: number; claimed: number; poolClaimed: number };
  hybridRelays: number | null;
  qorex: ReturnType<typeof checkQorexClaims>;
  generatedAt: string;
}

export function buildSummary(s: SummaryInput) {
  const heldLinks = BigInt(s.ledger.escrowLinks.heldByEventsWei);
  const reconciles = s.balances.drop === null || s.ledger.escrowLinks.unknownAmounts > 0 ? null : s.balances.drop === heldLinks;
  const pqPassed = s.pqEvents.bound + s.pqEvents.claimed + s.pqEvents.poolClaimed;
  return {
    label: 'LIVE',
    what: 'Pocket Drop v5.2 production on QoreChain Diana testnet (EVM 9800, qorechain-diana). Read from chain events and balances at every call; QOR here has no value.',
    headBlock: s.headBlock,
    contracts: s.contracts,
    links: { ...s.ledger.links, note: 'Distinct link ids. open = created and neither claimed nor cancelled (includes expired links not yet cancelled).' },
    escrow: {
      unit: 'QOR',
      links: { funded: s.ledger.escrowLinks.funded, paidToRecipients: s.ledger.escrowLinks.paidToRecipients, dripAndFees: s.ledger.escrowLinks.dripAndFees, refunded: s.ledger.escrowLinks.refunded, heldNow: s.balances.drop === null ? null : qor(s.balances.drop), heldByEvents: s.ledger.escrowLinks.heldByEvents, reconciles },
      pools: { funded: s.pool.funded, paidToClaimers: s.pool.paidToClaimers, heldNow: s.balances.pool === null ? null : qor(s.balances.pool), returnedToHosts: s.balances.pool === null ? null : qor(BigInt(s.pool.fundedWei) - BigInt(s.pool.paidToClaimersWei) - s.balances.pool), slots: s.pool.slots, slotsClaimed: s.pool.slotsClaimed },
      note: 'funded = sum of LinkCreated (amount + drip + relayer fee); heldNow = the PocketDrop / DropPool contract balance at headBlock; reconciles = heldNow equals funded - paid - drip and fees - refunded; pools.returnedToHosts = funded - paid - heldNow (unclaimed slots of closed pools).',
    },
    accounts: {
      distinct: s.accounts.all.own + s.accounts.all.external, outside: s.accounts.all.external,
      poolClaimersOutside: s.accounts.poolClaimers.external, linkRecipientsOutside: s.accounts.dropRecipients.external, pockets: s.pockets,
      note: 'Addresses, not people. outside = not listed in config/own-accounts.json.',
    },
    outsideLinkClaims: { count: s.ledger.outsideClaims.length, claims: s.ledger.outsideClaims, note: 'LinkClaimed events whose recipient key account is outside the project’s own list. Each claim carried the recipient ML-DSA-87 signature, checked on chain by pqcVerify (0x0A01).' },
    qorexAppClaims: { label: 'RECORDED', count: s.qorex.filter((q) => q.onChain).length, claims: s.qorex, note: 'The chain cannot show which app was used. Each entry is a claim the person made inside the QoreX mobile app (testnet), paid to their QoreX wallet; onChain = a LinkClaimed for that link paid exactly that address.' },
    postQuantum: {
      scheme: 'ML-DSA-87 (FIPS 204), pqcVerify precompile 0x0A01',
      onChainChecksPassed: pqPassed,
      byEvent: { linkBound: s.pqEvents.bound, linkClaimed: s.pqEvents.claimed, poolClaimed: s.pqEvents.poolClaimed },
      hybridRelays: s.hybridRelays,
      note: 'LinkBound, LinkClaimed and PoolClaimed are emitted only after the contract verified an ML-DSA-87 signature with pqcVerify (PocketDrop.bind/claim, DropPool.claim); a pool claim checks two. hybridRelays = relays sent as MsgCrossVMCall on the hybrid lane (pqc_hybrid_verify on the tx).',
    },
    qday: { endpoint: 'https://pocket-drop-api.vercel.app/api/qday', page: 'https://pocket-drop.vercel.app/qday', note: 'Five bait Pockets with their classical keys published; live balances and every on-chain attempt are listed there.' },
    verifyIn60s: [
      `curl -s https://evm-testnet.qore.host -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_getBalance","params":["${s.contracts.drop}","latest"]}'  # = escrow.links.heldNow`,
      'curl -s https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/<tx from outsideLinkClaims>  # code 0, MsgCrossVMCall',
      'https://explore.qore.network  # search any address or tx above',
    ],
    generatedAt: s.generatedAt,
  };
}
