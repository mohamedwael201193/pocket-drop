import { defineChain } from 'viem';

const env = import.meta.env;
export const API_BASE: string = env.VITE_API_BASE || 'https://pocket-drop-api.vercel.app';
export const EVM_RPC: string = env.VITE_EVM_RPC || 'https://evm-testnet.qore.host';
// CometBFT RPC and Cosmos REST go through the relayer's key-less CORS proxy (these hosts send no CORS headers).
export const COSMOS_RPC = `${API_BASE}/rpc`;
export const COSMOS_REST = `${API_BASE}/rest`;
export const POCKETDROP_ADDRESS = (env.VITE_POCKETDROP_ADDRESS || '0x29f53b4b8031e7ba1785dc8c7a1c0be413a4bd97') as `0x${string}`;
export const LAB_ADDRESS = (env.VITE_LAB_ADDRESS || '0xce1912ed9d310f1973a88e7ff6aa56f6d76c9a67') as `0x${string}`;
export const CHAIN_ID = 9800;
export const COSMOS_CHAIN_ID = 'qorechain-diana';
export const EXPLORER = 'https://explore.qore.network';
export const FAUCET_URL = 'https://dashboard.qorechain.io/faucet';
export const SOURCE_URL = 'https://github.com/mohamedwael201193/pocket-drop';
export const TESTNET_BADGE = 'Testnet — Diana, no monetary value';

export const isEvmHash = (hash: string) => /^0x[0-9a-fA-F]{64}$/.test(hash);
// Public explorers open on mainnet and take no network parameter (docs.qorechain.io/dashboard/explorer: the network is picked
// in the header and remembered in the browser; explore.qore.network looks up native ids only). So every transaction and address
// link opens this app's /check page, which reads Diana directly: EVM and native hashes, Pockets and plain accounts.
export const txUrl = (hash: string) => `/check/${hash}`;
export const addrUrl = (addr: string) => `/check/${addr}`;
/** Raw Diana REST record of a native transaction (always testnet). */
export const restTxUrl = (hash: string) => `https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/${hash}`;

export const dianaChain = defineChain({
  id: CHAIN_ID,
  name: 'QoreChain Diana Testnet',
  nativeCurrency: { name: 'QOR', symbol: 'QOR', decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
  blockExplorers: { default: { name: 'Qore Explorer', url: EXPLORER } },
  testnet: true,
});

// Contract limits (immutable constructor args of the deployed instance, read back in deployments/diana.json; RECORDED).
export const LIMITS = {
  minEscrowQor: 0.1,
  maxAmountQor: 50,
  maxDripQor: 0.6,
  maxExpirySeconds: 2_592_000,
  bindTimeoutSeconds: 3600,
} as const;
