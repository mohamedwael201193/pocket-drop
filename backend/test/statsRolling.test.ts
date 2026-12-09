import { describe, expect, it } from 'vitest';
import { newerSnapshot } from '../src/stats.js';
import { loadV4Snapshot, makeV4Reader, snapKey, v4ScanTargets, type V4LogSnapshot } from '../src/statsv4.js';
import { bundledCandidates, loadBundled, upstashSnapStore } from '../src/statsServe.js';

const full = (toBlock: string): V4LogSnapshot => ({ version: 1, toBlock, generatedAt: 'x', scans: Object.fromEntries(v4ScanTargets().map(([a, f]) => [snapKey(a, f), []])) });

describe('rolling v4 snapshot', () => {
  it('picks the newer snapshot that covers every contract', () => {
    expect(newerSnapshot(full('100'), full('200'))?.toBlock).toBe('200');
    expect(newerSnapshot(full('300'), full('200'))?.toBlock).toBe('300');
    const partial = { ...full('900'), scans: {} };
    expect(newerSnapshot(full('100'), partial)?.toBlock).toBe('100');
    expect(newerSnapshot(null, null)).toBeNull();
  });
  it('the committed snapshot covers every contract', () => {
    expect(newerSnapshot(loadV4Snapshot(), null)).not.toBeNull();
  });
  it('exports what it read, cut at toBlock, and nothing before a scan finished', async () => {
    const [addr, from] = v4ScanTargets()[0];
    const logs = [{ eventName: 'PocketDeployed', args: { pocket: '0x1', salt: 5n }, blockNumber: from + 50n, transactionHash: '0xaa' }, { eventName: 'PocketDeployed', args: { pocket: '0x2' }, blockNumber: from + 95n, transactionHash: '0xbb' }];
    const pub = { getBlockNumber: async () => from + 100n, getBalance: async () => 0n, getLogs: async () => logs };
    const r = makeV4Reader(pub, 9000n);
    expect(r.exportSnapshot(from + 90n)).toBeNull();
    await r.events(addr, 'PocketDeployed', from, from + 100n);
    const s = r.exportSnapshot(from + 90n)!;
    expect(s.toBlock).toBe((from + 90n).toString());
    expect(s.scans[snapKey(addr, from)].map((l) => l.b)).toEqual([(from + 50n).toString()]);
  });
  it('the bundled last-good copy loads from the module path, not only the working directory', () => {
    expect(bundledCandidates().length).toBeGreaterThanOrEqual(1);
    expect(loadBundled()).not.toBeNull();
    expect(loadBundled('/nonexistent/x.json')).toBeNull();
  });
  it('the store keeps and returns the snapshot, ignoring junk', async () => {
    let held: string | null = null;
    const f = (async (u: string, o?: { method?: string; body?: string }) => {
      if (o?.method === 'POST') { held = JSON.parse(o.body!)[0][2]; return { ok: true, json: async () => ({}) }; }
      return { ok: true, json: async () => ({ result: held }) };
    }) as unknown as typeof fetch;
    const s = upstashSnapStore('https://x.example', 't', f)!;
    expect(await s.load()).toBeNull();
    await s.save(full('77'));
    expect((await s.load())?.toBlock).toBe('77');
    held = '{"nope":1}';
    expect(await s.load()).toBeNull();
    expect(upstashSnapStore(null, null)).toBeNull();
  });
});
