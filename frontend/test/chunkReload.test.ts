import { describe, expect, it } from 'vitest';
import { isChunkLoadError, reloadOnce } from '../src/lib/chunkReload';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('stale chunk reload', () => {
  it('recognises chunk-load failures from Chrome, Safari and Firefox, and a chunk served as HTML', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/recipient-abc.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new TypeError("Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of \"text/html\"."))).toBe(true);
    expect(isChunkLoadError(new Error('execution reverted'))).toBe(false);
  });
  it('reloads once per minute at most', () => {
    const s = mem(); let n = 0; const r = () => { n++; };
    expect(reloadOnce(1_000_000, s, r)).toBe(true);
    expect(reloadOnce(1_030_000, s, r)).toBe(false);
    expect(reloadOnce(1_070_000, s, r)).toBe(true);
    expect(n).toBe(2);
  });
});
