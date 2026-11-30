import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { EVM_RPCS, evmReadTransport } from '../src/lib/rpc';
import { dianaChain } from '../src/lib/config';

describe('EVM read failover', () => {
  it('reads from the main Diana node first, then the second node', () => {
    expect(EVM_RPCS[0]).toBe('https://evm-testnet.qore.host');
    expect(EVM_RPCS).toContain('https://evm-testnet-2.qore.host');
  });
  it('builds a fallback transport over every node', () => {
    const t = evmReadTransport(5_000)({ chain: dianaChain });
    expect(t.config.type).toBe('fallback');
    expect((t.value as { transports: unknown[] }).transports).toHaveLength(EVM_RPCS.length);
  });
  it('the CSP lets the browser reach every node it may fail over to', () => {
    const csp = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
    for (const url of EVM_RPCS) expect(csp).toContain(url);
  });
});
