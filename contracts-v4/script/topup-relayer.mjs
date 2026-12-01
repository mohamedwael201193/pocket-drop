// Relayer top-up: move test QOR from the main test wallet to the relayer so relays keep working through judging.
// Diana TESTNET ONLY; QOR here has no monetary value. The recipient is fixed to the relayer address recorded in
// backend/config and HANDOFF.md; nothing else can be paid. Every send is a native hybrid-signed MsgSend (secp256k1 +
// ML-DSA-87), so no EVM window is opened. Secrets are read by lib.mjs and never printed.
// Writes frontend/evidence/v4/refill/topup-relayer-<date>.json.
// usage: QORE_ENV_FILE=... node contracts-v4/script/topup-relayer.mjs [--dry] [--chunks 3] [--chunk-qor 300]
import fs from 'node:fs';
import path from 'node:path';
import { loadMain, fundFromMain, bankUqor, REST, ROOT, sleep } from './lib.mjs';

const MAIN_EVM = '0x8ab5ce4fcd45cc69fee31ea6e9e6222c1e18bbdd';
const RELAYER = 'qor17mn0ktfnhmesgd5zvk8zk60n5tuxzmxdc8ymnl';
const RELAYER_EVM = '0xF6e6fb2d33Bef3043682658E2b69F3a2F8616cCD';
const CAP_UQOR = 1_000_000_000n; // never more than 1,000 QOR per run
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const dry = process.argv.includes('--dry');
const chunks = Number(arg('--chunks', '3'));
const chunkUqor = BigInt(Math.round(Number(arg('--chunk-qor', '300')) * 1e6));
if (chunkUqor * BigInt(chunks) > CAP_UQOR) throw new Error('plan exceeds cap');

const q = (u) => (Number(u) / 1e6).toFixed(6);
const main = await loadMain();
if (main.evm.toLowerCase() !== MAIN_EVM) throw new Error('main wallet mismatch');
const mainBefore = await bankUqor(main.cosmos);
const relayerBefore = await bankUqor(RELAYER);
const total = chunkUqor * BigInt(chunks);
console.log(`main ${main.cosmos} ${q(mainBefore)} QOR; relayer ${q(relayerBefore)} QOR; plan ${chunks} x ${q(chunkUqor)} = ${q(total)} QOR`);
if (mainBefore < total + 2_000_000n) throw new Error('main balance too low');

const rows = [];
for (let i = 0; i < chunks && !dry; i++) {
  const b0 = await bankUqor(RELAYER);
  const hash = await fundFromMain(main, RELAYER, chunkUqor);
  let tx = null;
  for (let k = 0; k < 20 && !tx; k++) { await sleep(3000); const r = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${hash}`); if (r.ok) tx = (await r.json()).tx_response; }
  if (!tx || tx.code !== 0) throw new Error(`chunk ${i + 1}: tx ${hash} not confirmed with code 0`);
  const row = { chunk: i + 1, amountQor: q(chunkUqor), tx: hash, height: Number(tx.height), time: tx.timestamp, code: tx.code, relayerBeforeQor: q(b0), relayerAfterQor: q(await bankUqor(RELAYER)) };
  console.log(JSON.stringify(row)); rows.push(row);
}
if (!dry) {
  const out = { label: 'RECORDED, BUILDER-RUN internal top-up between own wallets (Diana testnet, no monetary value)', script: 'contracts-v4/script/topup-relayer.mjs', from: main.cosmos, fromEvm: MAIN_EVM, to: RELAYER, toEvm: RELAYER_EVM, lane: 'native MsgSend, hybrid-signed (secp256k1 + ML-DSA-87), no EVM window', mainBeforeQor: q(mainBefore), mainAfterQor: q(await bankUqor(main.cosmos)), relayerBeforeQor: q(relayerBefore), relayerAfterQor: q(await bankUqor(RELAYER)), rows };
  const f = path.join(ROOT, '..', 'frontend', 'evidence', 'v4', 'refill', `topup-relayer-${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(f, JSON.stringify(out, null, 1) + '\n');
  console.log('wrote', path.relative(path.join(ROOT, '..'), f));
}
