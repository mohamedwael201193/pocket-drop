import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// The app bundles its own copy of the outside Confirmed claims evidence, so the frontend builds from its own
// root (a deployment that uploads only frontend/ has no docs/). The copy must stay byte-identical to the record.
describe('outside Confirmed claims evidence copy', () => {
  it('src/data/outside-confirmed-v52.json equals docs/evidence/outside-confirmed-v52.json', () => {
    const repo = path.join(process.cwd(), '..');
    const a = fs.readFileSync(path.join(repo, 'docs/evidence/outside-confirmed-v52.json'));
    const b = fs.readFileSync(path.join(process.cwd(), 'src/data/outside-confirmed-v52.json'));
    expect(b.equals(a)).toBe(true);
  });
});
