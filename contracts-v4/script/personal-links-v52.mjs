// Personal Confirmed links on v5.2 PRODUCTION for real people (QoreChain Diana TESTNET, EVM 9800).
// The sender is a project Pocket owned by the project deployer key; every action is the deployer's ML-DSA-87 intent relayed by the
// LIVE relayer (/api/route, hybrid lane). The link secrets are written only to the secrets file below, never to the repo.
//   create:  node script/personal-links-v52.mjs create <n> <amountQor> <origin>
//   status:  node script/personal-links-v52.mjs status            (state of every link; the bound key's 4 words when Bound)
//   confirm: node script/personal-links-v52.mjs confirm <sId> <w1> <w2> <w3> <w4>   (confirms ONLY if the words match)
//   cancel:  node script/personal-links-v52.mjs cancel <sId>      (escrow back to the project Pocket)
// Env: QORE_SECRET_FILE=<deployer json> QORE_ENV_FILE=<env file>
import fs from 'node:fs';
import crypto from 'node:crypto';
import { mldsa } from '@qorechain/pqc';
import { keccak256, toHex, parseEther, formatEther, encodeFunctionData, getAddress } from 'viem';
import { english } from 'viem/accounts';
import { toBech32, fromHex } from '@cosmjs/encoding';
import { loadDeployer, loadMain, pub, readDeployments, artifact, fundFromMain, bankUqor, sleep } from './lib.mjs';
import { ACT, params, intentDigest, pqMessage } from './fixtures-lib.mjs';

const STORE = process.env.PD_LINKS_FILE || '/workspace/qore/.secrets/pd-personal-links-v52.json';
const API = process.env.PD_API || 'https://pocket-drop-api.vercel.app';
const P = readDeployments().v5_2.prod;
const A = { vault: artifact('PocketVault').abi, factory: artifact('PocketFactory').abi, drop: artifact('PocketDrop').abi };
const STATES = ['None', 'Open', 'Bound', 'Confirmed', 'Claimed', 'Cancelled', 'Refunded'];
const u8 = (h) => Uint8Array.from(Buffer.from(h.slice(2), 'hex'));
const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });
const hasCode = async (a) => ((await pub.getCode({ address: a })) ?? '0x') !== '0x';
const chainTs = async () => Number((await pub.getBlock()).timestamp);
const words = (kh) => { const b = u8(kh); let acc = 0n; for (let i = 0; i < 6; i++) acc = (acc << 8n) | BigInt(b[i]); acc >>= 4n; return [3, 2, 1, 0].map((i) => english[Number((acc >> BigInt(i * 11)) & 0x7ffn)]); };
const load = () => (fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : null);
const save = (j) => fs.writeFileSync(STORE, JSON.stringify(j, (k, v) => (typeof v === 'bigint' ? v.toString() : v), 1) + '\n', { mode: 0o600 });
const vcall = (fn, args) => encodeFunctionData({ abi: A.vault, functionName: fn, args });
const deployer = await loadDeployer();
const sign = (digest) => toHex(mldsa.sign(deployer.pqc.secretKey, u8(pqMessage(digest))));
async function intent(pocket, action, p) {
  const nonce = (await hasCode(pocket)) ? await read(pocket, A.vault, 'nonce') : 0n;
  const dl = BigInt((await chainTs()) + 1800);
  return { dl, sig: sign(intentDigest({ action, vault: pocket, nonce, deadline: dl, params: p, chainId: 9800n })) };
}
async function relay(body) {
  const r = await fetch(`${API}/api/route`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body, (k, v) => (typeof v === 'bigint' ? v.toString() : v)) });
  const j = await r.json();
  if (!j.ok) throw new Error(`relayer ${r.status} ${JSON.stringify(j.error ?? j)}`);
  return j;
}
const [cmd, ...args] = process.argv.slice(2);

if (cmd === 'create') {
  const n = Number(args[0] ?? 4); const amount = parseEther(args[1] ?? '2'); const origin = args[2] ?? 'https://pocket-drop.vercel.app';
  const DRIP = parseEther('0.1'); const FEE = parseEther('0.38'); const TTL = 7 * 86400;
  const st = load() ?? { kind: 'personal Confirmed links for real people (sender: project Pocket)', env: 'prod', drop: P.drop.address, router: P.router.address, links: [] };
  if (!st.pocket) {
    const cfg = { owner: deployer.evm, guardians: [], threshold: 0, dailyLimit: parseEther('15'), userSalt: keccak256(toHex(crypto.randomBytes(32))) };
    st.cfg = cfg; st.pocket = await read(P.factory.address, A.factory, 'predict', [cfg.owner, cfg.guardians, cfg.threshold, cfg.dailyLimit, cfg.userSalt]);
    save(st);
  }
  const need = (amount + DRIP + FEE) * BigInt(n);
  const have = await pub.getBalance({ address: st.pocket });
  if (have < need) {
    const main = await loadMain();
    const uqor = (need - have) / 10n ** 12n + 100000n; // wei -> uqor (18 -> 6 decimals) + 0.1 margin
    const h = await fundFromMain(main, toBech32('qor', fromHex(st.pocket.slice(2))), uqor);
    st.fund = { tx: h, qor: Number(uqor) / 1e6, from: 'team main wallet (native MsgSend, hybrid-signed)' }; save(st);
    console.log('funded project Pocket', st.pocket, Number(uqor) / 1e6, 'QOR', h);
    for (let i = 0; i < 20 && (await pub.getBalance({ address: st.pocket })) < need; i++) await sleep(2000);
  }
  for (let k = 0; k < n; k++) {
    const seed = crypto.randomBytes(32); const lk = mldsa.keygen(Uint8Array.from(seed));
    const lkh = keccak256(toHex(lk.publicKey));
    const exp = BigInt((await chainTs()) + TTL);
    const value = amount + DRIP + FEE;
    const p = params.createDrop(P.drop.address, lkh, 0, exp, DRIP, FEE, value);
    const deployed = await hasCode(st.pocket);
    const it = await intent(st.pocket, ACT.CREATE_DROP, p);
    const data = vcall('createDrop', [P.drop.address, lkh, 0, exp, DRIP, FEE, value, it.dl, it.sig]);
    const before = await read(P.drop.address, A.drop, 'linkCount');
    const j = await relay(deployed ? { env: 'prod', target: st.pocket, data } : { env: 'prod', pocket: st.cfg, data });
    let id = j.result?.linkId ? BigInt(j.result.linkId) : null;
    for (let i = 0; !id && i < 10; i++) { await sleep(2000); const c = await read(P.drop.address, A.drop, 'linkCount'); if (c > before) { for (let x = c; x > before; x--) { const l = await read(P.drop.address, A.drop, 'getLink', [x]); if (l.linkKeyHash === lkh) id = x; } } }
    if (!id) throw new Error('link id not found for ' + j.txHash);
    const l = await read(P.drop.address, A.drop, 'getLink', [id]);
    if (l.linkKeyHash !== lkh || getAddress(l.sender) !== getAddress(st.pocket) || STATES[Number(l.state)] !== 'Open') throw new Error('link read-back mismatch');
    const rec = { app: `s${id}`, id: String(id), createTx: j.txHash, lane: j.lane, hybridVerified: j.hybridVerified ?? null, amountQor: formatEther(amount), dripQor: '0.1', feeQor: '0.38', expiry: Number(exp), expiryUtc: new Date(Number(exp) * 1000).toISOString(), url: `${origin}/c/s${id}#k=${seed.toString('hex')}`, linkKeyHash: lkh, createdAt: new Date().toISOString() };
    st.links.push(rec); save(st);
    console.log(`created s${id} ${formatEther(amount)} QOR ${j.lane} ${j.txHash}`);
    await sleep(3000);
  }
  process.exit(0);
}

const st = load();
if (!st) throw new Error('no links file');
async function view(rec) {
  const l = await read(P.drop.address, A.drop, 'getLink', [BigInt(rec.id)]);
  const state = STATES[Number(l.state)];
  const bound = ['Bound', 'Confirmed', 'Claimed'].includes(state);
  return { app: rec.app, state, amount: formatEther(l.amount), recipient: bound ? l.recipient : null, recipientKeyHash: bound ? l.recipientKeyHash : null,
    words: bound ? words(l.recipientKeyHash) : null, bindDeadlineUtc: bound ? new Date(Number(l.bindDeadline) * 1000).toISOString() : null, expiryUtc: new Date(Number(l.expiry) * 1000).toISOString() };
}
const pick = (s) => { const r = st.links.find((x) => x.app === s || x.id === s); if (!r) throw new Error('unknown link ' + s); return r; };

if (cmd === 'status') {
  for (const r of st.links) console.log(JSON.stringify(await view(r)));
} else if (cmd === 'confirm') {
  const rec = pick(args[0]); const given = args.slice(1).map((w) => w.toLowerCase());
  const v = await view(rec);
  if (v.state !== 'Bound') throw new Error(`${rec.app} is ${v.state}, not Bound`);
  if (Date.now() / 1000 > Date.parse(v.bindDeadlineUtc) / 1000) throw new Error(`${rec.app}: bind deadline passed (${v.bindDeadlineUtc}); the friend must open the link again`);
  if (given.length !== 4 || given.join(' ') !== v.words.join(' ')) { console.log(`MISMATCH ${rec.app}: friend said "${given.join(' ')}", chain has "${v.words.join(' ')}". NOT confirming. If the friend's words are right, someone else opened the link: cancel it.`); process.exit(2); }
  const it = await intent(st.pocket, ACT.CONFIRM_DROP, params.confirm(P.drop.address, BigInt(rec.id), v.recipientKeyHash));
  const j = await relay({ env: 'prod', target: st.pocket, data: vcall('confirmDrop', [P.drop.address, BigInt(rec.id), v.recipientKeyHash, it.dl, it.sig]) });
  rec.confirmTx = j.txHash; rec.confirmedWords = v.words.join(' '); rec.confirmedAt = new Date().toISOString(); save(st);
  console.log(`confirmed ${rec.app} (${v.words.join(' ')}) ${j.lane} ${j.txHash}`);
} else if (cmd === 'cancel') {
  const rec = pick(args[0]);
  const it = await intent(st.pocket, ACT.CANCEL_DROP, params.cancel(P.drop.address, BigInt(rec.id)));
  const j = await relay({ env: 'prod', target: st.pocket, data: vcall('cancelDrop', [P.drop.address, BigInt(rec.id), it.dl, it.sig]) });
  rec.cancelTx = j.txHash; save(st);
  console.log(`cancelled ${rec.app} ${j.lane} ${j.txHash}`);
} else throw new Error('usage: create|status|confirm|cancel');
