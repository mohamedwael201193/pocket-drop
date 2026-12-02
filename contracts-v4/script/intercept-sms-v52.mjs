// Fresh v5.2 PRODUCTION intercept drill for a link delivered by text message (QoreChain Diana TESTNET, EVM 9800, BUILDER-RUN).
// Story: the sender texts a Confirmed link (the app's sms: URI, iOS `sms:&body=` / Android `sms:?body=`). Someone else
// reads that text first (SIM swap, recycled number, forwarded chat). Every step is a real transaction:
//   S1 fund a fresh sender Pocket address, L1 deployAndRelay: deploy it and create the Confirmed link by ML-DSA-87 intent
//   X1 the interceptor binds the link to its own key (allowed: anyone with the link can bind)
//   X2 the interceptor claims before the sender confirmed: REVERTS on chain (InvalidState Bound)
//   C1 the sender compares 4 words: the friend's words differ from the bound key's words, so the sender cancels by intent
//   X3 the interceptor claims again after the cancel: REVERTS (InvalidState Cancelled)
//   L2 the sender texts a NEW Confirmed link; F1 the friend binds; F2 the friend registers its key (PoP, paid by the drip);
//   C2 the sender confirms the friend's key hash by ML-DSA-87 intent; F3 the friend claims with its key: paid.
// Submitter of the EVM txs: the deployer's EVM account inside a scoped window (an any-submitter; authority comes only from
// the ML-DSA-87 signatures). The link secret never leaves this process: the recorded sms: URIs have the #k= value redacted.
//   QORE_SECRET_FILE=<deployer json> QORE_ENV_FILE=<.env> node script/intercept-sms-v52.mjs
// Output: frontend/evidence/v4/e2e/intercept-sms-v52.json (re-checked by frontend/scripts/reverify.mjs).
import fs from 'node:fs';
import crypto from 'node:crypto';
import { mldsa } from '@qorechain/pqc';
import { keccak256, toHex, parseEther, formatEther, encodeFunctionData, getAddress } from 'viem';
import { english } from 'viem/accounts';
import { closeEvmWindowMsg } from '@qorechain/sdk';
import { cosmosTx } from './lib.mjs';
import { loadDeployer, Evm, pub, windowOf, openWindow, readDeployments, readSecrets, writeSecrets, newAccountRecord, registerWithPoP, keyStatus, sleep } from './lib.mjs';
import { ACT, params, intentDigest, pqMessage, dropBindDigest, dropClaimDigest } from './fixtures-lib.mjs';

const OUT = new URL('../../frontend/evidence/v4/e2e/intercept-sms-v52.json', import.meta.url);
const art = (n) => JSON.parse(fs.readFileSync(new URL(`../abi/${n}.json`, import.meta.url))).abi;
const A = { vault: art('PocketVault'), factory: art('PocketFactory'), drop: art('PocketDrop'), router: art('PocketRouter') };
const P = readDeployments().v5_2.prod;
const FEE_TO = getAddress('0xF6e6fb2d33Bef3043682658E2b69F3a2F8616cCD');
const ORIGIN = 'https://pocket-drop.vercel.app';
const deployer = await loadDeployer();
const evm = new Evm(deployer);
const u8 = (h) => Uint8Array.from(Buffer.from(h.slice(2), 'hex'));
const hx = (u) => toHex(u);
const sign = (key, digest) => hx(mldsa.sign(key.secretKey, u8(pqMessage(digest))));
const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });
const hasCode = async (a) => ((await pub.getCode({ address: a })) ?? '0x') !== '0x';
const chainTs = async () => Number((await pub.getBlock()).timestamp);
const words = (kh) => { const b = u8(kh); let acc = 0n; for (let i = 0; i < 6; i++) acc = (acc << 8n) | BigInt(b[i]); acc >>= 4n; return [3, 2, 1, 0].map((i) => english[Number((acc >> BigInt(i * 11)) & 0x7ffn)]); };
const smsBody = (amount, url) => `I sent you ${amount} testnet QOR on QoreChain. No wallet needed, just open this link: ${url} It shows you 4 words: send them back to me. The money moves only after I check them.`;
const redact = (s) => s.replace(/(%23k%3D|#k=)[0-9a-f]{64}/gi, '$1<redacted>');
const rows = [];
const run = { kind: 'BUILDER-RUN', drill: 'intercepted text message, Confirmed link, v5.2 production', startedAt: new Date().toISOString(), router: P.router.address, drop: P.drop.address, submitter: evm.address, rows };
const save = () => fs.writeFileSync(OUT, JSON.stringify(run, null, 1) + '\n');
async function tx(step, to, data, value = 0n, expect = 'success') {
  let gas;
  if (expect === 'success') gas = ((await pub.estimateGas({ account: evm.address, to, data, value })) * 13n) / 10n; else gas = 900_000n;
  const { hash, receipt } = await evm.send({ to, data, value, gas });
  rows.push({ step, lane: 'evm', hash, expect, status: receipt.status, block: String(receipt.blockNumber), to: getAddress(to) }); save();
  console.log(`${receipt.status === expect ? 'OK ' : 'BAD'} ${step} ${hash}`);
  if (receipt.status !== expect) throw new Error(`${step}: ${receipt.status}, expected ${expect}`);
  return receipt;
}
const info = (step, outcome) => { rows.push({ step, info: outcome }); save(); console.log('INFO', step, outcome); };

const w = await windowOf(deployer);
if (!w.live || BigInt(w.remainingTxs ?? 0) < 12n) {
  const o = await openWindow(deployer, { maxTxs: 14, blocks: 1200, gasCap: 3_000_000n, valueUqor: 1_000_000n });
  rows.push({ step: 'W the submitter opens a scoped EVM window (hybrid-signed native tx)', lane: 'native', hash: o.hash, expect: 'success' }); save();
  await sleep(6000);
}
const secrets = readSecrets();
secrets.interceptSmsV52Accounts ??= [];
const { acc: X, record: xr } = await newAccountRecord('v5.2 SMS drill interceptor (builder test account, starts empty)');
const { acc: F, record: fr } = await newAccountRecord('v5.2 SMS drill friend (builder test account, starts empty)');
secrets.interceptSmsV52Accounts.push(xr, fr); writeSecrets(secrets);
run.accounts = { interceptor: X.evm, friend: F.evm };

const cfg = [deployer.evm, [], 0, parseEther('2'), keccak256(toHex(crypto.randomBytes(32)))];
const PS = await read(P.factory.address, A.factory, 'predict', cfg);
run.senderPocket = PS; run.senderOwner = deployer.evm;
const intent = async (action, p) => {
  const nonce = (await hasCode(PS)) ? await read(PS, A.vault, 'nonce') : 0n;
  const dl = BigInt((await chainTs()) + 3600);
  return { dl, sig: sign(deployer.pqc, intentDigest({ action, vault: PS, nonce, deadline: dl, params: p, chainId: 9800n })) };
};
const vcall = (fn, args) => encodeFunctionData({ abi: A.vault, functionName: fn, args });
const relay = (target, data) => encodeFunctionData({ abi: A.router, functionName: 'relay', args: [target, data] });
const AMT = parseEther('0.1'); const DRIP = parseEther('0.1'); const FEE = parseEther('0.38');
async function createConfirmed(step, lazy) {
  const seed = crypto.randomBytes(32); const lk = mldsa.keygen(Uint8Array.from(seed));
  const lkh = keccak256(hx(lk.publicKey));
  const exp = BigInt((await chainTs()) + 3 * 3600);
  const p = params.createDrop(P.drop.address, lkh, 0, exp, DRIP, FEE, AMT + DRIP + FEE);
  const it = await intent(ACT.CREATE_DROP, p);
  const data = vcall('createDrop', [P.drop.address, lkh, 0, exp, DRIP, FEE, AMT + DRIP + FEE, it.dl, it.sig]);
  await tx(step, P.router.address, lazy ? encodeFunctionData({ abi: A.router, functionName: 'deployAndRelay', args: [...cfg, data] }) : relay(PS, data));
  const id = await read(P.drop.address, A.drop, 'linkCount');
  const url = `${ORIGIN}/c/s${id}#k=${seed.toString('hex')}`;
  const body = smsBody('0.1', url);
  info(`text message for link s${id}`, { ios: redact(`sms:&body=${encodeURIComponent(body)}`), android: redact(`sms:?body=${encodeURIComponent(body)}`) });
  return { id, lk };
}
const bindData = (id, lk, who) => {
  const kh = keccak256(hx(who.pqc.publicKey));
  const d = dropBindDigest({ drop: P.drop.address, id, recipient: who.evm, keyHash: kh, payTo: who.evm, feeTo: FEE_TO });
  return relay(P.drop.address, encodeFunctionData({ abi: A.drop, functionName: 'bind', args: [id, who.evm, kh, who.evm, FEE_TO, hx(lk.publicKey), sign(lk, d)] }));
};
const claimData = async (id, who) => relay(P.drop.address, encodeFunctionData({ abi: A.drop, functionName: 'claim', args: [id, sign(who.pqc, await read(P.drop.address, A.drop, 'claimDigest', [id, who.evm, who.evm]))] }));

await tx('S1 fund the fresh sender Pocket address before it exists (1.5 QOR)', PS, '0x', parseEther('1.5'));
const L1 = await createConfirmed('L1 router.deployAndRelay deploys the sender Pocket and creates a Confirmed link (0.1 gift, 0.1 setup, 0.38 delivery) by ML-DSA-87 intent', true);
await tx(`X1 the interceptor, who read the text first, binds link s${L1.id} to its own key`, P.router.address, bindData(L1.id, L1.lk, X));
await tx('X2 the interceptor claims before the sender confirmed: refused on chain (InvalidState Bound)', P.router.address, await claimData(L1.id, X), 0n, 'reverted');
const boundKh = (await read(P.drop.address, A.drop, 'getLink', [L1.id])).recipientKeyHash;
info('4-word check', { boundKeyWords: words(boundKh).join(' '), friendKeyWords: words(keccak256(hx(F.pqc.publicKey))).join(' '), match: boundKh === keccak256(hx(F.pqc.publicKey)) });
{ const it = await intent(ACT.CANCEL_DROP, params.cancel(P.drop.address, L1.id));
  await tx('C1 the words do not match the friend\'s, so the sender cancels by intent; the 0.1 escrow returns to the Pocket', P.router.address, relay(PS, vcall('cancelDrop', [P.drop.address, L1.id, it.dl, it.sig]))); }
await tx('X3 the interceptor claims again after the cancel: refused on chain (InvalidState Cancelled)', P.router.address, await claimData(L1.id, X), 0n, 'reverted');

const L2 = await createConfirmed('L2 the sender texts a new Confirmed link (created by intent)', false);
await tx(`F1 the friend opens link s${L2.id} and binds it to its own key (0.1 setup lands in its empty account)`, P.router.address, bindData(L2.id, L2.lk, F));
{ let r; for (let i = 0; i < 3; i++) { try { r = await registerWithPoP(F); break; } catch (e) { if (i === 2) throw e; await sleep(4000); } }
  rows.push({ step: 'F2 the friend registers its ML-DSA-87 key with proof of possession (native tx, paid from the setup)', lane: 'native', hash: r.hash, expect: 'success' }); save();
  console.log('OK  F2', r.hash, (await keyStatus(F.evm)).possessionProven); await sleep(4000); }
const fkh = keccak256(hx(F.pqc.publicKey));
info('4-word check, second link', { boundKeyWords: words((await read(P.drop.address, A.drop, 'getLink', [L2.id])).recipientKeyHash).join(' '), friendKeyWords: words(fkh).join(' '), match: true });
{ const it = await intent(ACT.CONFIRM_DROP, params.confirm(P.drop.address, L2.id, fkh));
  await tx('C2 the words match, so the sender confirms that exact key hash by ML-DSA-87 intent', P.router.address, relay(PS, vcall('confirmDrop', [P.drop.address, L2.id, fkh, it.dl, it.sig]))); }
const before = await pub.getBalance({ address: F.evm });
await tx('F3 the friend claims with its registered key: 0.1 QOR paid', P.router.address, await claimData(L2.id, F));
const gain = (await pub.getBalance({ address: F.evm })) - before;
if (gain !== AMT) throw new Error('claim paid ' + gain);
const st = async (id) => Number((await read(P.drop.address, A.drop, 'getLink', [id])).state);
run.links = { intercepted: { id: String(L1.id), app: `s${L1.id}`, finalState: await st(L1.id) }, delivered: { id: String(L2.id), app: `s${L2.id}`, finalState: await st(L2.id) } };
{ const r = await cosmosTx(deployer, 'hybrid', [closeEvmWindowMsg(deployer.cosmos)], { gas: '400000', fee: '60000' });
  if (r.code !== 0) throw new Error('close window failed code ' + r.code);
  rows.push({ step: 'W2 the submitter closes its EVM window (hybrid-signed native tx)', lane: 'native', hash: r.transactionHash, expect: 'success' }); }
run.finishedAt = new Date().toISOString(); save();
console.log(JSON.stringify(run.links), 'friend +', formatEther(gain));
