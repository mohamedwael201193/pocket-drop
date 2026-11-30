import { describe, expect, it } from 'vitest';
import { txUrl, addrUrl, restTxUrl, isEvmHash } from '../src/lib/config';
import { explorerTx } from '../src/landing/links';

const EVM = '0xe83979b1c34beac28df888c20bb732b9f58b897d448c46d0dd091f318bf439a9';
const COSMOS = 'D509C6017E5D05405F5DE55295A15F3DA59A6E598317C5743305A6858CCC1A37';
const ADDR = '0xa5BFb1edE77C41d91450a0a918D3d5775a178f24';

// Public explorers open on mainnet and take no network parameter, so a link there shows "Transaction not found" for a
// Diana hash. Every link opens the app's /check page, which reads Diana directly.
describe('tx and address links', () => {
  it('opens native (Cosmos) hashes on /check', () => {
    expect(txUrl(COSMOS)).toBe(`/check/${COSMOS}`);
    expect(explorerTx(COSMOS)).toBe(`/check/${COSMOS}`);
  });
  it('opens EVM hashes on /check', () => {
    expect(isEvmHash(EVM)).toBe(true);
    expect(isEvmHash(COSMOS)).toBe(false);
    expect(txUrl(EVM)).toBe(`/check/${EVM}`);
    expect(explorerTx(EVM)).toBe(`/check/${EVM}`);
  });
  it('opens addresses on /check and raw native records on the Diana REST endpoint', () => {
    expect(addrUrl(ADDR)).toBe(`/check/${ADDR}`);
    expect(restTxUrl(COSMOS)).toBe(`https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/${COSMOS}`);
  });
  it('never links to a mainnet-default explorer', () => {
    for (const u of [txUrl(EVM), txUrl(COSMOS), addrUrl(ADDR), explorerTx(COSMOS)]) expect(u).not.toMatch(/explore\.qore\.network/);
  });
});
