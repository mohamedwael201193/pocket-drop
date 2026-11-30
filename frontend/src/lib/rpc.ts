// EVM read transport with failover. The QoreChain FAQ ("Is there a second, independently operated RPC for the testnet?",
// build.qorechain.io/faq) lists a second Diana node on its own machine, provider region and network path:
// evm-testnet-2.qore.host (same chain id 9800, same operator). Reads go to the main node first and move to node 2 only when
// the main node errors or times out (viem `fallback`, https://viem.sh/docs/clients/transports/fallback); a contract revert is
// not a transport error, so it never switches nodes. Writes are unchanged: relays are hybrid-signed native txs sent by the API.
import { fallback, http, type Transport } from 'viem';
import { EVM_RPC } from './config';
import { EVM_RPC_2 } from './secondNode';

export const EVM_RPCS: readonly string[] = EVM_RPC === EVM_RPC_2 ? [EVM_RPC] : [EVM_RPC, EVM_RPC_2];

export const evmReadTransport = (timeout: number): Transport =>
  fallback(EVM_RPCS.map((url) => http(url, { retryCount: 2, retryDelay: 400, timeout })), { retryCount: 1 });
