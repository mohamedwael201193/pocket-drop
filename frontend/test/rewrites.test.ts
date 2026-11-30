import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const vercel = JSON.parse(readFileSync(resolve(__dirname, '../vercel.json'), 'utf8')) as { rewrites: { source: string; destination: string }[] };
const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8');
// Vercel path-to-regexp sources here are plain regex groups; anchor them like Vercel does.
const rx = vercel.rewrites.map((r) => new RegExp(`^${r.source}$`));
const rewritten = (p: string) => rx.some((r) => r.test(p));

describe('vercel rewrites', () => {
  it('send every app route to index.html', () => {
    const paths = [...app.matchAll(/path="([^"*]+)"/g)].map((m) => m[1].replace(/:[a-z]+/gi, 'x')).filter((p) => p !== '/');
    expect(paths.length).toBeGreaterThan(15);
    for (const p of paths) expect(rewritten(p), p).toBe(true);
    expect(rewritten('/pool/s7')).toBe(true);
    expect(rewritten('/check/0xabc')).toBe(true);
  });
  it('never send /assets/* or unknown paths to index.html (a stale chunk must 404, not arrive as HTML)', () => {
    for (const p of ['/assets/recipient-abc123.js', '/assets/index-x.css', '/fonts/a.woff2', '/no-such-page', '/wp-admin', '/sendx', '/poolside']) expect(rewritten(p), p).toBe(false);
  });
});
