// live-drift.mjs: does the deployed site say what the repo says? Plain Node 20+, no install, read-only.
// Reads the production page, follows its JS chunks, finds the Foundry total the bundle ships (v4.json "tests"),
// and compares it with src/data/v4.json in this checkout. Exit 1 on a mismatch, with both numbers printed.
//   node frontend/scripts/live-drift.mjs [--site https://pocket-drop.vercel.app]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const site = (args.includes('--site') ? args[args.indexOf('--site') + 1] : 'https://pocket-drop.vercel.app').replace(/\/+$/, '');
const repo = JSON.parse(readFileSync(join(here, '..', 'src', 'data', 'v4.json'), 'utf8')).tests;

const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return r.text(); };
const seen = new Set();
const queue = [...(await get(`${site}/`)).matchAll(/\/?assets\/[\w.-]+\.js/g)].map((m) => m[0].replace(/^\//, ''));
let live = null;
while (queue.length && live === null && seen.size < 200) {
  const a = queue.shift();
  if (seen.has(a)) continue;
  seen.add(a);
  const js = await get(`${site}/${a}`);
  const m = js.match(/\{total:(\d+),unit:(\d+),fuzz:(\d+)/);
  if (m) live = { total: Number(m[1]), unit: Number(m[2]), fuzz: Number(m[3]), chunk: a };
  for (const n of js.matchAll(/assets\/[\w.-]+\.js/g)) if (!seen.has(n[0])) queue.push(n[0]);
}
if (!live) { console.log(`live-drift: no Foundry total found in ${seen.size} chunks of ${site}`); process.exit(1); }
const same = live.total === repo.total && live.unit === repo.unit && live.fuzz === repo.fuzz;
console.log(`live-drift: ${site} ships ${live.total} Foundry tests (${live.unit} unit, ${live.fuzz} fuzz; ${live.chunk}); repo says ${repo.total} (${repo.unit} unit, ${repo.fuzz} fuzz): ${same ? 'same' : 'DRIFT'}`);
process.exit(same ? 0 : 1);
