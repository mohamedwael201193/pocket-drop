// Release manifest: SHA-256 of every file tracked at one commit, plus the manifest's own SHA-256.
// usage: node scripts/release-manifest.mjs <commit> releases/release-manifest-<date>.json
// Read-only (git show); no network, no keys.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';

const [commit = 'HEAD', out] = process.argv.slice(2);
const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30 });
const full = git('rev-parse', commit).toString().trim();
const files = git('ls-tree', '-r', '--name-only', '-z', full).toString().split('\0').filter(Boolean).sort();
const rows = files.map((p) => ({ path: p, sha256: crypto.createHash('sha256').update(git('show', `${full}:${p}`)).digest('hex') }));
export const manifestBytes = (m) => Buffer.from(JSON.stringify({ project: m.project, commit: m.commit, files: m.files }));
const m = { project: 'pocket-drop', commit: full, files: rows };
const sha = crypto.createHash('sha256').update(manifestBytes(m)).digest('hex');
const doc = { ...m, fileCount: rows.length, manifestSha256: sha, hashedOver: 'JSON.stringify({ project, commit, files }) as UTF-8' };
if (out) fs.writeFileSync(out, JSON.stringify(doc, null, 1) + '\n');
console.log(`commit ${full.slice(0, 12)}  files ${rows.length}  manifest sha256 ${sha}`);
