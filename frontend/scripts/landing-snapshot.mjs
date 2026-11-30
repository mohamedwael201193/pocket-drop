// Refresh the landing's labelled fallback (src/landing/data/snapshot.json) from the production API, keeping only the
// fields the landing reads. The landing shows it, tagged "Recorded snapshot" with its time, only until the API answers.
//   node scripts/landing-snapshot.mjs [api base]
import fs from 'node:fs';
const API = process.argv[2] ?? 'https://pocket-drop-api.vercel.app';
const OUT = new URL('../src/landing/data/snapshot.json', import.meta.url);
const get = async (p) => { const r = await fetch(API + p, { headers: { 'user-agent': 'pd-snapshot' } }); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.json(); };
const [h, s, q] = await Promise.all([get('/api/health'), get('/api/stats'), get('/api/qday')]);
const inst = (i) => ({ pockets: i.pockets, drops: i.drops, pools: i.pools, hybridRelayEvents: i.hybridRelayEvents, distinctAccounts: { all: i.distinctAccounts?.all } });
const v4 = Object.fromEntries(Object.entries(s.v4 ?? {}).filter(([, i]) => i && typeof i === 'object' && 'pockets' in i).map(([k, i]) => [k, inst(i)]));
const out = {
  capturedAt: new Date().toISOString(),
  health: { headBlock: String(h.headBlock), relay: { mode: h.relay?.mode, classicalPathOpen: !!h.relay?.classicalPathOpen } },
  stats: { v4 },
  qday: {
    baits: (q.baits ?? []).map(({ id, description, pocket, pocketWei, deployed, alarm }) => ({ id, description, pocket, pocketWei, deployed, alarm })),
    alarm: { raised: !!q.alarm?.raised },
    log: Object.fromEntries(['onChain', 'teamBot'].map((k) => [k, { rows: (q.log?.[k]?.rows ?? []).filter((r) => r.failed).map(({ tx, height, bait, call, failed, lane, time }) => ({ tx, height, bait, call, failed, lane, time })) }])),
  },
};
if (!Number(out.health.headBlock) || out.qday.baits.length !== 5) throw new Error('unexpected API answer; snapshot not written');
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('snapshot at block', out.health.headBlock, 'pockets', Object.values(v4).reduce((n, i) => n + i.pockets, 0), 'refused rows', out.qday.log.onChain.rows.length);
