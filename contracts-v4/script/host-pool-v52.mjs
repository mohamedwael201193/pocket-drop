// Open the TEAM-HOSTED public Drop Pool on the v5.2 PRODUCTION DropPool (QoreChain Diana TESTNET, EVM 9800), and
// optionally close the previous one so its unclaimed slots return to the host Pocket.
//   SLOTS=20 PER=1 DAYS=14 CLOSE=5 QORE_SECRET_FILE=<deployer json> QORE_ENV_FILE=<.env> QORE_POOL_SECRET=<out json> node script/host-pool-v52.mjs
// Why: a public-pool slot must be enough for a newcomer to send one drop of their own (gift + receiver setup + delivery
// fee, about 0.58 QOR in Confirmed mode), so the free onboarding never dead-ends. Host Pocket: the project's existing
// v5.2 host (owner = the deployer's registered ML-DSA-87 key); every call is an ML-DSA-87 intent relayed through the
// PocketRouter inside the deployer's scoped EVM window. The pool link seed is written to the secrets file BEFORE the
// create transaction, so it cannot be lost. Nothing secret is printed; the bearer link (#k=) is public by design.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { mldsa } from '@qorechain/pqc';
import { keccak256, toHex, parseEther, formatEther, encodeFunctionData, parseEventLogs, getAddress } from 'viem';
import { closeEvmWindowMsg } from '@qorechain/sdk';
import { cosmosTx } from './lib.mjs';
import { loadDeployer, Evm, pub, windowOf, openWindow, readDeployments, sleep } from './lib.mjs';
import { ACT, params, intentDigest, pqMessage } from './fixtures-lib.mjs';

const SLOTS = Number(process.env.SLOTS ?? 20);
const PER = parseEther(process.env.PER ?? '1');
const DAYS = Number(process.env.DAYS ?? 14);
const CLOSE = process.env.CLOSE ? BigInt(process.env.CLOSE) : null;
const OUT = process.env.QORE_POOL_SECRET;
if (!OUT) throw new Error('QORE_POOL_SECRET (where the pool link seed is kept) is required');
const HOST = getAddress('0x898C47F6D4f3936b26276A7101e062F4Cd98EBeB');
const art = (n) => JSON.parse(fs.readFileSync(new URL(`../abi/${n}.json`, import.meta.url))).abi;
const A = { vault: art('PocketVault'), pool: art('DropPool'), router: art('PocketRouter') };
const P = readDeployments().v5_2.prod;
const deployer = await loadDeployer();
const evm = new Evm(deployer);
const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });
const u8 = (h) => Uint8Array.from(Buffer.from(h.slice(2), 'hex'));
const sign = (digest) => toHex(mldsa.sign(deployer.pqc.secretKey, u8(pqMessage(digest))));
const chainTs = async () => Number((await pub.getBlock()).timestamp);
const vcall = (fn, args) => encodeFunctionData({ abi: A.vault, functionName: fn, args });
const relay = (data) => encodeFunctionData({ abi: A.router, functionName: 'relay', args: [HOST, data] });
const intent = async (action, p) => {
  const nonce = await read(HOST, A.vault, 'nonce');
  const dl = BigInt((await chainTs()) + 1800);
  return { dl, sig: sign(intentDigest({ action, vault: HOST, nonce, deadline: dl, params: p, chainId: 9800n })) };
};
async function send(step, data) {
  const est = await pub.estimateGas({ account: evm.address, to: P.router.address, data });
  const { hash, receipt } = await evm.send({ to: P.router.address, data, gas: (est * 13n) / 10n });
  console.log(`${receipt.status === 'success' ? 'OK ' : 'REV'} ${step} ${hash} block ${receipt.blockNumber}`);
  if (receipt.status !== 'success') throw new Error(`${step} reverted`);
  return { hash, receipt };
}

// pre-checks
if ((await read(HOST, A.vault, 'owner')).toLowerCase() !== deployer.evm.toLowerCase()) throw new Error('host owner is not the deployer');
const total = PER * BigInt(SLOTS);
const [bal, left] = [await pub.getBalance({ address: HOST }), await read(HOST, A.vault, 'allowanceLeft')];
const refund = CLOSE !== null ? await read(P.pool.address, A.pool, 'getPool', [CLOSE]).then((p) => (p.closed ? 0n : p.perSlot * BigInt(p.slots - p.taken))) : 0n;
console.log(`host ${HOST}: ${formatEther(bal)} QOR, allowance left today ${formatEther(left)} QOR; new pool ${SLOTS} x ${formatEther(PER)} = ${formatEther(total)} QOR; refund from s${CLOSE ?? '-'} ${formatEther(refund)} QOR`);
if (bal + refund < total) throw new Error('host Pocket balance too low');
if (left < total) throw new Error('host daily allowance too low');

// window (the EVM lane needs an open scoped window for an account with a registered PQ key)
const w = await windowOf(deployer);
if (!w.live || BigInt(w.remainingTxs ?? 0) < 3n) { const o = await openWindow(deployer, { maxTxs: 4, blocks: 600, gasCap: 2_000_000n }); console.log('window opened', o.hash); await sleep(6000); }

const result = { label: 'TEAM-HOSTED public pool', env: 'prod', generation: 'v5.2', slots: SLOTS, perSlotQor: formatEther(PER), totalQor: formatEther(total), hostPocket: HOST, hostOwner: getAddress(deployer.evm) };
if (CLOSE !== null && refund > 0n) {
  const it = await intent(ACT.CLOSE_POOL, params.closePool(P.pool.address, CLOSE));
  const c = await send(`close pool s${CLOSE}`, relay(vcall('closePool', [P.pool.address, CLOSE, it.dl, it.sig])));
  result.closedPreviousPoolId = Number(CLOSE); result.closedPreviousTx = c.hash;
}

const seed = crypto.randomBytes(32);
const lk = mldsa.keygen(Uint8Array.from(seed));
const lkh = keccak256(toHex(lk.publicKey));
const expiry = BigInt((await chainTs()) + DAYS * 86400);
const secret = { ...result, linkKeyHash: lkh, linkSeed: seed.toString('hex'), expiry: Number(expiry), createdAt: new Date().toISOString() };
fs.writeFileSync(OUT, JSON.stringify(secret, null, 1), { mode: 0o600 }); fs.chmodSync(OUT, 0o600);

const it = await intent(ACT.CREATE_POOL, params.createPool(P.pool.address, lkh, SLOTS, PER, expiry));
const { hash, receipt } = await send(`create pool ${SLOTS} x ${formatEther(PER)} QOR`, relay(vcall('createPool', [P.pool.address, lkh, SLOTS, PER, expiry, it.dl, it.sig])));
const ev = parseEventLogs({ abi: A.pool, logs: receipt.logs, eventName: 'PoolCreated' })[0];
if (!ev || ev.args.linkKeyHash !== lkh) throw new Error('PoolCreated not found');
const id = ev.args.poolId;
const p = await read(P.pool.address, A.pool, 'getPool', [id]);
if (p.closed || p.taken !== 0 || p.perSlot !== PER || p.slots !== SLOTS || p.linkKeyHash !== lkh) throw new Error('pool state check failed');
Object.assign(secret, { poolId: Number(id), createTx: hash, createBlock: String(receipt.blockNumber) });
fs.writeFileSync(OUT, JSON.stringify(secret, null, 1), { mode: 0o600 });
const pub_ = { ...result, poolId: Number(id), path: `/pool/s${id}#k=${seed.toString('hex')}`, createTx: hash, createdAt: new Date().toISOString(), expiresAt: new Date(Number(expiry) * 1000).toISOString() };
console.log(JSON.stringify({ poolId: Number(id), createTx: hash, closedPreviousTx: result.closedPreviousTx ?? null, expiresAt: pub_.expiresAt }));
{ const r = await cosmosTx(deployer, 'hybrid', [closeEvmWindowMsg(deployer.cosmos)], { gas: '400000', fee: '60000' }); console.log('window closed', r.code, r.transactionHash); }
if (process.env.PUBLIC_OUT) fs.writeFileSync(process.env.PUBLIC_OUT, JSON.stringify(pub_, null, 1));
