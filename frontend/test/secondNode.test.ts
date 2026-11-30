import { describe, expect, it } from 'vitest';
import { secondNodeCheck } from '../src/lib/secondNode';

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const EVM = '0x79e998ecc8df58af84f5c2d2ad3ecac62cbe2c64d53163b9b3e5e4680b9875a0';
const COSMOS = 'eda8eaa543125e681fe07b6fd8b7aae6c049b3a364a87d30d183fb74ce0b412d';

describe('second Diana node cross-check', () => {
  it('matches an EVM receipt with the same block and status', async () => {
    const r = await secondNodeCheck(EVM, 11042934n, true, () => json({ result: { blockNumber: '0xa88076', status: '0x1' } }));
    expect(r.state).toBe('match');
  });
  it('flags a different block', async () => {
    const r = await secondNodeCheck(EVM, 11042935n, true, () => json({ result: { blockNumber: '0xa88076', status: '0x1' } }));
    expect(r.state).toBe('mismatch');
  });
  it('reads a native tx from REST, upper-casing the hash', async () => {
    let seen = '';
    const r = await secondNodeCheck(COSMOS, 11042933n, true, (u) => { seen = u; return json({ tx_response: { height: '11042933', code: 0 } }); });
    expect(seen).toBe(`https://api-testnet-2.qore.host/cosmos/tx/v1beta1/txs/${COSMOS.toUpperCase()}`);
    expect(r.state).toBe('match');
  });
  it('reports missing and unreachable separately', async () => {
    expect((await secondNodeCheck(EVM, 1n, true, () => json({ result: null }))).state).toBe('missing');
    expect((await secondNodeCheck(COSMOS, 1n, true, () => json({}, 404))).state).toBe('missing');
    expect((await secondNodeCheck(COSMOS, 1n, true, () => json({}, 502))).state).toBe('unreachable');
    expect((await secondNodeCheck(EVM, 1n, true, () => Promise.reject(new Error('net')))).state).toBe('unreachable');
  });
});
