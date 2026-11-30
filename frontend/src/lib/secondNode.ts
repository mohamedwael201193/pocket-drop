// Second-node cross-check for /check. The QoreChain FAQ lists a second Diana node (same operator, full history from
// block 8,790,799): EVM JSON-RPC at evm-testnet-2.qore.host and Cosmos REST at api-testnet-2.qore.host. Both answer with
// CORS *, so the browser asks it directly: same block and same result on two nodes, without our API in between.
export const EVM_RPC_2 = 'https://evm-testnet-2.qore.host';
export const REST_2 = 'https://api-testnet-2.qore.host';

export type SecondNode =
  | { state: 'match'; height: bigint; ok: boolean; url: string }
  | { state: 'mismatch'; height: bigint | null; ok: boolean | null; url: string; why: string }
  | { state: 'missing'; url: string }
  | { state: 'unreachable'; url: string; why: string };

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export async function secondNodeCheck(hash: string, height: bigint, ok: boolean, f: Fetch = fetch, timeoutMs = 8000): Promise<SecondNode> {
  const evm = hash.startsWith('0x');
  const url = evm ? EVM_RPC_2 : `${REST_2}/cosmos/tx/v1beta1/txs/${hash.toUpperCase()}`;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    let h2: bigint | null = null;
    let ok2: boolean | null = null;
    if (evm) {
      const r = await f(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getTransactionReceipt', params: [hash] }) });
      if (!r.ok) return { state: 'unreachable', url, why: `HTTP ${r.status}` };
      const j = (await r.json()) as { result?: { blockNumber: string; status: string } | null };
      if (!j.result) return { state: 'missing', url };
      h2 = BigInt(j.result.blockNumber);
      ok2 = j.result.status === '0x1';
    } else {
      const r = await f(url, { signal: ctl.signal });
      if (r.status === 404 || r.status === 400) return { state: 'missing', url };
      if (!r.ok) return { state: 'unreachable', url, why: `HTTP ${r.status}` };
      const j = (await r.json()) as { tx_response?: { height: string; code: number } };
      if (!j.tx_response) return { state: 'missing', url };
      h2 = BigInt(j.tx_response.height);
      ok2 = j.tx_response.code === 0;
    }
    if (h2 === height && ok2 === ok) return { state: 'match', height: h2, ok: ok2, url };
    return { state: 'mismatch', height: h2, ok: ok2, url, why: h2 !== height ? `block ${h2} there, ${height} here` : `result ${ok2 ? 'succeeded' : 'failed'} there` };
  } catch (e) {
    return { state: 'unreachable', url, why: (e as Error).name === 'AbortError' ? `no answer in ${timeoutMs / 1000} s` : (e as Error).message };
  } finally {
    clearTimeout(t);
  }
}
