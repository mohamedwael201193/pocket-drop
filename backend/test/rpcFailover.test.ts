import { describe, expect, it } from 'vitest';
import { EVM_RPC_2, makePublicClient, readRpcs } from '../src/relayer.js';

describe('relayer read RPC failover', () => {
  it('tries the configured node first, then the second Diana node', () => {
    expect(readRpcs('https://evm-testnet.qore.host')).toEqual(['https://evm-testnet.qore.host', EVM_RPC_2]);
  });
  it('does not list the second node twice', () => {
    expect(readRpcs(EVM_RPC_2)).toEqual([EVM_RPC_2]);
  });
  it('the public client uses a fallback transport', () => {
    const pub = makePublicClient({ evmRpc: 'https://evm-testnet.qore.host' });
    expect(pub.transport.type).toBe('fallback');
  });
});
