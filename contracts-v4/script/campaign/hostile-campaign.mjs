// Hostile-call campaign against the live v5.2 contracts (read-only, keyless, free).
//
// Seeds are accepted relayed transactions recorded in README.md and docs/ (hybrid
// MsgCrossVMCall to the v5.2 PocketRouter, code 0). Each carries one or more ML-DSA-87
// signatures somewhere in its router calldata. Each attempt takes a seed, applies one
// hostile change, and replays the router call as an eth_call at the height just before
// the seed landed, so the hostile change is the only difference from a call the chain
// accepted. An oracle predicts the outcome; any mismatch is a violation and exits 1.
//
//   node script/campaign/hostile-campaign.mjs [--n 600] [--seed 42] [--out ../docs/evidence/campaign/latest.json]
//
// Signatures are found structurally: an ABI `bytes` value of exactly 4,627 bytes (an
// ML-DSA-87 signature) at any nesting depth of the calldata. Nothing is signed or sent.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keccak256, toBytes, toHex, hexToBytes, bytesToHex, getAddress } from 'viem';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const args = process.argv.slice(2);
const arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const N = Number(arg('--n', 600));
let rng = Number(arg('--seed', Date.now() % 2 ** 31)) >>> 0;
const RNG_SEED = rng;
const OUT = arg('--out', join(root, 'docs', 'evidence', 'campaign', 'latest.json'));
const EVM = process.env.QORE_EVM_RPC ?? 'https://evm-testnet.qore.host';
const REST = process.env.QORE_REST ?? 'https://api-testnet.qore.host';
const ROUTER = '0xe0a2679ae760a843880489c8cf8da15c00559a88';
const SIG_LEN = 4627;
// Error selectors from the contract sources (custom errors may come from libraries and
// nested calls, so they are read from src/ rather than one ABI). Enums encode as uint8.
const srcDir = join(root, 'contracts-v4', 'src');
const errorBySelector = new Map();
const walkSol = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const q = join(d, f.name); if (f.isDirectory()) walkSol(q); else if (f.name.endsWith('.sol')) for (const m of readFileSync(q, 'utf8').matchAll(/error\s+(\w+)\s*\(([^)]*)\)/g)) { const types = m[2].split(',').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean).map((ty) => (/^[A-Z]/.test(ty) ? 'uint8' : ty)).join(','); errorBySelector.set(keccak256(toBytes(`${m[1]}(${types})`)).slice(0, 10), m[1]); } } };
walkSol(srcDir);
// Errors a contract raises when a post-quantum signature does not verify.
const SIG_ERRORS = new Set(['BadSignature', 'BadLinkSignature', 'BadRecipientSignature', 'PqApprovalFailed', 'NotEnoughSigners', 'BadKeyLength']);

const rand = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 2 ** 32; };
const pick = (a) => a[Math.floor(rand() * a.length)];
const randBytes = (n) => Uint8Array.from({ length: n }, () => Math.floor(rand() * 256));
let id = 0;
async function rpc(method, params) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(EVM, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) }); return await r.json(); }
    catch (e) { if (i === 3) throw e; await new Promise((s) => setTimeout(s, 600 * (i + 1))); }
  }
}
async function rest(path) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(REST + path); if (r.status === 404) return null; return await r.json(); }
    catch (e) { if (i === 3) return null; await new Promise((s) => setTimeout(s, 600 * (i + 1))); }
  }
}
const b64ToHex = (b) => '0x' + Buffer.from(b, 'base64').toString('hex');

function recordedNativeHashes() {
  const hs = new Set();
  const scan = (q) => { for (const m of readFileSync(q, 'utf8').matchAll(/\b[0-9A-F]{64}\b/g)) hs.add(m[0]); };
  const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const q = join(d, f.name); if (f.isDirectory()) { if (f.name !== 'campaign') walk(q); } else if (/\.(json|md)$/.test(f.name)) scan(q); } };
  scan(join(root, 'README.md')); walk(join(root, 'docs'));
  return [...hs];
}
// Byte offsets of every ABI `bytes` value of exactly SIG_LEN: a 32-byte length word equal to
// 4627, followed by the data. Found at any nesting depth.
function sigOffsets(hex) {
  const b = hexToBytes(hex); const out = [];
  // Inner calls carry their own 4-byte selector, so nested values are not 32-aligned with
  // the outer arguments: scan every byte position.
  for (let i = 4; i + 32 + SIG_LEN <= b.length; i++) {
    if (b[i + 30] !== 0x12 || b[i + 31] !== 0x13) continue;
    let ok = true;
    for (let j = 0; j < 30; j++) if (b[i + j] !== 0) { ok = false; break; }
    if (ok) { out.push(i + 32); i += 31 + SIG_LEN; }
  }
  return out;
}

async function loadSeeds() {
  const seeds = [];
  const hs = recordedNativeHashes();
  for (let i = 0; i < hs.length; i += 6) {
    await Promise.all(hs.slice(i, i + 6).map(async (h) => {
      const j = await rest(`/cosmos/tx/v1beta1/txs/${h}`);
      const r = j?.tx_response; if (!r || r.code !== 0) return;
      const m = (r.tx?.body?.messages ?? []).find((x) => x['@type'] === '/qorechain.crossvm.v1.MsgCrossVMCall');
      if (!m || String(m.target_contract).toLowerCase() !== ROUTER) return;
      const data = b64ToHex(String(m.payload));
      const offs = sigOffsets(data); if (!offs.length) return;
      const ev = (r.events ?? []).flatMap((e) => e.attributes ?? []);
      seeds.push({ hash: h, height: Number(r.height), data, offs });
    }));
  }
  return seeds;
}

async function outcome(from, data, block) {
  const r = await rpc('eth_call', [{ from, to: ROUTER, data }, typeof block === 'number' ? toHex(block) : block]);
  if (r.result !== undefined) return 'success';
  const raw = r.error?.data;
  if (typeof raw === 'string' && raw.length >= 10) return errorBySelector.get(raw.slice(0, 10)) ?? `unknown:${raw.slice(0, 10)}`;
  return `revert:${(r.error?.message ?? 'no data').slice(0, 60)}`;
}

const mutate = (hex, f) => { const b = hexToBytes(hex); f(b); return bytesToHex(b); };
const SIG_REFUSED = (g) => SIG_ERRORS.has(g);
const CHANGES = {
  'control: the recorded call, unchanged': (s) => ({ data: s.data, ok: (g) => g === 'success' }),
  'control: the same call sent by a stranger': (s) => ({ data: s.data, from: getAddress(bytesToHex(randBytes(20))), ok: (g) => g === 'success' }),
  'one bit flipped in an ML-DSA-87 signature': (s) => { const o = pick(s.offs); return { data: mutate(s.data, (b) => { b[o + Math.floor(rand() * SIG_LEN)] ^= 1 << Math.floor(rand() * 8); }), ok: SIG_REFUSED }; },
  'random bytes of the right length': (s) => { const o = pick(s.offs); const r = randBytes(SIG_LEN); return { data: mutate(s.data, (b) => b.set(r, o)), ok: SIG_REFUSED }; },
  'a valid signature from another accepted call': (s, seeds) => {
    const o = pick(s.offs); const mine = s.data.slice(2 + o * 2, 2 + (o + SIG_LEN) * 2);
    const pool = seeds.flatMap((x) => x.offs.map((p) => x.data.slice(2 + p * 2, 2 + (p + SIG_LEN) * 2))).filter((g) => g !== mine);
    if (!pool.length) return null; const g = hexToBytes('0x' + pick(pool));
    return { data: mutate(s.data, (b) => b.set(g, o)), ok: SIG_REFUSED };
  },
  'the recorded call replayed today': (s) => ({ data: s.data, block: 'latest', ok: (g) => g !== 'success' }),
};

const seeds = await loadSeeds();
if (!seeds.length) { console.error('no accepted relayed calls with signatures found'); process.exit(2); }
const RELAYER_LIKE = getAddress('0x' + '11'.repeat(20));
const head = Number((await rpc('eth_blockNumber', [])).result);
const byKind = {}; const violations = []; let done = 0;
async function attempt() {
  const s = pick(seeds); const name = pick(Object.keys(CHANGES));
  const plan = CHANGES[name](s, seeds); if (!plan) return;
  const got = await outcome(plan.from ?? RELAYER_LIKE, plan.data, plan.block ?? s.height - 1);
  byKind[name] ??= { runs: 0, asPredicted: 0, outcomes: {} };
  byKind[name].runs++; byKind[name].outcomes[got] = (byKind[name].outcomes[got] ?? 0) + 1;
  if (plan.ok(got)) byKind[name].asPredicted++; else violations.push({ kind: name, seed: s.hash, got });
  done++;
}
for (let i = 0; i < N; i += 4) await Promise.all(Array.from({ length: Math.min(4, N - i) }, attempt));
const isControl = (k) => k.startsWith('control');
const hostile = Object.entries(byKind).filter(([k]) => !isControl(k)).reduce((n, [, v]) => n + v.runs, 0);
const hostileAccepted = Object.entries(byKind).filter(([k]) => !isControl(k)).reduce((n, [, v]) => n + (v.outcomes.success ?? 0), 0);
const report = {
  what: 'Hostile-call campaign against the live v5.2 contracts: accepted relayed router calls replayed with one hostile change to an ML-DSA-87 signature, as free eth_calls at the height before the original landed.',
  router: ROUTER, chainId: 9800, evm: EVM, rest: REST, headAtStart: head, ranAt: new Date().toISOString(), rngSeed: RNG_SEED,
  seeds: seeds.map((s) => ({ hash: s.hash, height: s.height, signatures: s.offs.length })),
  attempts: done, hostile, hostileAccepted, controls: done - hostile, asPredicted: done - violations.length, violations, byKind,
  reproduce: `cd contracts-v4 && node script/campaign/hostile-campaign.mjs --n ${N} --seed ${RNG_SEED}`,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 1) + '\n');
console.log(`${done} calls (${hostile} hostile, ${done - hostile} controls) on ${seeds.length} accepted relayed calls; as predicted: ${done - violations.length}; hostile accepted: ${hostileAccepted}`);
for (const [k, v] of Object.entries(byKind).sort()) console.log(`  ${v.asPredicted}/${v.runs}  ${k}  ${JSON.stringify(v.outcomes)}`);
if (violations.length) { console.log('VIOLATIONS', JSON.stringify(violations.slice(0, 6))); process.exit(1); }
