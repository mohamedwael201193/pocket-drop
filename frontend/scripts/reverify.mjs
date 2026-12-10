// Re-verify the Pocket Drop v5 deployment, the previous v4 deployment and its recorded live results against the chain. Testnet only, read-only, no keys.
//   node frontend/scripts/reverify.mjs      (Node 20+, no npm install: keccak256 and the JSON-RPC calls are inline below)
// Checks:
//   1. every recorded v4 contract has code on Diana and its keccak256 equals the recorded runtime keccak
//   2. PocketRouter points at the recorded factory / drop / pool; the factory at the vault implementation
//   3. the timelock constants on the vault implementation equal the recorded values
//   4. every recorded live EVM transaction is mined with the status we claim (success / reverted)
//   5. Q-Day drill: each bait Pocket is still owned by its key account, its registered ML-DSA-87 key is the one it pins
//      (keccak256 of the 0x0A02 pubkey == ownerKeyHash), it still holds its QOR, and every setup tx is mined as recorded
//   6. Q-Day attack attempts (committed snapshot + the live /api/qday log): every mined attempt reverted, alarm not raised
//   7. persona campaign, sponsored onboarding runs, LAB flow d rerun, the QoreX-format intent, the old-key drain and
//      the spend ledger: every EVM hash mined with status 1
//   8. every Cosmos tx hash in the evidence (registrations, funding, sponsor sends) has code 0 via the Cosmos REST API
//   9. hybrid relays (evidence/v4/e2e/hybrid-relay-*.json): each is a MsgCrossVMCall from the relayer to a recorded v4
//      (code 0, or code 14 where the row records expectCode 14: a Q-Day attack the bait Pocket reverted on purpose)
//      router, code 0, and the chain's own pqc_hybrid_verify event says verified (secp256k1 + ML-DSA-87); the relayer's
//      EVM window is closed now (LIVE), so its classical key alone cannot relay
//  11. relay it yourself (evidence/v4/e2e/self-relay-*.json): the user's own router-only window and its own router txs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, '..', '..');
const readJson = (...p) => JSON.parse(fs.readFileSync(path.join(repo, ...p), 'utf8'));
const v4 = readJson('frontend', 'src', 'data', 'v4.json');
const RPC = process.env.EVM_RPC_URL ?? 'https://evm-testnet.qore.host';
const REST = process.env.REST_URL ?? 'https://api-testnet.qore.host';
const API = process.env.PD_API_URL ?? 'https://pocket-drop-api.vercel.app';
//  16. Ask by link (evidence/v4/e2e/ask-by-link-v52.json): PocketRequest runtime + factory, hybrid ask / pay / cancel relays
//      into the v5.2 router (pqc_hybrid_verify verified), mined refusals sent to PocketRequest, LIVE request states
// Second Diana node (FAQ "Is there a second, independently operated RPC for the testnet?", build.qorechain.io/faq): its own
// machine, provider region and network path, full history from block 8,790,799; same operator. Set RPC2=off to skip.
const RPC2 = process.env.RPC2 ?? 'https://evm-testnet-2.qore.host';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(fn, tries = 4) { for (let i = 1; ; i++) { try { return await fn(); } catch (e) { if (i >= tries) throw e; await sleep(600 * i); } } }

// ---- Keccak-256 (original Keccak padding 0x01, as used by Ethereum), 64-bit lanes as BigInt ----
const M64 = (1n << 64n) - 1n;
const RC = []; { let r = 1n; for (let i = 0; i < 24; i++) { let c = 0n; for (let j = 0; j < 7; j++) { r = ((r << 1n) ^ ((r >> 7n) * 0x71n)) & 0xffn; if (r & 2n) c ^= 1n << ((1n << BigInt(j)) - 1n); } RC.push(c); } }
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const rotl = (x, n) => (n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64);
function keccakF(s) {
  for (let round = 0; round < 24; round++) {
    const C = [0, 1, 2, 3, 4].map((x) => s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20]);
    for (let x = 0; x < 5; x++) { const d = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1); for (let y = 0; y < 25; y += 5) s[x + y] ^= d; }
    const B = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(s[x + 5 * y], ROT[x + 5 * y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) s[x + 5 * y] = B[x + 5 * y] ^ (~B[((x + 1) % 5) + 5 * y] & M64 & B[((x + 2) % 5) + 5 * y]);
    s[0] ^= RC[round];
  }
}
export function keccak256(bytes) {
  const rate = 136; const padded = new Uint8Array(Math.ceil((bytes.length + 1) / rate) * rate);
  padded.set(bytes); padded[bytes.length] ^= 0x01; padded[padded.length - 1] ^= 0x80;
  const s = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) { let v = 0n; for (let b = 7; b >= 0; b--) v = (v << 8n) | BigInt(padded[off + i * 8 + b]); s[i] ^= v; }
    keccakF(s);
  }
  let out = '0x'; for (let i = 0; i < 4; i++) for (let b = 0; b < 8; b++) out += Number((s[i] >> BigInt(8 * b)) & 0xffn).toString(16).padStart(2, '0');
  return out;
}
const hexToBytes = (h) => Uint8Array.from((h.slice(2).match(/../g) ?? []).map((b) => parseInt(b, 16)));
const selector = (sig) => keccak256(new TextEncoder().encode(sig)).slice(0, 10);

// ---- minimal JSON-RPC ----
let rid = 0;
const rpc = (method, params) => retry(() => rpc1(method, params));
async function rpc1(method, params, url = RPC) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'curl/8' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rid, method, params }) });
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  const j = await res.json(); if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}
const call = (to, sig) => rpc('eth_call', [{ to, data: selector(sig) }, 'latest']);
const asAddress = (word) => '0x' + word.slice(-40);
const asUint = (word) => BigInt(word).toString();

if (Number(await rpc('eth_chainId', [])) !== 9800) throw new Error('not Diana (chain id 9800)');
// self-test of the inline keccak against two known vectors
if (keccak256(new Uint8Array()) !== '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470' || selector('transfer(address,uint256)') !== '0xa9059cbb') throw new Error('keccak self-test failed');

let pass = 0; let fail = 0;
const check = (ok, label) => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); };
const eq = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

// prod / lab = current v5.2 contracts; prodV51 / labV51, prodV5 / labV5 and prodV4 / labV4 = the previous contracts (kept live, still checked)
for (const env of ['prod', 'lab', 'prodV51', 'labV51', 'prodV5', 'labV5', 'prodV4', 'labV4']) {
  const i = v4.instances[env];
  {
    const rc = await rpc('eth_getTransactionReceipt', [i.router.deployTx]);
    check(!!rc && rc.status === '0x1' && eq(rc.contractAddress, i.router.address), `${env}.router deploy tx ${i.router.deployTx.slice(0, 12)}… mined and created ${i.router.address.slice(0, 10)}…`);
  }
  for (const k of ['router', 'factory', 'vaultImpl', 'drop', 'pool']) {
    const code = await rpc('eth_getCode', [i[k].address, 'latest']);
    check(!!code && code !== '0x', `${env}.${k} has code at ${i[k].address}`);
    check(!!code && eq(keccak256(hexToBytes(code)), i[k].codeKeccak), `${env}.${k} runtime keccak256 equals the recorded ${i[k].codeKeccak.slice(0, 12)}…`);
  }
  for (const fn of ['factory', 'drop', 'pool']) {
    const got = asAddress(await call(i.router.address, `${fn}()`));
    check(eq(got, i[fn].address), `${env}.router.${fn}() == recorded ${fn}`);
  }
  const impl = asAddress(await call(i.factory.address, 'implementation()'));
  check(eq(impl, i.vaultImpl.address), `${env}.factory.implementation() == recorded vault implementation`);
  for (const fn of ['TIMELOCK', 'RECOVERY_DELAY', 'FREEZE_PERIOD', 'UNANIMOUS_RECOVERY_DELAY']) {
    const got = asUint(await call(i.vaultImpl.address, `${fn}()`));
    check(String(got) === String(i.readBack[fn]), `${env}.vault.${fn} == ${i.readBack[fn]} s`);
  }
}

// ---- 4. the v4 live suite ----
const seenHash = new Set();
let evmTxs = 0; let cosmosTxs = 0;
const seenReceipts = new Map();
async function receiptCheck(hash, want, label) {
  evmTxs++; seenHash.add(hash.toLowerCase());
  try {
    const rc = await rpc('eth_getTransactionReceipt', [hash]);
    const st = rc && (rc.status === '0x1' ? 'success' : 'reverted');
    if (rc) seenReceipts.set(hash.toLowerCase(), { status: rc.status, block: rc.blockNumber });
    check(!!rc && st === want, `tx ${hash.slice(0, 12)}… is ${st ?? 'missing'} (recorded ${want}): ${label.slice(0, 70)}`);
  } catch { check(false, `tx ${hash.slice(0, 12)}… not found: ${label.slice(0, 70)}`); }
}
async function cosmosCheck(hash, label, height, expectCode = 0) {
  cosmosTxs++; seenHash.add(hash.toLowerCase());
  try {
    const j = await retry(async () => {
      const r = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${hash}`, { headers: { 'user-agent': 'curl/8' } });
      if (r.status === 404 || r.status === 400) return null;
      if (!r.ok) throw new Error(`REST ${r.status}`);
      return r.json();
    });
    const t = j?.tx_response;
    const okH = height == null || String(t?.height) === String(height);
    check(!!t && t.code === expectCode && okH, `cosmos ${hash.slice(0, 12)}… code ${t ? t.code : 'missing'}${height != null ? ` at height ${t?.height ?? '?'} (recorded ${height})` : ''}: ${label.slice(0, 70)}`);
  } catch (e) { check(false, `cosmos ${hash.slice(0, 12)}… not readable (${e.message}): ${label.slice(0, 70)}`); }
}
/** Run checks a few at a time so the public RPC is not hammered; output order stays the input order. */
async function inBatches(items, fn, size = 6) { for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn)); }
const isEvmHash = (h) => typeof h === 'string' && /^0x[0-9a-fA-F]{64}$/.test(h);
const isCosmosHash = (h) => typeof h === 'string' && /^[0-9A-Fa-f]{64}$/.test(h);
const section = (t) => console.log(`\n== ${t}`);
const tally = {};
const mark = (k, before) => { const t = (tally[k] ??= { evm: 0, cosmos: 0 }); t.evm += evmTxs - before.e; t.cosmos += cosmosTxs - before.c; };
let b = { e: 0, c: 0 };

section('v4 live suite (src/data/v4.json)');
await inBatches(v4.liveRows.filter((r) => isEvmHash(r.hash) && (r.status === 'success' || r.status === 'reverted')), (r) => receiptCheck(r.hash, r.status, r.step));
await inBatches(v4.liveRows.filter((r) => isCosmosHash(r.hash)), (r) => cosmosCheck(r.hash, r.step));
mark('v4 suite', b);

// ---- 5. Q-Day drill baits ----
section('Q-Day drill baits (contracts-v4/deployments/qday-baits.json)');
b = { e: evmTxs, c: cosmosTxs };
const qd = readJson('contracts-v4', 'deployments', 'qday-baits.json');
const word = (d, n) => d.slice(2 + 64 * n, 2 + 64 * (n + 1));
const pad = (addr) => addr.toLowerCase().replace(/^0x/, '').padStart(64, '0');
for (const bt of qd.baits) {
  if (bt.deployed) {
    const owner = asAddress(await call(bt.pocket, 'owner()'));
    const pinned = await call(bt.pocket, 'ownerKeyHash()');
    check(eq(owner, bt.keyAccount), `${bt.id} Pocket ${bt.pocket.slice(0, 10)}… still owned by its key account ${bt.keyAccount.slice(0, 10)}…`);
    check(eq(pinned, bt.ownerKeyHash), `${bt.id} Pocket still pins the recorded ML-DSA-87 key hash ${bt.ownerKeyHash.slice(0, 12)}…`);
  } else {
    // counterfactual bait: funded at its predicted address, never deployed; deploying it needs the owner's PQ signature
    const code = await rpc('eth_getCode', [bt.pocket, 'latest']);
    check(code === '0x', `${bt.id} counterfactual Pocket ${bt.pocket.slice(0, 10)}… is still undeployed (no one has claimed the address)`);
  }
  const ks = await rpc('eth_call', [{ to: '0x0000000000000000000000000000000000000a02', data: selector('pqcKeyStatus(address)') + pad(bt.keyAccount) }, 'latest']);
  const registered = BigInt('0x' + word(ks, 0)) === 1n; const algo = Number(BigInt('0x' + word(ks, 1)));
  const off = Number(BigInt('0x' + word(ks, 2))) * 2; const len = Number(BigInt('0x' + ks.slice(2 + off, 2 + off + 64)));
  const pk = '0x' + ks.slice(2 + off + 64, 2 + off + 64 + len * 2);
  check(registered && len === 2592 && eq(keccak256(hexToBytes(pk)), bt.ownerKeyHash), `${bt.id} key account's registered PQ key (0x0A02, algo ${algo}, ${len} bytes) hashes to the pinned key: unchanged`);
  const bal = BigInt(await rpc('eth_getBalance', [bt.pocket, 'latest']));
  check(bal >= 200000000000000000n, `${bt.id} Pocket still holds ${Number(bal) / 1e18} QOR (funded 0.2): not drained`);
}
await inBatches(qd.txs.filter((t) => isEvmHash(t.hash)), (t) => receiptCheck(t.hash, t.status, `qday setup: ${t.step}`));
await inBatches(qd.txs.filter((t) => isCosmosHash(t.hash)), (t) => cosmosCheck(t.hash, `qday setup: ${t.step}`, t.height));
mark('Q-Day bait setup', b);

// ---- 6. Q-Day attack attempts ----
section('Q-Day attack attempts (contracts-v4/deployments/qday-attempts.json + live /api/qday)');
b = { e: evmTxs, c: cosmosTxs };
const attempts = new Map();
for (const a of readJson('contracts-v4', 'deployments', 'qday-attempts.json').attempts) attempts.set(a.tx.toLowerCase(), a);
let live = null;
try {
  live = await retry(async () => { const r = await fetch(`${API}/api/qday`); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }, 3);
} catch (e) { console.log(`note: live /api/qday not reachable (${e.message}); checking the committed snapshot only`); }
if (live) {
  check(live.alarm && live.alarm.raised === false, `live breach alarm reads no breach (${(live.alarm?.reasons ?? []).join('; ') || 'no reasons'})`);
  const rows = [...(live.log?.onChain?.rows ?? []), ...(live.log?.teamBot?.rows ?? [])].filter((r) => r.source !== 'team-setup');
  for (const r of rows) if (!attempts.has(r.tx.toLowerCase())) attempts.set(r.tx.toLowerCase(), { ...r, liveOnly: true });
}
// a hybrid-lane attempt (relayed as a MsgCrossVMCall after the relayer's EVM window closed) is a Cosmos tx that the Pocket reverted: code 14
await inBatches([...attempts.values()], (a) => (isCosmosHash(a.tx)
  ? cosmosCheck(a.tx, `${a.source} attempt on ${a.bait}: ${a.call}, hybrid lane, reverted (code 14)${a.liveOnly ? ' (live log)' : ''}`, a.height, 14)
  : receiptCheck(a.tx, 'reverted', `${a.source} attempt on ${a.bait}: ${a.call}${a.liveOnly ? ' (live log, newer than the snapshot)' : ''}`)));
mark('Q-Day attack attempts', b);

// ---- 7/8. personas, sponsor runs, spend ledger ----
const ev = path.join(repo, 'frontend', 'evidence', 'v4');
const evidenceSets = [];
for (const f of fs.readdirSync(path.join(ev, 'e2e')).filter((f) => /^personas-.*\.json$/.test(f)).sort()) {
  const P = JSON.parse(fs.readFileSync(path.join(ev, 'e2e', f), 'utf8'));
  evidenceSets.push([`persona campaign (${f})`, P.personas.flatMap((p) => Object.entries(p.txs ?? {}).map(([k, h]) => [h, `P${p.id} ${k}`]))]);
}
for (const f of fs.readdirSync(path.join(ev, 'e2e')).filter((f) => /^sponsor-live-.*\.json$/.test(f)).sort()) {
  const S = JSON.parse(fs.readFileSync(path.join(ev, 'e2e', f), 'utf8'));
  evidenceSets.push([`sponsored onboarding run (${f})`, Object.entries(S.txs ?? {}).map(([k, h]) => [h, `sponsor run: ${k}`])]);
}
for (const [dir, re] of [['e2e', /^(flow-d-|qorex-|hybrid-[acd]-).*\.json$/], ['.', /^oldkey-drain-.*\.json$/]]) {
  for (const f of fs.readdirSync(path.join(ev, dir)).filter((f) => re.test(f)).sort()) {
    const J = JSON.parse(fs.readFileSync(path.join(ev, dir, f), 'utf8'));
    evidenceSets.push([`builder run (${f})`, Object.entries(J.txs ?? {}).map(([k, h]) => [h, `${f.replace(/-2026.*$/, '')}: ${k}`])]);
  }
}
// ---- 9. hybrid relays: MsgCrossVMCall into a v4 router, code 0, pqc_hybrid_verify = verified ----
const routers = new Set(Object.values(v4.instances).map((i) => i.router.address.toLowerCase()));
// v3 bind/claim are relayed the same way, into the v3 PocketDrop (contracts/deployments/diana.json)
for (const c of Object.values(readJson('contracts', 'deployments', 'diana.json').contracts)) routers.add(String(c.address).toLowerCase());
let hybridN = 0;
for (const f of fs.readdirSync(path.join(ev, 'e2e')).filter((f) => /^hybrid-relay-.*\.json$/.test(f)).sort()) {
  const H = JSON.parse(fs.readFileSync(path.join(ev, 'e2e', f), 'utf8'));
  section(`hybrid relays (${f})`);
  await inBatches(H.txs, async (row) => {
    cosmosTxs++; hybridN++; seenHash.add(row.hash.toLowerCase());
    try {
      const t = (await retry(async () => {
        const r = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${row.hash}`, { headers: { 'user-agent': 'curl/8' } });
        if (!r.ok) throw new Error(`REST ${r.status}`);
        return r.json();
      })).tx_response;
      const m = (t.tx?.body?.messages ?? []).find((x) => x['@type'] === '/qorechain.crossvm.v1.MsgCrossVMCall');
      const hy = (t.events ?? []).filter((e) => e.type === 'pqc_hybrid_verify').flatMap((e) => e.attributes).find((a) => a.key === 'status')?.value;
      check(t.code === (row.expectCode ?? 0) && !!m && routers.has(String(m.target_contract).toLowerCase()) && m.sender === H.relayer && hy === 'verified' && String(t.height) === String(row.height),
        `hybrid ${row.hash.slice(0, 12)}… code ${t.code}, ${m ? 'cross-VM call to ' + String(m.target_contract).slice(0, 10) + '…' : 'no MsgCrossVMCall'}, pqc_hybrid_verify ${hy ?? 'missing'}: ${row.memo.slice(0, 50)}`);
    } catch (e) { check(false, `hybrid ${row.hash.slice(0, 12)}… not readable (${e.message})`); }
  });
}
const closed = fs.readdirSync(path.join(ev, 'e2e')).filter((f) => /^hybrid-relay-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(ev, 'e2e', f), 'utf8'))).find((H) => H.windowClose);
if (closed) {
  await cosmosCheck(closed.windowClose.hash, 'relayer replaces its EVM window with a 10-block one (window close)', closed.windowClose.height); hybridN++;
  try {
    const w = await (await fetch(`${REST}/qorechain/pqc/v1/evm_window/${closed.relayer}`, { headers: { 'user-agent': 'curl/8' } })).json();
    check(w.live === false, `LIVE: relayer EVM window is ${w.live ? 'OPEN' : 'closed'} (expiry height ${w.expiry_height}), so an ECDSA-only relay cannot be sent`);
  } catch (e) { check(false, `relayer window not readable (${e.message})`); }
}
// the ML-DSA half of every relay is signed by an isolated function: the API says so, and both report the same PQ key
try {
  const h = await (await fetch(`${API}/api/health`)).json();
  const f = h.relay?.pqSignerFacts;
  check(h.relay?.pqSigner === 'isolated' && f?.reachable === true, `LIVE: /api/health relay.pqSigner = ${h.relay?.pqSigner}, signer ${f?.reachable ? 'reachable' : 'NOT reachable'}`);
  const SIGNER = process.env.PD_PQ_SIGNER_URL ?? 'https://pocketdrop-pqsigner.vercel.app/api/pq-sign';
  const g = await (await fetch(SIGNER)).json();
  check(!!g && g.relayer === f?.relayer && /^0x[0-9a-f]{64}$/.test(g.pqPublicKeyKeccak ?? '') && g.pqPublicKeyKeccak === f.pqPublicKeyKeccak,
    `LIVE: isolated signer ${SIGNER} signs for ${g?.relayer ?? '?'} with PQ key ${String(g?.pqPublicKeyKeccak).slice(0, 12)}…, the key the API expects`);
} catch (e) { check(false, `isolated signer not readable (${e.message})`); }
tally['hybrid relays'] = { evm: 0, cosmos: hybridN };
// 10. QoreSeal key (evidence/v4/qoreseal/deployer-kem.json) and relayer refills (evidence/v4/refill/refills.json)
try {
  section('QoreSeal ML-KEM-1024 key and relayer refills');
  b = { e: evmTxs, c: cosmosTxs };
  const K = JSON.parse(fs.readFileSync(path.join(ev, 'qoreseal', 'deployer-kem.json'), 'utf8'));
  await cosmosCheck(K.registerTx, `MsgRegisterKEMKey from ${K.account} (hybrid-signed)`);
  const t = (await (await fetch(`${REST}/cosmos/tx/v1beta1/txs/${K.registerTx}`, { headers: { 'user-agent': 'curl/8' } })).json()).tx_response;
  const m = (t?.tx?.body?.messages ?? []).find((x) => x['@type'] === '/qorechain.pqc.v1.MsgRegisterKEMKey');
  const hy = (t?.events ?? []).filter((e) => e.type === 'pqc_hybrid_verify').flatMap((e) => e.attributes).find((a) => a.key === 'status')?.value;
  check(!!m && m.sender === K.account && hy === 'verified', `MsgRegisterKEMKey sender ${m?.sender ?? '?'}, pqc_hybrid_verify ${hy ?? 'missing'}`);
  const kem = await (await fetch(`${REST}/qorechain/pqc/v1/kem/${K.account}`, { headers: { 'user-agent': 'curl/8' } })).json();
  const pk = kem?.key?.public_key ? Buffer.from(kem.key.public_key, 'base64') : null;
  const { createHash } = await import('node:crypto');
  const sha = pk ? createHash('sha256').update(pk).digest('hex') : null;
  check(kem?.found === true && pk?.length === 1568 && sha === K.registry.publicKeySha256, `LIVE: ${K.account} has an ML-KEM-1024 key on chain (${pk?.length ?? 0} bytes, sha256 ${String(sha).slice(0, 12)}… = recorded)`);
  const R = JSON.parse(fs.readFileSync(path.join(ev, 'refill', 'refills.json'), 'utf8'));
  for (const row of R.txs) await cosmosCheck(row.hash, `refill: ${row.step}`, null, row.expectCode ?? 0);
  mark('QoreSeal key and refills', b);
} catch (e) { check(false, `QoreSeal / refill evidence not readable (${e.message})`); }

// 11. "Relay it yourself" (evidence/v4/e2e/self-relay-*.json): each submitter opened its OWN hybrid-signed EVM window scoped
//     to the one v5 router (short expiry, 3 txs), the EVM txs came from that account to the router and succeeded, and the
//     window was closed afterwards (LIVE: closed now). Our relayer and API are not in any of these txs.
for (const f of fs.readdirSync(path.join(ev, 'e2e')).filter((f) => /^self-relay-.*\.json$/.test(f)).sort()) {
  section(`relay it yourself (${f})`);
  b = { e: evmTxs, c: cosmosTxs };
  const J = JSON.parse(fs.readFileSync(path.join(ev, 'e2e', f), 'utf8'));
  const router = String(J.router).toLowerCase();
  const read = async (h) => (await retry(async () => { const r = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${h}`, { headers: { 'user-agent': 'curl/8' } }); if (!r.ok) throw new Error(`REST ${r.status}`); return r.json(); })).tx_response;
  const cosmosOf = new Map();
  for (const row of J.rows.filter((r) => r.window)) {
    cosmosTxs++; seenHash.add(row.hash.toLowerCase());
    try {
      const t = await read(row.hash);
      const m = (t.tx?.body?.messages ?? []).find((x) => x['@type'] === '/qorechain.pqc.v1.MsgOpenEVMWindow');
      const hy = (t.events ?? []).filter((e) => e.type === 'pqc_hybrid_verify').flatMap((e) => e.attributes).find((a) => a.key === 'status')?.value;
      const scope = (m?.allowed_targets ?? []).map((a) => String(a).toLowerCase());
      check(t.code === 0 && !!m && scope.length === 1 && scope[0] === router && Number(m.blocks) <= 600 && Number(m.max_txs) <= 3 && hy === 'verified',
        `window ${row.hash.slice(0, 12)}… MsgOpenEVMWindow by ${m?.sender ?? '?'}: scope ${scope.join(',') || 'ANY'}, ${m?.blocks ?? '?'} blocks, ${m?.max_txs ?? '?'} txs, pqc_hybrid_verify ${hy ?? 'missing'}`);
      if (m) cosmosOf.set(row.step.split(' ')[0], m.sender);
    } catch (e) { check(false, `window ${row.hash.slice(0, 12)}… not readable (${e.message})`); }
  }
  for (const row of J.rows.filter((r) => r.lane === 'evm')) {
    evmTxs++; seenHash.add(row.hash.toLowerCase());
    try {
      const [tx, rc] = await Promise.all([rpc('eth_getTransactionByHash', [row.hash]), rpc('eth_getTransactionReceipt', [row.hash])]);
      const who = String(row.submitter).split(' ').pop().toLowerCase();
      check(!!tx && !!rc && rc.status === '0x1' && String(tx.to).toLowerCase() === router && String(tx.from).toLowerCase() === who,
        `tx ${row.hash.slice(0, 12)}… from ${String(tx?.from).slice(0, 10)}… (recorded ${row.submitter.split(' ')[0]}) to the router, ${rc?.status === '0x1' ? 'success' : 'NOT success'}: ${row.step.slice(0, 50)}`);
    } catch (e) { check(false, `tx ${row.hash.slice(0, 12)}… not readable (${e.message})`); }
  }
  for (const row of J.rows.filter((r) => r.lane === 'native' && !r.window)) await cosmosCheck(row.hash, row.step, row.height);
  for (const [who, addr] of cosmosOf) {
    try {
      const w = await (await fetch(`${REST}/qorechain/pqc/v1/evm_window/${addr}`, { headers: { 'user-agent': 'curl/8' } })).json();
      check(w.live === false, `LIVE: the ${who}'s window is ${w.live ? 'OPEN' : 'closed'} now`);
    } catch (e) { check(false, `${who} window not readable (${e.message})`); }
  }
  mark('relay it yourself', b);
}

// 12. measured delta (evidence/v4/e2e/delta-run-*.json): every Path A tx (create, bind, PoP registration, claim, first spend)
//     and every Path B direct transfer is on chain with code 0, and LIVE each Path B test account still holds the amount.
for (const f of fs.readdirSync(path.join(ev, 'e2e')).filter((f) => /^delta-run-.*\.json$/.test(f)).sort()) {
  section(`measured delta (${f})`);
  b = { e: evmTxs, c: cosmosTxs };
  const J = JSON.parse(fs.readFileSync(path.join(ev, 'e2e', f), 'utf8'));
  const rows = [...J.funding.map((x) => [x.hash, x.step]), ...J.pathA.flatMap((r) => Object.entries(r.txs).map(([k, h]) => [h, `${r.id} ${k}`])), ...J.pathB.map((r) => [r.txs.directSend, `${r.id} direct transfer`])];
  await inBatches(rows.filter(([h]) => !seenHash.has(h.toLowerCase())), ([h, l]) => (isEvmHash(h) ? receiptCheck(h, 'success', l) : cosmosCheck(h, l)));
  const want = BigInt(Math.round(Number(J.amountQor) * 1e6)) * 10n ** 12n;
  for (const r of J.pathB) {
    try { const bal = BigInt(await rpc('eth_getBalance', [r.account, 'latest'])); check(bal >= want && r.spent === false, `LIVE: ${r.id} ${r.account.slice(0, 10)}… still holds ${Number(bal) / 1e18} QOR (spend refused)`); }
    catch (e) { check(false, `${r.id} balance not readable (${e.message})`); }
  }
  mark('measured delta', b);
}

// 13. intercepted Confirmed link (evidence/v4/e2e/intercept-confirmed-v5.json): the interceptor's bind succeeded, both of
//     its claims (before and after the sender's cancel) were mined and REVERTED, sent from its own account to the router
//     inside a window scoped to that router; the cancel succeeded.
{
  const f = path.join(ev, 'e2e', 'intercept-confirmed-v5.json');
  if (fs.existsSync(f)) {
    section('intercepted Confirmed link (intercept-confirmed-v5.json)');
    b = { e: evmTxs, c: cosmosTxs };
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    const router = String(J.router).toLowerCase();
    for (const r of J.rows.filter((x) => x.hash)) {
      if (r.lane !== 'evm') { await cosmosCheck(r.hash, r.step); continue; }
      evmTxs++; seenHash.add(r.hash.toLowerCase());
      try {
        const [tx, rc] = await Promise.all([rpc('eth_getTransactionByHash', [r.hash]), rpc('eth_getTransactionReceipt', [r.hash])]);
        check(!!rc && rc.status === '0x0' && String(tx.to).toLowerCase() === router && String(tx.from).toLowerCase() === String(r.submitter).toLowerCase(),
          `tx ${r.hash.slice(0, 12)}… from the interceptor to the router is ${rc?.status === '0x0' ? 'reverted' : 'NOT reverted'} (recorded ${r.decodedError}): ${r.step.slice(0, 50)}`);
      } catch (e) { check(false, `tx ${r.hash.slice(0, 12)}… not readable (${e.message})`); }
    }
    const w = J.rows.find((x) => x.window)?.window;
    check(!!w && w.allowedTargets?.length === 1 && String(w.allowedTargets[0]).toLowerCase() === router && w.pqcHybridVerify === 'verified', `interceptor window scoped to the router only, pqc_hybrid_verify ${w?.pqcHybridVerify}`);
    mark('intercepted link', b);
  }
}

// 14. intercepted text message on v5.2 (evidence/v4/e2e/intercept-sms-v52.json): every recorded EVM tx has the recorded
//     status (the interceptor's two claims REVERTED, everything else succeeded) and goes to the v5.2 router (or funds the
//     sender Pocket); the native txs have code 0; LIVE the intercepted link is Cancelled (5) and the re-sent one Claimed (4).
{
  const f = path.join(ev, 'e2e', 'intercept-sms-v52.json');
  if (fs.existsSync(f)) {
    section('intercepted text message, v5.2 (intercept-sms-v52.json)');
    b = { e: evmTxs, c: cosmosTxs };
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    const router = String(J.router).toLowerCase();
    for (const r of J.rows.filter((x) => x.hash)) {
      if (r.lane !== 'evm') { await cosmosCheck(r.hash, r.step); continue; }
      await receiptCheck(r.hash, r.expect, r.step);
      const tx = await rpc('eth_getTransactionByHash', [r.hash]).catch(() => null);
      const to = String(tx?.to).toLowerCase();
      check(to === router || to === String(J.senderPocket).toLowerCase(), `tx ${r.hash.slice(0, 12)}… goes to ${to === router ? 'the v5.2 router' : to === String(J.senderPocket).toLowerCase() ? 'the sender Pocket (funding)' : to}`);
    }
    const st = async (id) => Number(BigInt('0x' + (await rpc('eth_call', [{ to: J.drop, data: selector('getLink(uint256)') + BigInt(id).toString(16).padStart(64, '0') }, 'latest'])).slice(2 + 64 * 2, 2 + 64 * 3)));
    try {
      check(await st(J.links.intercepted.id) === 5, `LIVE: intercepted link ${J.links.intercepted.app} is Cancelled`);
      check(await st(J.links.delivered.id) === 4, `LIVE: re-sent link ${J.links.delivered.app} is Claimed by the friend`);
    } catch (e) { check(false, `link state not readable (${e.message})`); }
    mark('intercepted text message', b);
  }
}

// 15. real phone + real SMS on v5.2 (evidence/v4/e2e/real-phone-sms-v52.json, BUILDER-RUN): every native tx has code 0 and
//     the recorded height; LIVE link s16 is Claimed (4).
{
  const f = path.join(ev, 'e2e', 'real-phone-sms-v52.json');
  if (fs.existsSync(f)) {
    section('real phone + real SMS, v5.2 (real-phone-sms-v52.json)');
    b = { e: evmTxs, c: cosmosTxs };
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const r of J.rows) await cosmosCheck(r.hash, r.step, r.height);
    try {
      const st = Number(BigInt('0x' + (await rpc('eth_call', [{ to: J.drop, data: selector('getLink(uint256)') + BigInt(J.link.id).toString(16).padStart(64, '0') }, 'latest'])).slice(2 + 64 * 2, 2 + 64 * 3)));
      check(st === 4, `LIVE: link ${J.link.app} is Claimed`);
    } catch (e) { check(false, `link state not readable (${e.message})`); }
    mark('real phone + real SMS', b);
  }
}

// 16. Ask by link (evidence/v4/e2e/ask-by-link-v52.json, BUILDER-RUN; contracts-v4/deployments/diana.json `ask`): the
//     PocketRequest contract has the recorded runtime and points at the v5.2 prod factory; every hybrid relay (ask, pay,
//     cancel) is a MsgCrossVMCall into the v5.2 router with code 0 and pqc_hybrid_verify = verified; every refusal is a
//     mined EVM tx to PocketRequest with status 0; LIVE request #1 is Paid, #2 Cancelled and #3 refuses payment (Expired).
{
  const f = path.join(ev, 'e2e', 'ask-by-link-v52.json');
  if (fs.existsSync(f)) {
    section('Ask by link, PocketRequest on v5.2 (ask-by-link-v52.json)');
    b = { e: evmTxs, c: cosmosTxs };
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    const D = readJson('contracts-v4', 'deployments', 'diana.json').ask.prod;
    const code = await rpc('eth_getCode', [D.address, 'latest']);
    check(!!code && eq(keccak256(hexToBytes(code)), D.runtimeCodeKeccak), `PocketRequest ${D.address.slice(0, 10)}… runtime keccak256 equals the recorded ${D.runtimeCodeKeccak.slice(0, 12)}…`);
    check(eq(asAddress(await call(D.address, 'factory()')), v4.instances.prod.factory.address), 'PocketRequest.factory() == the v5.2 production factory (additive: no v5.2 contract changed)');
    const router = String(J.router).toLowerCase();
    for (const r of J.rows.filter((x) => x.hash)) {
      if (r.lane === 'evm') {
        await receiptCheck(r.hash, r.expect ?? r.status, r.step);
        if (r.expect === 'reverted') {
          const tx = await rpc('eth_getTransactionByHash', [r.hash]).catch(() => null);
          check(eq(tx?.to, D.address), `refusal ${r.hash.slice(0, 12)}… was sent to PocketRequest`);
        }
      } else if (r.lane === 'hybrid') {
        cosmosTxs++; seenHash.add(r.hash.toLowerCase());
        try {
          const t = (await retry(async () => {
            const x = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${r.hash}`, { headers: { 'user-agent': 'curl/8' } });
            if (!x.ok) throw new Error(`REST ${x.status}`);
            return x.json();
          })).tx_response;
          const m = (t.tx?.body?.messages ?? []).find((x) => x['@type'] === '/qorechain.crossvm.v1.MsgCrossVMCall');
          const hy = (t.events ?? []).filter((e) => e.type === 'pqc_hybrid_verify').flatMap((e) => e.attributes).find((a) => a.key === 'status')?.value;
          check(t.code === 0 && !!m && String(m.target_contract).toLowerCase() === router && hy === 'verified',
            `hybrid ${r.hash.slice(0, 12)}… code ${t.code}, ${m ? 'cross-VM call to the v5.2 router' : 'no MsgCrossVMCall'}, pqc_hybrid_verify ${hy ?? 'missing'}: ${r.step.slice(0, 50)}`);
        } catch (e) { check(false, `hybrid ${r.hash.slice(0, 12)}… not readable (${e.message})`); }
      } else {
        await cosmosCheck(r.hash, r.step);
      }
    }
    const word = (hex, i) => BigInt('0x' + hex.slice(2 + 64 * i, 2 + 64 * (i + 1)));
    const req = async (id) => rpc('eth_call', [{ to: D.address, data: selector('getRequest(uint256)') + BigInt(id).toString(16).padStart(64, '0') }, 'latest']);
    try {
      check(Number(word(await req(J.requests.paid.id), 2)) === 2, `LIVE: request #${J.requests.paid.id} is Paid`);
      check(Number(word(await req(J.requests.cancelled.id), 2)) === 3, `LIVE: request #${J.requests.cancelled.id} is Cancelled`);
      const ps = await rpc('eth_call', [{ to: D.address, data: selector('payStatus(uint256)') + BigInt(J.requests.expired.id).toString(16).padStart(64, '0') }, 'latest']);
      check(Number(word(ps, 0)) === 2, `LIVE: request #${J.requests.expired.id} refuses payment (payStatus Expired)`);
    } catch (e) { check(false, `request state not readable (${e.message})`); }
    mark('Ask by link', b);
  }
}

// 17. outside Confirmed claims on v5.2 (docs/evidence/outside-confirmed-v52.json; s20 and s21 from the builder, s24 the first
//     outside-to-outside transfer, also checked to come from the outside sender's Pocket): every native tx has code 0 and the
//     recorded height; LIVE each link is Claimed (4) and bound to the recorded key hash (the 4 words come from it). The
//     payTo balance is not re-checked: it is the claimer's money to spend.
{
  const f = path.join(repo, 'docs', 'evidence', 'outside-confirmed-v52.json');
  if (fs.existsSync(f)) {
    section('outside Confirmed claims, v5.2 (docs/evidence/outside-confirmed-v52.json)');
    b = { e: evmTxs, c: cosmosTxs };
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const l of J.links) {
      for (const r of l.rows) { seenHash.add(r.hash.toLowerCase()); await cosmosCheck(r.hash, `${l.app}: ${r.step}`, r.height); }
      try {
        const g = await rpc('eth_call', [{ to: J.drop, data: selector('getLink(uint256)') + BigInt(l.id).toString(16).padStart(64, '0') }, 'latest']);
        check(Number(BigInt('0x' + g.slice(2 + 64 * 2, 2 + 64 * 3))) === 4, `LIVE: link ${l.app} is Claimed`);
        check(g.toLowerCase().includes(l.recipientKeyHash.slice(2).toLowerCase()), `LIVE: link ${l.app} is bound to the recorded key hash ${l.recipientKeyHash.slice(0, 12)}…`);
        if (l.senderPocket) check(eq(asAddress('0x' + g.slice(2, 66)), l.senderPocket), `LIVE: link ${l.app} was sent by the ${l.sender ?? ''} Pocket ${l.senderPocket.slice(0, 10)}…`);
      } catch (e) { check(false, `link ${l.app} not readable (${e.message})`); }
    }
    mark('outside Confirmed claims', b);
  }
}

// 18. key rotation vs the Pocket key pin (docs/evidence/rotation-pin-v52.json): the owner account rotated its x/pqc key
//     A -> B with MsgRotatePQCKey; spends signed with B and with A were both refused by the Pocket, which pinned A. Each
//     native tx has code 0 at its height; each EVM tx has its recorded status, and each refused one, replayed at the block
//     before it was included, reverts with the recorded error. LIVE: the registry holds B, and the Pocket pins A (or B
//     once the guardians' recovery is finalized, possible from the recorded recoveryAt).
{
  const f = path.join(repo, 'docs', 'evidence', 'rotation-pin-v52.json');
  if (fs.existsSync(f)) {
    section('key rotation vs the Pocket key pin, v5.2 (docs/evidence/rotation-pin-v52.json)');
    b = { e: evmTxs, c: cosmosTxs };
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const s of J.steps.filter((x) => x.hash)) {
      if (s.lane === 'native') { await cosmosCheck(s.hash, `${s.id} ${s.step}`, s.height); continue; }
      await receiptCheck(s.hash, s.status === 'success' ? 'success' : 'reverted', `${s.id} ${s.step}`);
      if (s.status === 'success') continue;
      try {
        const tx = await rpc('eth_getTransactionByHash', [s.hash]);
        const at = '0x' + (BigInt(s.block) - 1n).toString(16);
        const res = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'curl/8' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rid, method: 'eth_call', params: [{ from: tx.from, to: tx.to, data: tx.input }, at] }) });
        const j = await res.json();
        check(String(j.error?.data ?? '').startsWith(selector(`${s.onChain}()`)), `${s.id} replayed at block ${BigInt(at)} reverts ${s.onChain}`);
      } catch (e) { check(false, `${s.id} replay not readable (${e.message})`); }
    }
    try {
      const ks = await rpc('eth_call', [{ to: '0x0000000000000000000000000000000000000a02', data: selector('pqcKeyStatus(address)') + J.owner.slice(2).toLowerCase().padStart(64, '0') }, 'latest']);
      const w = (i) => ks.slice(2 + 64 * i, 2 + 64 * (i + 1));
      const off = Number(BigInt('0x' + w(2))) / 32; const len = Number(BigInt('0x' + w(off)));
      const pk = '0x' + ks.slice(2 + 64 * (off + 1), 2 + 64 * (off + 1) + len * 2);
      check(eq(keccak256(hexToBytes(pk)), J.keyHashB), `LIVE: pqcKeyStatus(owner) holds the rotated key B ${J.keyHashB.slice(0, 12)}…`);
      const pin = await call(J.pocket, 'ownerKeyHash()');
      check(eq(pin, J.keyHashA) || eq(pin, J.keyHashB), `LIVE: the Pocket pins ${eq(pin, J.keyHashA) ? 'key A (recovery not finalized)' : 'key B (guardians\' recovery finalized)'}, not whatever the registry says`);
    } catch (e) { check(false, `rotation live state not readable (${e.message})`); }
    mark('key rotation vs Pocket pin', b);
  }
}

// 19. open builder-run test links (docs/evidence/open-test-links-2026-12-02.json): each listed link is either still
//     still Open (1; past its expiry it is refundable by anyone, which nobody is obliged to do) or Refunded (6) after
//     its expiry; the recorded amount, expiry and sender Pocket match getLink. Claimed, cancelled or bound fails.
{
  const f = path.join(repo, 'docs', 'evidence', 'open-test-links-2026-12-02.json');
  if (fs.existsSync(f)) {
    section('open builder-run test links, v5.2 (docs/evidence/open-test-links-2026-12-02.json)');
    b = { e: evmTxs, c: cosmosTxs };
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    try {
      const now = Number(BigInt((await rpc('eth_getBlockByNumber', ['latest', false])).timestamp));
      for (const l of J.links) {
        const g = await rpc('eth_call', [{ to: J.drop, data: selector('getLink(uint256)') + BigInt(l.id).toString(16).padStart(64, '0') }, 'latest']);
        const w = (i) => BigInt('0x' + g.slice(2 + 64 * i, 2 + 64 * (i + 1)));
        const state = Number(w(2)), expiry = Number(w(4));
        const expUtc = new Date(expiry * 1000).toISOString().replace('.000Z', 'Z');
        check(eq(asAddress('0x' + g.slice(2, 66)), l.senderPocket) && expUtc === l.expiryUtc && w(5) === BigInt(Math.round(Number(l.amountQor) * 1e6)) * 10n ** 12n,
          `LIVE: link ${l.id} sender Pocket, expiry ${l.expiryUtc} and ${l.amountQor} QOR match the record`);
        const ok = state === 1 || (state === 6 && now >= expiry);
        const what = state === 1 ? (now < expiry ? 'Open, before its expiry' : 'Open, past its expiry (refundable by anyone)') : state === 6 ? 'Refunded after its expiry' : `in state ${state}`;
        check(ok, `LIVE: link ${l.id} is ${what}`);
      }
    } catch (e) { check(false, `open test links not readable (${e.message})`); }
    mark('open builder-run test links', b);
  }
}

evidenceSets.push(['spend ledger (evidence/v4/spend.json)', JSON.parse(fs.readFileSync(path.join(ev, 'spend.json'), 'utf8')).entries.map((e) => [e.hash, `spend: ${e.note}`])]);
for (const [name, list] of evidenceSets) {
  section(name);
  b = { e: evmTxs, c: cosmosTxs };
  const fresh = list.filter(([h]) => (isEvmHash(h) || isCosmosHash(h)) && !seenHash.has(h.toLowerCase()) && (seenHash.add(h.toLowerCase()), true));
  await inBatches(fresh.filter(([h]) => isEvmHash(h)), ([h, l]) => receiptCheck(h, 'success', l));
  await inBatches(fresh.filter(([h]) => isCosmosHash(h)), ([h, l]) => cosmosCheck(h, l));
  console.log(`(${list.length - fresh.length} entries already checked above or not a tx hash)`);
  mark(name.split(' (')[0], b);
}

// ---- v5.2 escrow from contract state, and the QoreX-app claim ----
{
  section('v5.2 escrow held by PocketDrop, recomputed from getLink state (no events, no API)');
  const drop = v4.instances.prod.drop.address;
  const word = (hex, k) => '0x' + hex.slice(2 + 64 * k, 2 + 64 * (k + 1));
  const link = async (id, at = 'latest') => { const r = await rpc('eth_call', [{ to: drop, data: selector('getLink(uint256)') + BigInt(id).toString(16).padStart(64, '0') }, at]); return { sender: asAddress(word(r, 0)), state: Number(word(r, 2)), dripPaid: BigInt(word(r, 3)) === 1n, amount: BigInt(word(r, 5)), drip: BigInt(word(r, 6)), fee: BigInt(word(r, 8)), payTo: asAddress(word(r, 10)) }; };
  // getLink of an unused id returns zeros; stop after 3 empty ids in a row
  const readLinks = async (at = 'latest') => { const out = []; for (let id = 1, empty = 0; empty < 3; id++) { const l = await link(id, at); if (/^0x0{40}$/.test(l.sender)) empty++; else { empty = 0; out.push({ id, ...l }); } } return out; };
  // Open (1), Bound (2), Confirmed (3) still hold their amount, plus drip and fee until the first bind pays them
  const heldOf = (ls) => ls.filter((l) => l.state >= 1 && l.state <= 3).reduce((n, l) => n + l.amount + (l.dripPaid ? 0n : l.drip + l.fee), 0n);
  // One pinned block for the links and the balance, so a transaction in between cannot make them disagree.
  const pin = await rpc('eth_blockNumber', []);
  const links = await readLinks(pin);
  const held = heldOf(links);
  const bal = BigInt(await rpc('eth_getBalance', [drop, pin]));
  const q = (w) => (Number(w / 10n ** 14n) / 1e4).toString();
  check(bal === held, `PocketDrop ${drop.slice(0, 10)}… balance ${q(bal)} QOR equals what its ${links.length} links still owe: amount of every Open, Bound or Confirmed link, plus drip and fee before the first bind (${q(held)} QOR)`);
  let api = null;
  try { api = await retry(async () => { const r = await fetch(`${API}/api/stats`); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }, 3); } catch (e) { console.log(`note: /api/stats not reachable (${e.message}); its summary is not compared`); }
  if (api) {
    // The API (and the edge copy in front of it) answers for the block it read, not for now: a link made since then would make
    // "latest" differ for a reason that is not a bug. So the comparison reads the contract at the API's own head block (every
    // check stays exact; only the block is the API's).
    const at = /^\d+$/.test(String(api.summary?.headBlock ?? '')) ? '0x' + BigInt(api.summary.headBlock).toString(16) : pin;
    const linksAt = at === pin ? links : await readLinks(at);
    const heldAt = at === pin ? held : heldOf(linksAt);
    check(api.summary?.escrow?.links?.heldNow === q(heldAt) && api.summary?.escrow?.links?.reconciles === true && api.summary?.links?.created === linksAt.length, `/api/stats summary agrees at its head block ${at === pin ? '(pinned block)' : api.summary.headBlock}: heldNow ${api.summary?.escrow?.links?.heldNow} QOR, reconciles ${api.summary?.escrow?.links?.reconciles}, ${api.summary?.links?.created} links (summed from events there, from state here: ${q(heldAt)} QOR, ${linksAt.length} links)`);
  }
  const qx = readJson('backend', 'config', 'qorex-claims.json').claims;
  for (const c of qx) { const l = await link(c.linkId); check(l.state === 4 && eq(l.payTo, c.payTo), `QoreX-app claim, link ${c.linkId}: state Claimed and paid to the recorded QoreX wallet ${c.payTo.slice(0, 10)}…`); }
}

// ---- second node: the same answers from a different machine ----
if (RPC2 !== 'off') {
  section(`Second Diana node (${RPC2}: separate machine and network path, same operator)`);
  const rpc2 = (method, params) => retry(() => rpc1(method, params, RPC2));
  try {
    check(Number(await rpc2('eth_chainId', [])) === 9800, 'second node answers chain id 9800');
    for (const env of ['prod', 'lab']) for (const k of ['router', 'factory', 'vaultImpl', 'drop', 'pool']) {
      const i = v4.instances[env]; const code = await rpc2('eth_getCode', [i[k].address, 'latest']);
      check(!!code && eq(keccak256(hexToBytes(code)), i[k].codeKeccak), `second node: v5.2 ${env}.${k} runtime keccak256 equals the recorded ${i[k].codeKeccak.slice(0, 12)}…`);
    }
    const all = [...seenReceipts.entries()]; const bad = [];
    await inBatches(all, async ([h, r]) => {
      const rc = await rpc2('eth_getTransactionReceipt', [h]).catch(() => null);
      if (!rc || rc.status !== r.status || rc.blockNumber !== r.block) bad.push(h);
    });
    // a busy public node can drop a few of ~400 parallel reads: ask again one at a time before calling a receipt different
    // (CI runners get throttled by the public node: back off 1, 2, 4 s per receipt.) A receipt the second node answers
    // with another status or block is a mismatch and fails. One it still does not answer after the back-off is counted
    // as unread, not as equal: up to 2% unread passes (and is printed), more fails.
    const unread = [];
    for (const h of bad.splice(0)) {
      const r = seenReceipts.get(h);
      let rc = null;
      for (let k = 0; k < 4; k++) {
        await new Promise((res) => setTimeout(res, 1000 * 2 ** Math.min(k, 2)));
        rc = await rpc2('eth_getTransactionReceipt', [h]).catch(() => null);
        if (rc) break;
      }
      if (!rc) unread.push(h);
      else if (rc.status !== r.status || rc.blockNumber !== r.block) bad.push(h);
    }
    const short = (xs) => xs.slice(0, 5).map((h) => h.slice(0, 12)).join(', ');
    check(bad.length === 0 && unread.length <= Math.floor(all.length * 0.02), `second node: ${all.length - bad.length - unread.length} of ${all.length} EVM receipts above have the same status and block on both nodes${bad.length ? ` (differ: ${short(bad)})` : ''}${unread.length ? `; ${unread.length} not answered by the second node after back-off (${short(unread)})` : ''}`);
  } catch (e) { check(false, `second node not readable (${e.message})`); }
}

console.log('\nper source (unique hashes):');
for (const [k, v] of Object.entries(tally)) console.log(`  ${k.padEnd(28)} ${String(v.evm).padStart(4)} EVM  ${String(v.cosmos).padStart(3)} Cosmos`);
console.log(`\n${pass} passed, ${fail} failed. ${evmTxs} EVM transactions and ${cosmosTxs} Cosmos transactions checked against the chain.`);
process.exit(fail ? 1 : 0);
