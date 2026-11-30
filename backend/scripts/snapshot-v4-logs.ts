// Writes config/v4-log-snapshot.json: every v4 log (factory, drop, pool of each generation) from its deploy block up to
// a recent block. /api/stats serves those blocks from the file and reads only newer blocks from the RPC.
// Read-only: no keys. Run from backend/: npx vite-node scripts/snapshot-v4-logs.ts
import fs from 'node:fs';
import { getConfig } from '../src/config.js';
import { makePublicClient } from '../src/relayer.js';
import { encodeArgs, makeV4Reader, snapKey, v4ScanTargets, type V4LogSnapshot } from '../src/statsv4.js';

const cfg = getConfig();
const pub = makePublicClient(cfg) as any;
const head: bigint = await pub.getBlockNumber();
const toBlock = head - 10n; // a few blocks behind head
const r = makeV4Reader(pub, 9000n, undefined, 12);
const scans: V4LogSnapshot['scans'] = {};
let n = 0;
for (const [address, from] of v4ScanTargets()) {
  const logs = await r.rawScan(address, from, toBlock);
  scans[snapKey(address, from)] = logs.map((l) => ({ e: l.eventName, b: l.blockNumber.toString(), t: l.transactionHash, a: encodeArgs(l.args) }));
  n += logs.length;
}
const out: V4LogSnapshot = { version: 1, toBlock: toBlock.toString(), generatedAt: new Date().toISOString(), scans };
fs.writeFileSync('config/v4-log-snapshot.json', JSON.stringify(out) + '\n');
console.log(`v4 log snapshot: ${n} logs from ${Object.keys(scans).length} contracts, to block ${toBlock}`);
