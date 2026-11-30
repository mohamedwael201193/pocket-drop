// Deploys PocketRequest (Ask by link) to QoreChain Diana TESTNET next to the v5.2 contracts and records it under `ask`
// in deployments/diana.json. Additive: the v5.2 Router, Factory, Vault implementation, PocketDrop and DropPool are
// only READ (the factory address goes into the constructor). One instance per v5.2 factory:
//   prod -> v5_2.prod.factory, lab -> v5_2.lab.factory; bounds 0.01..50 QOR, open at most 30 days.
//   node script/deploy-ask.mjs --estimate   gas and QOR at the current price (no transaction)
//   node script/deploy-ask.mjs              deploy what is missing
//   node script/deploy-ask.mjs --check      compare on-chain runtime code with the local build (immutables masked)
// Secrets: QORE_SECRET_FILE (deployer) and QORE_ENV_FILE; never printed.
import { encodeAbiParameters, keccak256, parseEther, formatEther } from 'viem';
import { loadDeployer, Evm, pub, windowOf, openWindow, artifact, readDeployments, writeDeployments, EXPL, qor, gasPrice } from './lib.mjs';

const PARAMS = { minAmount: parseEther('0.01'), maxAmount: parseEther('50'), maxExpiry: 30n * 86400n };
const TYPES = [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }];
const dep = readDeployments();
const art = artifact('PocketRequest');
const argsFor = (inst) => [dep.v5_2[inst].factory.address, PARAMS.minAmount, PARAMS.maxAmount, PARAMS.maxExpiry];
const enc = (inst) => encodeAbiParameters(TYPES, argsFor(inst));

async function runtimeMatches(address) {
  const onchain = Buffer.from((await pub.getCode({ address })).slice(2), 'hex');
  const local = Buffer.from(art.deployedBytecode.slice(2), 'hex');
  if (onchain.length !== local.length) return false;
  for (const refs of Object.values(art.immutableReferences)) for (const r of refs) { onchain.fill(0, r.start, r.start + r.length); local.fill(0, r.start, r.start + r.length); }
  return onchain.equals(local);
}

const deployer = await loadDeployer();
const evm = new Evm(deployer);

if (process.argv.includes('--estimate')) {
  const gp = await gasPrice();
  const g = await pub.estimateGas({ account: evm.address, data: art.bytecode + enc('prod').slice(2) });
  console.log(JSON.stringify({ gasPerInstance: String(g), gasPriceWei: String(gp), qorForTwo: formatEther(2n * g * gp) }));
  process.exit(0);
}
if (process.argv.includes('--check')) {
  for (const [inst, c] of Object.entries(dep.ask ?? {})) if (c?.address) console.log(inst, c.address, 'runtime matches local build:', await runtimeMatches(c.address));
  process.exit(0);
}

dep.ask ??= {};
const w = await windowOf(deployer);
if (!w.live || BigInt(w.remainingTxs ?? 0) < 4n) { const o = await openWindow(deployer, { maxTxs: 10, gasCap: 2_500_000n, valueUqor: 0n }); console.log('opened window', o.hash); dep.ask.windowTx = o.hash; }
const startBal = await pub.getBalance({ address: evm.address });
for (const inst of ['prod', 'lab']) {
  if (dep.ask[inst]?.address) { console.log(inst, 'already at', dep.ask[inst].address); continue; }
  const args = enc(inst);
  const est = await pub.estimateGas({ account: evm.address, data: art.bytecode + args.slice(2) });
  const { hash, receipt } = await evm.deploy({ bytecode: art.bytecode, args, gas: (est * 12n) / 10n });
  if (receipt.status !== 'success') throw new Error(`${inst} deploy failed: ${hash}`);
  const address = receipt.contractAddress;
  const ok = await runtimeMatches(address);
  if (!ok) throw new Error(`${inst}: on-chain runtime differs from the build artifact`);
  const rd = (fn) => pub.readContract({ address, abi: art.abi, functionName: fn }).then(String);
  dep.ask[inst] = {
    contract: 'PocketRequest', address, deployTx: hash, deployTxUrl: EXPL + hash, blockNumber: String(receipt.blockNumber), gasUsedReceipt: String(receipt.gasUsed),
    constructorArgs: argsFor(inst).map(String), constructorArgsAbiEncoded: args, factoryOf: `v5_2.${inst}.factory`,
    readBack: { factory: await rd('factory'), minAmount: await rd('minAmount'), maxAmount: await rd('maxAmount'), maxExpiry: await rd('maxExpiry') },
    runtimeCodeBytes: (art.deployedBytecode.length - 2) / 2, runtimeCodeKeccak: keccak256(await pub.getCode({ address })), runtimeMatchesBuildArtifactModuloImmutables: ok,
  };
  writeDeployments(dep);
  console.log(inst, 'PocketRequest', address, 'gas', receipt.gasUsed, hash);
}
dep.ask.note = 'Ask by link: PocketRequest, additive to v5.2 (no v5.2 contract changed). v5.2 Pockets ask (mode 0x41), pay (mode 0x50) and cancel through createDrop / cancelDrop with their own ML-DSA-87 intents.';
dep.ask.deployedAt = new Date().toISOString();
dep.ask.deploySpentQorEvm = qor(startBal - (await pub.getBalance({ address: evm.address })));
dep.ask.build = { solc: '0.8.28', optimizer: { enabled: true, runs: 200 }, evmVersion: 'cancun', bytecodeHash: 'none', cborMetadata: false, reproduce: 'cd contracts-v4 && forge build && node script/deploy-ask.mjs --check' };
writeDeployments(dep);
