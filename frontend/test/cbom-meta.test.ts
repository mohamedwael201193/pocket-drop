import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import meta from '../src/data/cbom-meta.json';

const root = path.join(process.cwd(), '..');

describe('CBOM date on /proof', () => {
  it('matches the timestamp of the committed docs/cbom/cbom.json', () => {
    const bom = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'cbom', 'cbom.json'), 'utf8')) as { metadata: { timestamp: string } };
    expect(meta.timestamp).toBe(bom.metadata.timestamp);
  });
});

// CBOM drift gate: docs/cbom/scan.sh records the SHA-256 of every Solidity file it scanned. If a contract changes
// (or one is added or removed) without re-running the scan, the committed CBOM no longer describes the code.
function solFiles(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    return e.isDirectory() ? solFiles(rel) : e.name.endsWith('.sol') ? [rel] : [];
  });
}

describe('CBOM source-hash drift gate', () => {
  const recorded = new Map(fs.readFileSync(path.join(root, 'docs', 'cbom', 'sources.sha256'), 'utf8').trim().split('\n')
    .map((l) => { const [h, f] = l.split(/\s+\*?/); return [f, h] as const; }));
  const now = [...solFiles('contracts-v4/src'), ...solFiles('contracts/src')];
  it('the same set of Solidity files was scanned', () => {
    expect(now.slice().sort()).toEqual([...recorded.keys()].sort());
  });
  it('no scanned Solidity file changed since the scan (re-run sh docs/cbom/scan.sh)', () => {
    for (const f of now) {
      const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex');
      expect(h, f).toBe(recorded.get(f));
    }
  });
});
