// Close the deployer's EVM window (hybrid-signed MsgCloseEVMWindow) so the EVM lane stays shut between runs; reverify
// checks it LIVE. Optional: --record <evidence json> appends the close tx as a native row. Secrets never printed.
import fs from 'node:fs';
import { closeEvmWindowMsg } from '@qorechain/sdk';
import { loadDeployer, cosmosTx, windowOf, sleep } from './lib.mjs';

const deployer = await loadDeployer();
const w = await windowOf(deployer);
if (!w.live) { console.log('window already closed'); process.exit(0); }
const r = await cosmosTx(deployer, 'hybrid', [closeEvmWindowMsg(deployer.cosmos)], { gas: '400000', fee: '60000' });
if (r.code !== 0) throw new Error('close window failed code ' + r.code);
await sleep(4000);
const live = !!(await windowOf(deployer)).live;
console.log('window closed', r.transactionHash, 'live', live);
const i = process.argv.indexOf('--record');
if (i > 0) {
  const f = process.argv[i + 1];
  const J = JSON.parse(fs.readFileSync(f, 'utf8'));
  J.rows.push({ step: 'deployer closes its EVM window after the run (hybrid-signed native tx)', hash: r.transactionHash, lane: 'native', status: 'success', outcome: `live after: ${live}` });
  fs.writeFileSync(f, JSON.stringify(J, null, 1) + '\n');
}
