// Deploy Q-Day bait B5 (BUILDER-RUN, Diana testnet only). B5 was left counterfactual on purpose by create-baits.mjs:
// 0.2 QOR waited at the predicted address. This step deploys it through the SAME factory/router the other baits use,
// with the recorded config, so the address and the registered ML-DSA-87 key stay exactly as published.
//   QORE_DIR=/path/to/QORE node script/qday/deploy-b5.mjs [--dry]
// Safety: aborts unless PocketFactory.predict(config) equals the recorded Pocket address, the address has no code yet,
// and the owner's registered key hash equals the recorded one. The submitter X opens a scoped EVM window (2 txs, one
// target: the router) with a hybrid MsgOpenEVMWindow, then sends deployAndRelay. No secret is printed or written here.
import fs from 'node:fs';
import path from 'node:path';
import { openEvmWindowMsg } from '@qorechain/sdk';
import { evmWindowCost } from '@qorechain/evm';
import { createWalletClient, http, encodeFunctionData, getAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { pub, chain, PROD, ABI, accountOf, keyStatus, nativeTx, readJson, SECRETS_DIR, C4, windowStatus, big, EXPL } from './common.mjs';

const DRY = process.argv.includes('--dry');
const PUBF = path.join(C4, 'deployments', 'qday-baits.json');
const pubRec = readJson(PUBF, null);
const b5 = pubRec.baits.find((b) => b.id === 'B5');
const s = readJson(path.join(SECRETS_DIR, 'qday-bait.json'), null);
const story = readJson(path.join(SECRETS_DIR, 'qday-story.json'), null);
if (!s?.baits?.B5 || !story?.X) throw new Error('needs qday-bait.json (B5) and qday-story.json (submitter X)');
const B5 = accountOf(s.baits.B5), X = accountOf(story.X);

// 1) checks before anything is sent
if (getAddress(B5.evm) !== getAddress(b5.config.owner)) throw new Error('B5 key account does not match the recorded owner');
const args = [b5.config.owner, b5.config.guardians, b5.config.threshold, BigInt(b5.config.dailyLimitWei), b5.config.userSalt];
const predicted = await pub.readContract({ address: PROD.factory.address, abi: ABI.factory, functionName: 'predict', args });
if (getAddress(predicted) !== getAddress(b5.pocket)) throw new Error(`predict ${predicted} != recorded ${b5.pocket}`);
const code0 = await pub.getCode({ address: b5.pocket });
if (code0 && code0 !== '0x') throw new Error('B5 already deployed');
const ks = await keyStatus(B5.evm);
if (!ks.registered || ks.keyHash !== b5.ownerKeyHash) throw new Error('B5 registered key differs from the recorded ownerKeyHash');
const bal0 = await pub.getBalance({ address: b5.pocket });
console.log('checks ok: predict matches', predicted, '| no code yet | key hash matches | balance wei', String(bal0));
if (DRY) process.exit(0);

// 2) scoped window for X: one target (the router), 2 txs, short life
const gp = (await pub.getGasPrice()) * 13n / 10n;
let w = await windowStatus(X.cosmos);
let windowTx = null;
if (!w.live) {
  const maxValue = evmWindowCost({ gas: 1_500_000n, maxFeePerGas: gp }) * 2n + 500_000n;
  const r = await nativeTx(X, 'hybrid', [openEvmWindowMsg({ sender: X.cosmos, blocks: 600, maxTxs: 2, maxValue, allowedTargets: [getAddress(PROD.router.address)] })], { gas: '400000', fee: '60000', mode: 'broadcast' });
  if (r.code !== 0) throw new Error('open window failed: code ' + r.code + ' ' + r.log);
  windowTx = r.hash; console.log('window opened (hybrid MsgOpenEVMWindow)', r.hash, 'height', r.height);
  for (let i = 0; i < 20 && !(w = await windowStatus(X.cosmos)).live; i++) await new Promise((ok) => setTimeout(ok, 1500));
  if (!w.live) throw new Error('window not live');
}

// 3) deploy through the router used for B1-B4
const xw = createWalletClient({ account: privateKeyToAccount(X.privateKey), chain, transport: http() });
const data = encodeFunctionData({ abi: ABI.router, functionName: 'deployAndRelay', args: [...args, '0x'] });
const gas = (await pub.estimateGas({ account: X.evm, to: PROD.router.address, data })) * 13n / 10n;
const hash = await xw.sendTransaction({ to: PROD.router.address, data, gas, type: 'legacy', gasPrice: gp });
const rc = await pub.waitForTransactionReceipt({ hash, timeout: 90_000 });
if (rc.status !== 'success') throw new Error('deploy reverted ' + hash);
console.log('B5 deployed', hash, EXPL + hash, 'block', String(rc.blockNumber));

// 4) after: code, owner, key hash, balance unchanged
const code1 = await pub.getCode({ address: b5.pocket });
const owner = await pub.readContract({ address: b5.pocket, abi: ABI.vault, functionName: 'owner' });
const okh = await pub.readContract({ address: b5.pocket, abi: ABI.vault, functionName: 'ownerKeyHash' });
const bal1 = await pub.getBalance({ address: b5.pocket });
console.log('after: code bytes', (code1.length - 2) / 2, '| owner', owner, '| ownerKeyHash', okh, '| balance wei', String(bal1));
if (getAddress(owner) !== getAddress(b5.config.owner) || okh !== b5.ownerKeyHash || bal1 !== bal0) throw new Error('post-check failed');

// 5) public record
b5.deployed = true;
b5.description = 'Plain, deployed last: no guardians, daily limit 0.05 QOR; funded while counterfactual, then deployed through the same router (30 Nov 2026)';
if (windowTx) pubRec.txs.push({ step: 'submitter X opens a scoped EVM window (router only, 2 txs) for the B5 deploy (hybrid MsgOpenEVMWindow)', hash: windowTx, lane: 'cosmos' });
pubRec.txs.push({ step: 'B5 Pocket deployed through the prod router (submitter X)', hash, status: 'success', gasUsed: rc.gasUsed, block: rc.blockNumber });
fs.writeFileSync(PUBF, JSON.stringify(pubRec, big, 2) + '\n');
console.log('recorded in', path.relative(C4, PUBF));
