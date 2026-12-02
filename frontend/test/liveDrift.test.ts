import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import v4 from '../src/data/v4.json';

// scripts/live-drift.mjs finds the deployed Foundry total by matching `{total:N,unit:N,fuzz:N` in the
// minified bundle. The minifier keeps key order, so the three keys must stay first and in this order.
describe('live-drift contract with v4.json', () => {
  it('v4.json "tests" starts with total, unit, fuzz', () => {
    expect(Object.keys(v4.tests).slice(0, 3)).toEqual(['total', 'unit', 'fuzz']);
  });

  it('the script pattern matches the minified form of v4.json "tests"', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'live-drift.mjs'), 'utf8');
    const re = new RegExp(src.match(/js\.match\(\/(.+?)\/\)/)![1]);
    const minified = JSON.stringify(v4.tests).replace(/"(\w+)":/g, '$1:');
    const m = minified.match(re);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(v4.tests.total);
    expect(Number(m![2])).toBe(v4.tests.unit);
    expect(Number(m![3])).toBe(v4.tests.fuzz);
  });
});
