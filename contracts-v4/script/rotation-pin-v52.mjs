// Key rotation meets the Pocket's key pin (QoreChain Diana TESTNET, EVM 9800, v5.2 PRODUCTION contracts, builder-run
// test accounts).
//   QORE_ENV_FILE=<.env with the main test wallet seed> QORE_SECRET_FILE=<new json for this run's test keys> \
//     node script/rotation-pin-v52.mjs
// Question: QoreChain lets an account replace its ML-DSA-87 key (MsgRotatePQCKey, signed by the old AND the new key).
// Whoever controls the account's key can do that, including someone who stole it. Does a rotation move the money in
// the account's Pocket? It must not: the Pocket pins keccak256 of the owner key at deployment and every intent is
// checked against both the chain's registry (pqcKeyStatus, 0x0A02) and that pin, so after a rotation neither the new
// key nor the retired one can spend. Only the guardians can re-pin, and only after the 48 h recovery delay.
// Steps (every one is a Diana transaction, recorded with its hash, height and outcome):
//   N1 main test wallet funds the owner account, two guardian accounts and the owner's Pocket address (one hybrid tx)
//   N2-N4 owner and both guardians register their ML-DSA-87 keys with proof of possession
//   N5 owner opens its own EVM window, hybrid-signed, scoped to the v5.2 PocketRouter only
//   E1 control: the owner deploys its Pocket (2 guardians, threshold 2) and spends 0.01 QOR with key A: accepted
//   N6 owner rotates its x/pqc key A -> B (MsgRotatePQCKey, both keys sign; the tx is hybrid-signed with A)
//   N6b the rotation also ends the account's EVM window; the owner opens a new one, hybrid-signed with B
//   E2 spend signed with the NEW key B: reverts BadSignature, although pqcVerify (0x0A01) accepts that signature under
//      B and pqcKeyStatus reports B: the Pocket's key check fails on the pin (keccak256(B) != pinned A)
//   E3 spend signed with the RETIRED key A: reverts BadSignature, although pqcVerify accepts it under A: the chain's
//      registry no longer holds A
//   E4 both guardians propose recovery to the same account with key B: accepted, finalizable only after 48 h
//   N7 owner closes its window (hybrid-signed with B)
// Each EVM step is first predicted with eth_call; the run stops if the chain answers differently.
// Test keys go only to QORE_SECRET_FILE (mode 600). Public results: ../docs/evidence/rotation-pin-v52.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { mldsa } from '@qorechain/pqc';
import { openEvmWindowMsg, closeEvmWindowMsg, evmToQor, bank, rotatePqcKeyMsg, rotationSignBytes, unifiedAccountFromSeed } from '@qorechain/sdk';
import { evmWindowCost } from '@qorechain/evm';
import { keccak256, toHex, parseEther, encodeFunctionData, decodeErrorResult, formatEther, getAddress, parseAbi } from 'viem';
import { loadMain, Evm, pub, cosmosTx, registerWithPoP, keyStatus, gasPrice, readDeployments, EXPL, REST, sleep, HERE, net } from './lib.mjs';
import { ACT, params, intentDigest, pqMessage } from './fixtures-lib.mjs';

if (net.chainId !== 'qorechain-diana') throw new Error('testnet only');
const SECRET = process.env.QORE_SECRET_FILE;
if (!SECRET) throw new Error('set QORE_SECRET_FILE to a new file for this run\'s test keys');
const C4 = path.resolve(HERE, '..');
const abi = (n) => JSON.parse(fs.readFileSync(path.join(C4, 'abi', `${n}.json`), 'utf8')).abi;
const A = { vault: abi('PocketVault'), factory: abi('PocketFactory'), router: abi('PocketRouter') };
const ERRORS = [...A.vault, ...A.router, ...A.factory, ...parseAbi(['error KeyUnavailable()', 'error NotRegistered()', 'error UnsupportedAlgo()', 'error PossessionNotProven()', 'error KeyMismatch()', 'error BadKeyLength()'])];
const P = readDeployments().v5_2.prod;
const ROUTER = getAddress(P.router.address);
const OUT = path.resolve(C4, '..', 'docs', 'evidence', 'rotation-pin-v52.json');
const u8 = (h) => Uint8Array.from(Buffer.from(String(h).replace(/^0x/, ''), 'hex'));
const hx = (u) => toHex(u);
const read = (address, a, functionName, args = []) => pub.readContract({ address, abi: a, functionName, args });
const chainTs = async () => BigInt((await pub.getBlock()).timestamp);

// ---- keys (resumable) ----
const sec = fs.existsSync(SECRET) ? JSON.parse(fs.readFileSync(SECRET, 'utf8')) : {};
const r32 = () => crypto.randomBytes(32).toString('hex');
sec.owner ??= { secp: r32(), pqA: r32(), pqB: r32() };
sec.g1 ??= { secp: r32(), pq: r32() };
sec.g2 ??= { secp: r32(), pq: r32() };
sec.salt ??= '0x' + r32();
sec.progress ??= {};
const saveSec = () => { fs.mkdirSync(path.dirname(SECRET), { recursive: true }); fs.writeFileSync(SECRET, JSON.stringify(sec, null, 1), { mode: 0o600 }); fs.chmodSync(SECRET, 0o600); };
saveSec();
const acct = (secp, pq) => unifiedAccountFromSeed(u8(secp), { pqcSecret: u8(pq) });
const OA = await acct(sec.owner.secp, sec.owner.pqA); // owner with key A
const OB = await acct(sec.owner.secp, sec.owner.pqB); // same account (same secp key), key B
const G1 = await acct(sec.g1.secp, sec.g1.pq), G2 = await acct(sec.g2.secp, sec.g2.pq);
if (OA.evm !== OB.evm) throw new Error('owner address must not depend on the PQ key');
const main = await loadMain();
const LIMIT = parseEther('0.05');
const guardians = [G1.evm, G2.evm].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1));
const cfg = [OA.evm, guardians, 2, LIMIT, sec.salt];
const POCKET = getAddress(await read(P.factory.address, A.factory, 'predict', cfg));
const keyHashA = keccak256(hx(OA.pqc.publicKey)), keyHashB = keccak256(hx(OB.pqc.publicKey));

// ---- evidence ----
const run = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
const ev = run && run.pocket === POCKET ? run : {
  what: 'Key rotation meets the Pocket key pin, on the v5.2 production contracts. After the owner account rotates its ML-DSA-87 key on x/pqc (MsgRotatePQCKey), neither the new key nor the retired one can spend from the Pocket; only the guardians can re-pin it, after the 48 h recovery delay.',
  builderRun: 'All accounts are fresh test accounts created and funded for this run by the builder (main test wallet qor1326uun7dghxxnlhrr6nwne3z9s0p3w7a6frcus). Diana testnet; QOR has no value.',
  script: 'contracts-v4/script/rotation-pin-v52.mjs', instance: 'v5_2.prod', router: ROUTER, factory: getAddress(P.factory.address),
  owner: OA.evm, ownerCosmos: OA.cosmos, guardians, threshold: 2, dailyLimitQor: '0.05', pocket: POCKET, keyHashA, keyHashB,
  startedAt: new Date().toISOString(), steps: [],
};
const save = () => { fs.writeFileSync(OUT, JSON.stringify(ev, (k, v) => (typeof v === 'bigint' ? v.toString() : v), 2) + '\n'); };
save();
const done = (id) => ev.steps.some((s) => s.id === id);
const nativeRow = async (id, step, hash, extra = {}) => {
  await sleep(2500);
  const j = await (await fetch(`${REST}/cosmos/tx/v1beta1/txs/${hash}`)).json().catch(() => ({}));
  const tr = j.tx_response ?? {};
  const hy = (tr.events ?? []).find((e) => e.type === 'pqc_hybrid_verify');
  ev.steps.push({ id, step, lane: 'native', hash, url: EXPL + hash, rest: `${REST}/cosmos/tx/v1beta1/txs/${hash}`, height: tr.height, code: tr.code,
    pqcHybridVerify: hy ? (hy.attributes ?? []).map((a) => `${a.key}=${a.value}`).join(' ') : null, ...extra });
  save(); console.log('NATIVE', id, hash, 'code', tr.code);
  if (tr.code !== 0) throw new Error(`${id} failed with code ${tr.code}: ${tr.raw_log}`);
};
const decode = (e) => {
  const d = e?.walk?.((q) => typeof q?.data === 'string')?.data ?? e?.data;
  try { return decodeErrorResult({ abi: ERRORS, data: d }).errorName; } catch { return `undecoded ${String(e?.shortMessage ?? d).slice(0, 80)}`; }
};
const predict = async (from, data) => { try { await pub.call({ account: from, to: ROUTER, data }); return 'success'; } catch (e) { return decode(e); } };
const owner = new Evm(OA);
async function evmStep(id, step, data, expect) {
  const predicted = await predict(OA.evm, data);
  if (predicted !== expect) throw new Error(`${id}: eth_call says ${predicted}, expected ${expect}; nothing sent`);
  const gas = expect === 'success' ? ((await pub.estimateGas({ account: OA.evm, to: ROUTER, data })) * 13n) / 10n : 600_000n; // a reverted tx cannot be estimated; Diana charges at least half the limit
  const { hash, receipt } = await owner.send({ to: ROUTER, data, gas });
  let onChain = receipt.status === 'success' ? 'success' : 'reverted';
  if (onChain === 'reverted') {
    // re-run the exact call at the block before inclusion to name the error the chain returned
    try { await pub.call({ account: OA.evm, to: ROUTER, data, blockNumber: receipt.blockNumber - 1n }); } catch (e) { onChain = decode(e); }
  }
  ev.steps.push({ id, step, lane: 'evm', hash, url: EXPL + hash, block: String(receipt.blockNumber), status: receipt.status, predicted, onChain, gasUsed: String(receipt.gasUsed) });
  save(); console.log('EVM', id, hash, receipt.status, onChain);
  if (onChain !== expect) throw new Error(`${id}: chain answered ${onChain}, expected ${expect}`);
}
const send = (to, u) => bank.send({ fromAddress: main.cosmos, toAddress: to, amount: [{ denom: 'uqor', amount: String(u) }] });
const vcall = (fn, args) => encodeFunctionData({ abi: A.vault, functionName: fn, args });
const spendBy = async (key, amount, to) => {
  const nonce = (await pub.getCode({ address: POCKET })) ? await read(POCKET, A.vault, 'nonce') : 0n;
  const dl = (await chainTs()) + 3600n;
  const msg = pqMessage(intentDigest({ action: ACT.SPEND, vault: POCKET, nonce, deadline: dl, params: params.spend(to, amount), chainId: 9800n }));
  const sig = hx(mldsa.sign(key.secretKey, u8(msg)));
  return { data: vcall('spend', [to, amount, dl, sig]), sig, msg };
};
const PV = parseAbi(['function pqcVerify(bytes,bytes,bytes) view returns (bool)']);
/** Ask the chain's pqcVerify precompile directly whether `sig` is a valid ML-DSA-87 signature by `pk` over `msg`. */
const precompileVerify = async (pk, sig, msg) => {
  const r = await pub.call({ to: '0x0000000000000000000000000000000000000a01', data: encodeFunctionData({ abi: PV, functionName: 'pqcVerify', args: [hx(pk), sig, hx(u8(msg))] }) });
  return BigInt(r.data ?? '0x0') === 1n;
};
const SINK = main.evm; // spends go back to the main test wallet
const AMT = parseEther('0.01');

// N1
if (!done('N1')) {
  const r = await cosmosTx(main, 'hybrid', [send(OA.cosmos, 600_000), send(G1.cosmos, 100_000), send(G2.cosmos, 100_000), send(evmToQor(POCKET), 100_000)], { gas: '900000', fee: '120000' });
  await nativeRow('N1', 'main test wallet funds the owner (0.6 QOR), two guardians (0.1 QOR each) and the owner\'s Pocket address before it exists (0.1 QOR); one hybrid tx', r.transactionHash);
}
// N2-N4
for (const [id, who, a] of [['N2', 'owner registers key A', OA], ['N3', 'guardian 1 registers its key', G1], ['N4', 'guardian 2 registers its key', G2]]) {
  if (done(id)) continue;
  const ks = await keyStatus(a.evm);
  if (ks.registered && id !== 'N2') { ev.steps.push({ id, step: who, note: 'already registered' }); save(); continue; }
  const r = await registerWithPoP(a);
  if (r.skipped) { ev.steps.push({ id, step: who, note: 'already registered' }); save(); continue; }
  await nativeRow(id, `${who} (ML-DSA-87, proof of possession; classical-signed, as the chain requires for the first key)`, r.hash);
}
{ const ks = await keyStatus(OA.evm); if (!done('N6') && (!ks.registered || keccak256(ks.pubkey) !== keyHashA)) throw new Error('owner registry key is not A'); }
// N5
if (!done('N5')) {
  const gp = await gasPrice();
  const maxValue = evmWindowCost({ gas: 1_200_000n, maxFeePerGas: gp }) * 4n + 100_000n;
  const r = await cosmosTx(OA, 'hybrid', [openEvmWindowMsg({ sender: OA.cosmos, blocks: 1500, maxTxs: 4, maxValue, allowedTargets: [ROUTER] })], { gas: '800000', fee: '100000' });
  await nativeRow('N5', 'owner opens its own EVM window, hybrid-signed with key A, scoped to the v5.2 PocketRouter only (4 txs, 1,500 blocks)', r.transactionHash, { maxValueUqor: String(maxValue) });
}
// E1
if (!done('E1')) {
  const data = encodeFunctionData({ abi: A.router, functionName: 'deployAndRelay', args: [...cfg, (await spendBy(OA.pqc, AMT, SINK)).data] });
  await evmStep('E1', 'control: the owner deploys its Pocket (2 guardians, threshold 2, 0.05 QOR a day) and spends 0.01 QOR with key A', data, 'success');
  ev.pinnedKeyHash = await read(POCKET, A.vault, 'ownerKeyHash'); save();
  if (ev.pinnedKeyHash !== keyHashA) throw new Error('pin is not key A');
}
// N6
if (!done('N6')) {
  const txt = new TextEncoder().encode(rotationSignBytes(net.chainId, 1, OA.cosmos, OA.pqc.publicKey, OB.pqc.publicKey));
  const msg = rotatePqcKeyMsg({ sender: OA.cosmos, oldPublicKey: OA.pqc.publicKey, newPublicKey: OB.pqc.publicKey, oldSignature: mldsa.sign(OA.pqc.secretKey, txt), newSignature: mldsa.sign(OB.pqc.secretKey, txt) });
  const r = await cosmosTx(OA, 'hybrid', [msg], { gas: '900000', fee: '120000' });
  await nativeRow('N6', 'owner rotates its x/pqc key A -> B (MsgRotatePQCKey: both keys sign; the tx is hybrid-signed with A)', r.transactionHash);
  await sleep(2500);
}
{
  const ks = await keyStatus(OA.evm);
  ev.registryAfterRotation = { keyHash: keccak256(ks.pubkey), isB: keccak256(ks.pubkey) === keyHashB, possessionProven: ks.possessionProven };
  ev.pocketPinAfterRotation = await read(POCKET, A.vault, 'ownerKeyHash');
  save();
  if (!ev.registryAfterRotation.isB) throw new Error('registry did not move to B');
}
// The rotation also ends the account's EVM window (observed: the node then answers "no open EVM authorisation window").
if (!done('N6b')) {
  const w = await (await fetch(`${REST}/qorechain/pqc/v1/evm_window/${OA.cosmos}`)).json().catch(() => ({}));
  ev.windowAfterRotation = { live: !!w.live, raw: w.live === undefined ? w : undefined };
  save();
  if (!w.live) {
    const gp = await gasPrice();
    const maxValue = evmWindowCost({ gas: 1_200_000n, maxFeePerGas: gp }) * 3n + 100_000n;
    const r = await cosmosTx(OB, 'hybrid', [openEvmWindowMsg({ sender: OA.cosmos, blocks: 1500, maxTxs: 3, maxValue, allowedTargets: [ROUTER] })], { gas: '800000', fee: '100000' });
    await nativeRow('N6b', 'the rotation closed the window; the owner opens a new one, hybrid-signed with the new key B, router only (3 txs)', r.transactionHash, { maxValueUqor: String(maxValue) });
  }
}
const balBefore = await pub.getBalance({ address: POCKET });
ev.pocketBalanceBeforeRefusals = formatEther(balBefore); save();
// E2, E3
if (!done('N1b') && (await pub.getBalance({ address: OA.evm })) < parseEther('0.25')) {
  const r = await cosmosTx(main, 'hybrid', [send(OA.cosmos, 300_000)], { gas: '300000', fee: '60000' });
  await nativeRow('N1b', 'main test wallet tops up the owner account (0.3 QOR) for the remaining EVM gas', r.transactionHash);
}
for (const [id, label, key, pk] of [['E2', 'spend 0.01 QOR signed with the NEW key B (now the key the chain holds for this account)', OB.pqc, OB.pqc.publicKey], ['E3', 'spend 0.01 QOR signed with the RETIRED key A (the key the Pocket pinned)', OA.pqc, OA.pqc.publicKey]]) {
  if (done(id)) continue;
  const inner = await spendBy(key, AMT, SINK);
  const validSig = await precompileVerify(pk, inner.sig, inner.msg);
  if (!validSig) throw new Error(`${id}: the signature itself is not valid; the test would prove nothing`);
  await evmStep(id, label, encodeFunctionData({ abi: A.router, functionName: 'relay', args: [POCKET, inner.data] }), 'BadSignature');
  ev.steps[ev.steps.length - 1].signatureValidPerPqcVerify = true; save();
}
ev.pocketBalanceAfterRefusals = formatEther(await pub.getBalance({ address: POCKET })); save();
// E4
if (!done('E4')) {
  const dl = (await chainTs()) + 3600n;
  const d = await read(POCKET, A.vault, 'recoveryDigest', [OA.evm, keyHashB, dl]);
  const gk = { [G1.evm]: G1, [G2.evm]: G2 };
  const sigs = guardians.map((g) => hx(mldsa.sign(gk[g].pqc.secretKey, u8(pqMessage(d)))));
  await evmStep('E4', 'both guardians propose recovery to the same account with key B (ML-DSA-87 signatures); finalizable only after the 48 h delay', encodeFunctionData({ abi: A.router, functionName: 'relay', args: [POCKET, vcall('proposeRecovery', [OA.evm, keyHashB, dl, guardians, sigs])] }), 'success');
  const at = await read(POCKET, A.vault, 'recoveryAt');
  ev.recoveryAt = new Date(Number(at) * 1000).toISOString(); save();
}
// N7
if (!done('N7')) {
  const r = await cosmosTx(OB, 'hybrid', [closeEvmWindowMsg(OA.cosmos)], { gas: '400000', fee: '60000' });
  await nativeRow('N7', 'owner closes its window (hybrid-signed with the new key B)', r.transactionHash);
}
ev.finishedAt = new Date().toISOString();
save();
console.log(JSON.stringify({ pocket: POCKET, balanceBefore: ev.pocketBalanceBeforeRefusals, balanceAfter: ev.pocketBalanceAfterRefusals, recoveryAt: ev.recoveryAt }));
