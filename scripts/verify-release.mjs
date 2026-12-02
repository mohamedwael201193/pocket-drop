// Verify a release: every file at the manifest's commit hashes as listed, the manifest hashes to manifestSha256,
// and the Diana anchor tx (code 0, hybrid signature verified by the chain) carries that hash in its memo.
// usage: node scripts/verify-release.mjs releases/release-manifest-<date>.json   (Node 20+, git; no install)
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';

const REST = process.env.QORE_REST ?? 'https://api-testnet.qore.host';
const m = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let pass = 0, fail = 0;
const check = (ok, label) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); };
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30 });
const listed = git('ls-tree', '-r', '--name-only', '-z', m.commit).toString().split('\0').filter(Boolean).sort();
check(JSON.stringify(listed) === JSON.stringify(m.files.map((f) => f.path)), `the manifest lists exactly the ${listed.length} files of commit ${m.commit.slice(0, 12)}`);
const bad = m.files.filter((f) => sha(git('show', `${m.commit}:${f.path}`)) !== f.sha256);
check(bad.length === 0, `every file's SHA-256 matches${bad.length ? ` (differ: ${bad.slice(0, 3).map((f) => f.path).join(', ')})` : ''}`);
const ms = sha(Buffer.from(JSON.stringify({ project: m.project, commit: m.commit, files: m.files })));
check(ms === m.manifestSha256, `manifest SHA-256 ${ms.slice(0, 16)}… equals manifestSha256`);
const tx = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${m.anchor.tx}`).then((r) => r.json());
const t = tx.tx_response;
check(t?.code === 0, `anchor tx ${m.anchor.tx.slice(0, 12)}… code 0 at height ${t?.height}`);
check(String(tx.tx?.body?.memo ?? '').includes(`sha256:${ms}`), 'anchor memo carries the manifest SHA-256');
const hy = (t?.events ?? []).filter((e) => e.type === 'pqc_hybrid_verify').flatMap((e) => e.attributes).find((a) => a.key === 'status')?.value;
check(hy === 'verified', `the chain verified both signature layers of the anchor (pqc_hybrid_verify status ${hy ?? 'missing'})`);
console.log(`\n${pass} passed, ${fail} failed.`);
process.exit(fail ? 1 : 0);
