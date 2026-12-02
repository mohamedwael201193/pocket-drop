// Ask by link, live end to end on QoreChain Diana TESTNET (EVM 9800, BUILDER-RUN), real ML-DSA-87 everywhere:
//   A  a fresh account (starts empty) registers its ML-DSA-87 key with proof of possession, then its v5.2 Pocket is
//      deployed AND asks for 0.2 QOR in one relay through the LIVE Pocket Drop relayer (/api/route, unchanged backend):
//      createDrop(PocketRequest, noteHash, 0x41, expiry, amount, 0, 0) signed by the asker's key
//   P  "Pay request #id": a second v5.2 Pocket (deployer-owned) pays it through the live relayer with ITS ML-DSA-87
//      intent over the request id and the amount: createDrop(PocketRequest, bytes32(id), 0x50, 0, amount, 0, amount)
//   C  a second request is cancelled by the asker's intent (cancelDrop -> cancel)
//   R  mined refusals, submitted by the deployer's EVM account (anyone can submit; status 0 is the proof):
//      R1 an account that is not a Pocket tries to ask (NotPocket); R2 wrong amount (BadAmount);
//      R3 the paid request paid again (PayRefused NotOpen); R4 the cancelled request paid (PayRefused NotOpen);
//      R5 a request paid after its expiry (PayRefused Expired)
// Results: frontend/evidence/v4/e2e/ask-by-link-v52.json (hashes, statuses, addresses; no secret) and stdout.
//   QORE_SECRET_FILE=<deployer json> QORE_ENV_FILE=<.env> node script/ask-e2e-v52.mjs
//   then: node script/close-deployer-window.mjs --record ../frontend/evidence/v4/e2e/ask-by-link-v52.json
import fs from 'node:fs';
import path from 'node:path';
import { mldsa } from '@qorechain/pqc';
import { keccak256, toHex, toBytes, parseEther, encodeFunctionData, formatEther, decodeErrorResult } from 'viem';
import { loadDeployer, Evm, pub, artifact, readDeployments, readSecrets, writeSecrets, newAccountRecord, registerWithPoP, keyStatus, fundFromMain, EXPL, sleep, ROOT } from './lib.mjs';
import { ACT, params, intentDigest, pqMessage } from './fixtures-lib.mjs';

const API = process.env.PD_API || 'https://pocket-drop-api.vercel.app';
const dep = readDeployments();
const P = dep.v5_2.prod;
const REQ = dep.ask.prod.address;
const A = { vault: artifact('PocketVault').abi, factory: artifact('PocketFactory').abi, router: artifact('PocketRouter').abi, req: artifact('PocketRequest').abi };
const OUT = path.join(ROOT, '..', 'frontend', 'evidence', 'v4', 'e2e', 'ask-by-link-v52.json');
const deployer = await loadDeployer();
const evm = new Evm(deployer);
const u8 = (h) => Uint8Array.from(Buffer.from(h.slice(2), 'hex'));
const sign = (key, digest) => toHex(mldsa.sign(key.secretKey, u8(pqMessage(digest))));
const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });
const hasCode = async (a) => ((await pub.getCode({ address: a })) ?? '0x') !== '0x';
const chainTs = async () => Number((await pub.getBlock()).timestamp);
const rows = [];
const run = { startedAt: new Date().toISOString(), label: 'BUILDER-RUN', network: 'QoreChain Diana testnet (EVM 9800)', requestContract: REQ, router: P.router.address, factory: P.factory.address, relayerApi: API, rows };
const save = () => fs.writeFileSync(OUT, JSON.stringify(run, null, 1) + '\n');
const log = (...a) => console.log(...a);

async function relayApi(step, body) {
  const r = await fetch(`${API}/api/route`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body, (k, v) => (typeof v === 'bigint' ? v.toString() : v)) });
  const j = await r.json();
  if (!j.ok) throw new Error(`${step}: relayer said ${r.status} ${JSON.stringify(j.error ?? j)}`);
  rows.push({ step, via: 'live relayer /api/route', hash: j.txHash, lane: j.lane, status: j.status, block: j.blockNumber, hybridVerified: j.hybridVerified ?? null, signature: j.signature, result: j.result ?? {} });
  save();
  log(`OK  ${step} ${j.lane} ${j.txHash}`);
  return j;
}
async function evmTx(step, to, data, value = 0n, expect = 'success', gas) {
  const g = gas ?? ((await pub.estimateGas({ account: evm.address, to, data, value })) * 13n) / 10n;
  const { hash, receipt } = await evm.send({ to, data, value, gas: g });
  rows.push({ step, via: 'deployer EVM account (any submitter)', hash, url: EXPL + hash, lane: 'evm', status: receipt.status, expect, block: String(receipt.blockNumber), gasUsed: String(receipt.gasUsed), valueQor: formatEther(value) });
  save();
  log(`${receipt.status === expect ? 'OK ' : 'BAD'} ${step} ${hash} ${receipt.status}`);
  if (receipt.status !== expect) throw new Error(`${step}: expected ${expect}, got ${receipt.status} ${hash}`);
  return receipt;
}
/** The decoded revert a refusal gives in eth_call (recorded next to the mined tx). */
async function why(to, data, value = 0n) {
  try { await pub.call({ account: evm.address, to, data, value }); return 'no revert'; } catch (e) {
    const raw = e?.cause?.data ?? e?.data ?? e?.cause?.cause?.data;
    if (typeof raw === 'string' && raw.startsWith('0x')) { try { const d = decodeErrorResult({ abi: A.req, data: raw }); return `${d.errorName}(${(d.args ?? []).map(String).join(', ')})`; } catch { /* fallthrough */ } }
    return (e.shortMessage ?? e.message).split('\n')[0];
  }
}
const info = (step, outcome) => { rows.push({ step, hash: null, status: 'info', outcome }); save(); log('INFO', step, outcome); };
const vcall = (fn, args) => encodeFunctionData({ abi: A.vault, functionName: fn, args });
const rcall = (fn, args) => encodeFunctionData({ abi: A.req, functionName: fn, args });
async function intent(key, pocket, action, p) {
  const nonce = (await hasCode(pocket)) ? await read(pocket, A.vault, 'nonce') : 0n;
  const dl = BigInt((await chainTs()) + 3600);
  return { dl, sig: sign(key, intentDigest({ action, vault: pocket, nonce, deadline: dl, params: p, chainId: 9800n })) };
}
const salt = () => keccak256(toHex(crypto.getRandomValues(new Uint8Array(32))));

// accounts
const secrets = readSecrets();
secrets.askE2eAccounts ??= [];
const { acc: ASK, record } = await newAccountRecord('Ask by link E2E asker (builder test account, starts empty)');
secrets.askE2eAccounts.push(record); writeSecrets(secrets);
const askCfg = { owner: ASK.evm, guardians: [], threshold: 0, dailyLimit: parseEther('1'), userSalt: salt() };
const askPocket = await read(P.factory.address, A.factory, 'predict', [askCfg.owner, askCfg.guardians, askCfg.threshold, askCfg.dailyLimit, askCfg.userSalt]);
const payCfg = { owner: deployer.evm, guardians: [], threshold: 0, dailyLimit: parseEther('1'), userSalt: salt() };
const payPocket = await read(P.factory.address, A.factory, 'predict', [payCfg.owner, payCfg.guardians, payCfg.threshold, payCfg.dailyLimit, payCfg.userSalt]);
run.accounts = { asker: ASK.evm, askerPocket: askPocket, payerOwner: deployer.evm, payerPocket: payPocket, submitter: evm.address };
info('builder test accounts', `asker ${ASK.evm} (fresh, ${formatEther(await pub.getBalance({ address: ASK.evm }))} QOR), asker Pocket ${askPocket}, payer Pocket ${payPocket} (owner = project deployer)`);

// A0: asker gets registration money (native send) and registers its ML-DSA-87 key with proof of possession
{
  const h = await fundFromMain(deployer, ASK.cosmos, 100000n);
  rows.push({ step: 'A0 fund the fresh asker 0.1 QOR for its key registration (native MsgSend)', hash: h, lane: 'native', status: 'success' }); save();
  await sleep(6000);
  let r; for (let i = 0; i < 3; i++) { try { r = await registerWithPoP(ASK); break; } catch (e) { if (i === 2) throw e; await sleep(5000); } }
  await sleep(4000);
  const ks = await keyStatus(ASK.evm);
  rows.push({ step: 'A1 asker registers its ML-DSA-87 key with proof of possession (native tx)', hash: r.hash, lane: 'native', status: 'success', outcome: `registered=${ks.registered} possessionProven=${ks.possessionProven} registered public-key hash (keccak256) ${keccak256(ks.pubkey)}` }); save();
  log('registered', r.hash);
}

const AMT = parseEther('0.2');
async function ask(step, amount, ttl, noteText, lazy) {
  const note = noteText ? keccak256(toBytes(noteText)) : ('0x' + '00'.repeat(32));
  const exp = BigInt((await chainTs()) + ttl);
  const it = await intent(ASK.pqc, askPocket, ACT.CREATE_DROP, params.createDrop(REQ, note, 0x41, exp, amount, 0n, 0n));
  const data = vcall('createDrop', [REQ, note, 0x41, exp, amount, 0n, 0n, it.dl, it.sig]);
  const before = await read(REQ, A.req, 'requestCount');
  await relayApi(step, lazy ? { env: 'prod', pocket: askCfg, data } : { env: 'prod', target: askPocket, data });
  await sleep(3000);
  const id = await read(REQ, A.req, 'requestCount');
  if (id !== before + 1n) throw new Error('request count did not move');
  const r = await read(REQ, A.req, 'getRequest', [id]);
  info(`request #${id} on chain`, `payee ${r.payee}, owner ${r.owner}, amount ${formatEther(r.amount)} QOR, ownerKeyHash ${r.ownerKeyHash}, noteHash ${r.noteHash}, expiry ${r.expiry}`);
  return { id, note, noteText };
}

// A2: deploy the asker's Pocket and ask, one relay
const r1 = await ask('A2 asker: Pocket deployed and "Ask for 0.2 QOR" in one relay (createDrop mode 0x41, ML-DSA-87 intent of the asker)', AMT, 7 * 86400, 'Ask by link E2E: lunch share', true);
run.requests = { paid: { id: String(r1.id), note: r1.noteText } };

// R1 / R2 refusals before payment
{
  const d = rcall('create', [r1.note, 0x41, BigInt((await chainTs()) + 3600), AMT, 0n]);
  const w = await why(REQ, d);
  await evmTx(`R1 an account that is not a Pocket tries to ask: refused on chain (${w})`, REQ, d, 0n, 'reverted', 300_000n);
  const d2 = rcall('pay', [r1.id]);
  const w2 = await why(REQ, d2, parseEther('0.1'));
  await evmTx(`R2 request #${r1.id} paid with the wrong amount (0.1 of 0.2 QOR): refused on chain (${w2})`, REQ, d2, parseEther('0.1'), 'reverted', 300_000n);
}

// P: payer Pocket funded, then pays through the live relayer
await evmTx('P0 fund the payer Pocket address before it exists (0.4 QOR)', payPocket, '0x', parseEther('0.4'));
{
  const before = await pub.getBalance({ address: askPocket });
  const it = await intent(deployer.pqc, payPocket, ACT.CREATE_DROP, params.createDrop(REQ, toHex(r1.id, { size: 32 }), 0x50, 0n, AMT, 0n, AMT));
  const data = vcall('createDrop', [REQ, toHex(r1.id, { size: 32 }), 0x50, 0n, AMT, 0n, AMT, it.dl, it.sig]);
  await relayApi(`P1 "Pay request #${r1.id}": payer Pocket deployed and pays 0.2 QOR in one relay (createDrop mode 0x50; the payer's ML-DSA-87 intent signs the id and the amount)`, { env: 'prod', pocket: payCfg, data });
  await sleep(3000);
  const gain = (await pub.getBalance({ address: askPocket })) - before;
  const r = await read(REQ, A.req, 'getRequest', [r1.id]);
  if (gain !== AMT || Number(r.state) !== 2) throw new Error(`pay check failed gain ${gain} state ${r.state}`);
  info(`check: request #${r1.id} Paid`, `asker Pocket +${formatEther(gain)} QOR, state Paid, payer ${r.payer}`);
}
{
  const d = rcall('pay', [r1.id]);
  const w = await why(REQ, d, AMT);
  await evmTx(`R3 request #${r1.id} paid a second time: refused on chain (${w})`, REQ, d, AMT, 'reverted', 300_000n);
}

// C: second request cancelled by the asker, then a payment is refused
const r2 = await ask('C1 asker asks again (0.1 QOR, by ML-DSA-87 intent through the live relayer)', parseEther('0.1'), 86400, 'Ask by link E2E: to be cancelled', false);
{
  const it = await intent(ASK.pqc, askPocket, ACT.CANCEL_DROP, params.cancel(REQ, r2.id));
  await relayApi(`C2 asker cancels request #${r2.id} (cancelDrop -> cancel, ML-DSA-87 intent)`, { env: 'prod', target: askPocket, data: vcall('cancelDrop', [REQ, r2.id, it.dl, it.sig]) });
  await sleep(3000);
  const d = rcall('pay', [r2.id]);
  const w = await why(REQ, d, parseEther('0.1'));
  await evmTx(`R4 cancelled request #${r2.id} paid: refused on chain (${w})`, REQ, d, parseEther('0.1'), 'reverted', 300_000n);
}
run.requests.cancelled = { id: String(r2.id), note: r2.noteText };

// E: a short request expires, then a payment is refused
const r3 = await ask('E1 asker asks with a 90 s expiry (0.05 QOR)', parseEther('0.05'), 90, null, false);
run.requests.expired = { id: String(r3.id) };
{
  const exp = Number((await read(REQ, A.req, 'getRequest', [r3.id])).expiry);
  while ((await chainTs()) <= exp + 2) await sleep(5000);
  const d = rcall('pay', [r3.id]);
  const w = await why(REQ, d, parseEther('0.05'));
  await evmTx(`R5 request #${r3.id} paid after its expiry: refused on chain (${w})`, REQ, d, parseEther('0.05'), 'reverted', 300_000n);
}

run.finishedAt = new Date().toISOString();
run.live = {
  paid: Number((await read(REQ, A.req, 'getRequest', [r1.id])).state),
  cancelled: Number((await read(REQ, A.req, 'getRequest', [r2.id])).state),
  expiredPayStatus: Number(await read(REQ, A.req, 'payStatus', [r3.id])),
};
save();
log('done', JSON.stringify(run.live));
