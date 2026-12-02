// Anchor a release manifest on Diana: one hybrid-signed native tx (secp256k1 + ML-DSA-87; the chain verifies both
// layers before it accepts the tx) from the main test wallet to itself, 1 uqor, memo "pocket-drop release <commit12>
// sha256:<manifest sha256>". Diana TESTNET ONLY. Secrets are read by lib.mjs and never printed.
// usage (from contracts-v4/): QORE_ENV_FILE=... node script/anchor-release.mjs ../releases/release-manifest-<date>.json
import fs from 'node:fs';
import { StargateClient } from '@cosmjs/stargate';
import { bank, EthNativeSigner } from '@qorechain/sdk';
import { loadMain, seqOf, net, REST, sleep } from './lib.mjs';

const file = process.argv[2];
const m = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!/^[0-9a-f]{64}$/.test(m.manifestSha256)) throw new Error('manifestSha256 missing');
const memo = `pocket-drop release ${m.commit.slice(0, 12)} sha256:${m.manifestSha256}`;
const main = await loadMain();
const msg = bank.send({ fromAddress: main.cosmos, toAddress: main.cosmos, amount: [{ denom: 'uqor', amount: '1' }] });
const s = await seqOf(main.cosmos);
const signer = new EthNativeSigner(main, { signMode: 'hybrid', rest: REST });
const c = await StargateClient.connect(net.endpoints.rpc);
let r;
try { r = await signer.signAndBroadcast(c, { chainId: net.chainId, accountNumber: s.accountNumber, sequence: s.sequence, fee: { amount: [{ denom: 'uqor', amount: '60000' }], gas: '300000' }, messages: [msg], memo }); }
finally { c.disconnect(); }
if (r.code !== 0) throw new Error('anchor failed code ' + r.code);
let tx = null;
for (let k = 0; k < 20 && !tx; k++) { await sleep(3000); const x = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${r.transactionHash}`); if (x.ok) tx = (await x.json()).tx_response; }
m.anchor = { lane: 'native MsgSend to self, hybrid-signed (secp256k1 + ML-DSA-87)', signer: main.cosmos, tx: r.transactionHash, height: tx ? Number(tx.height) : null, time: tx?.timestamp ?? null, memo };
fs.writeFileSync(file, JSON.stringify(m, null, 1) + '\n');
console.log(`anchored ${r.transactionHash} height ${m.anchor.height}`);
