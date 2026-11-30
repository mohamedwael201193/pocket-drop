// Ask by link (PocketRequest, additive to v5.2): read requests from Diana and make the three Pocket intents that drive it.
// The Pocket's own createDrop / cancelDrop carry them (no v5.2 change): ASK = mode 0x41 with no value, "Pay request #id"
// = mode 0x50 with value = amount, cancel = cancelDrop. Every one is an ML-DSA-87 intent signed in this browser.
import { keccak256, parseAbi, toBytes, toHex, type Hex } from 'viem';
import data from '../data/ask.json';
import { pub } from './chain';
import { ACT, params } from './intents';
import { owner, type Ctx } from './actions';
import { fingerprint } from './protocol';
import type { Env } from './v4';
import type { RouteResult } from './api';

export const MODE_ASK = 0x41;
export const MODE_PAY = 0x50;
export const ASK_LIMITS = { min: BigInt(data.limits.minAmount), max: BigInt(data.limits.maxAmount), maxTtl: Number(data.limits.maxExpiry) };
export const ZERO32 = ('0x' + '00'.repeat(32)) as Hex;

/** The PocketRequest instance next to an env's v5.2 contracts (only the current generation has one). */
export function askAddress(env: Env): Hex | null {
  if (env === 'prod') return data.instances.prod.address as Hex;
  if (env === 'lab') return data.instances.lab.address as Hex;
  return null;
}
/** Which env a PocketRequest address belongs to (used to label the review screen). */
export function askEnvOf(addr: string): 'prod' | 'lab' | null {
  const a = addr.toLowerCase();
  return a === data.instances.prod.address.toLowerCase() ? 'prod' : a === data.instances.lab.address.toLowerCase() ? 'lab' : null;
}

export const requestAbi = parseAbi([
  'struct Request { address payee; uint64 expiry; uint8 state; address owner; uint96 amount; bytes32 ownerKeyHash; bytes32 noteHash; address payer; uint64 askedAt; uint64 paidAt; }',
  'function getRequest(uint256 id) view returns (Request)',
  'function payStatus(uint256 id) view returns (uint8)',
  'function requestCount() view returns (uint256)',
]);

export type ReqState = 'None' | 'Open' | 'Paid' | 'Cancelled';
const STATES: ReqState[] = ['None', 'Open', 'Paid', 'Cancelled'];
export type PayStatus = 'Ok' | 'NotOpen' | 'Expired' | 'OwnerChanged' | 'KeyChanged' | 'KeyNotUsable' | 'Frozen';
const PAY: PayStatus[] = ['Ok', 'NotOpen', 'Expired', 'OwnerChanged', 'KeyChanged', 'KeyNotUsable', 'Frozen'];

export interface AskRequest {
  id: bigint; contract: Hex; payee: Hex; owner: Hex; amount: bigint; expiry: number; state: ReqState;
  ownerKeyHash: Hex; noteHash: Hex; payer: Hex; askedAt: number; paidAt: number; payStatus: PayStatus; words: string[];
}

/** keccak256 of the note text as UTF-8 (what the asker's intent commits to); zero for no note. */
export const noteHashOf = (note: string): Hex => (note.trim() ? keccak256(toBytes(note.trim())) : ZERO32);

export async function readRequest(env: Env, id: bigint): Promise<AskRequest | null> {
  const contract = askAddress(env);
  if (!contract) return null;
  const [r, ps] = await Promise.all([
    pub.readContract({ address: contract, abi: requestAbi, functionName: 'getRequest', args: [id] }),
    pub.readContract({ address: contract, abi: requestAbi, functionName: 'payStatus', args: [id] }),
  ]);
  if (Number(r.state) === 0) return null;
  return {
    id, contract, payee: r.payee, owner: r.owner, amount: r.amount, expiry: Number(r.expiry), state: STATES[Number(r.state)] ?? 'None',
    ownerKeyHash: r.ownerKeyHash, noteHash: r.noteHash, payer: r.payer, askedAt: Number(r.askedAt), paidAt: Number(r.paidAt),
    payStatus: PAY[Number(ps)] ?? 'NotOpen', words: fingerprint(r.ownerKeyHash),
  };
}

/** Plain words for a refusal reason (the same rule the contract applies at payment time). */
export const PAY_STATUS_TEXT: Record<PayStatus, string> = {
  Ok: 'Open: this request can be paid.',
  NotOpen: 'This request is no longer open (paid or cancelled).',
  Expired: 'This request has expired. Ask the person for a new link.',
  OwnerChanged: 'The asking Pocket now belongs to someone else (a guardian recovery). The contract refuses this payment.',
  KeyChanged: 'The asking Pocket moved to a new post-quantum key after it asked. The contract refuses this payment; ask for a new link.',
  KeyNotUsable: 'The asker\'s registered post-quantum key no longer matches the one it asked with. The contract refuses this payment.',
  Frozen: 'The asking Pocket is frozen by its guardians (they suspect a stolen key). The contract refuses payments until the freeze ends.',
};

/** Find the newest request this Pocket made (used when the relay result carries no id, e.g. the EVM lane). */
export async function latestAskOf(env: Env, pocket: Hex, lookBack = 20): Promise<bigint | null> {
  const contract = askAddress(env);
  if (!contract) return null;
  const n = await pub.readContract({ address: contract, abi: requestAbi, functionName: 'requestCount' });
  for (let id = n; id > 0n && id > n - BigInt(lookBack); id--) {
    const r = await pub.readContract({ address: contract, abi: requestAbi, functionName: 'getRequest', args: [id] });
    if (r.payee.toLowerCase() === pocket.toLowerCase()) return id;
  }
  return null;
}

/** ASK: the owner's ML-DSA-87 intent makes the Pocket call PocketRequest.create(noteHash, 0x41, expiry, amount, 0). */
export async function askFor(c: Ctx, amount: bigint, note: string, expiry: bigint): Promise<{ res: RouteResult; id: bigint | null }> {
  const req = askAddress(c.env);
  if (!req) throw new Error('Ask by link runs on the current contracts only.');
  const nh = noteHashOf(note);
  const res = await owner(c, ACT.CREATE_DROP, params.createDrop(req, nh, MODE_ASK, expiry, amount, 0n, 0n), 'createDrop',
    (d, s) => [req, nh, MODE_ASK, expiry, amount, 0n, 0n, d, s]);
  const fromRelay = res.result?.linkId ? BigInt(res.result.linkId) : null;
  return { res, id: fromRelay ?? (await latestAskOf(c.env, c.address)) };
}

/** "Pay request #id": the payer's intent signs the request id AND the amount; value = amount goes to the asking Pocket. */
export async function payRequest(c: Ctx, id: bigint, amount: bigint): Promise<RouteResult> {
  const req = askAddress(c.env);
  if (!req) throw new Error('Ask by link runs on the current contracts only.');
  const ref = toHex(id, { size: 32 });
  return owner(c, ACT.CREATE_DROP, params.createDrop(req, ref, MODE_PAY, 0n, amount, 0n, amount), 'createDrop',
    (d, s) => [req, ref, MODE_PAY, 0n, amount, 0n, amount, d, s]);
}

/** The asker cancels its own open request (cancelDrop -> PocketRequest.cancel). */
export async function cancelRequest(c: Ctx, id: bigint): Promise<RouteResult> {
  const req = askAddress(c.env);
  if (!req) throw new Error('Ask by link runs on the current contracts only.');
  return owner(c, ACT.CANCEL_DROP, params.cancel(req, id), 'cancelDrop', (d, s) => [req, id, d, s]);
}

/** The shareable link. The note travels in the link and is checked against the on-chain noteHash on the pay page. */
export function askUrl(origin: string, env: Env, id: bigint, note: string): string {
  const q = new URLSearchParams();
  if (note.trim()) q.set('n', note.trim());
  if (env === 'lab') q.set('env', 'lab');
  const s = q.toString();
  return `${origin}/ask/${id}${s ? `?${s}` : ''}`;
}

const MY = 'pd.ask.mine';
export function rememberAsk(env: Env, id: bigint, note: string) {
  try {
    const all = myAsks().filter((x) => !(x.env === env && x.id === String(id)));
    localStorage.setItem(MY, JSON.stringify([{ env, id: String(id), note }, ...all].slice(0, 30)));
  } catch { /* private mode */ }
}
export function myAsks(): Array<{ env: Env; id: string; note: string }> {
  try { const v = JSON.parse(localStorage.getItem(MY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
