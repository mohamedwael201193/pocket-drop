import { createPublicClient, formatEther, getAddress, parseEther, type Hex } from 'viem';
import { bech32 } from '@scure/base';
import { dianaChain } from './config';
import { evmReadTransport } from './rpc';

// Safari reports a dropped or rate-limited RPC response as a CORS failure ("access control checks"); retry those reads (B-08)
// Main node first, the FAQ's second Diana node if it fails (lib/rpc.ts).
export const pub = createPublicClient({ chain: dianaChain, transport: evmReadTransport(20_000) });

export { isNetworkFailure } from './netfail';

export const fmtQor = (wei: bigint, digits = 4): string => {
  const n = Number(formatEther(wei));
  const s = n.toFixed(digits);
  return s.includes('.') ? s.replace(/\.?0+$/, '') || '0' : s;
};
export const parseQor = (s: string): bigint | null => {
  if (!/^\d{1,3}(\.\d{1,6})?$/.test(s.trim())) return null;
  try { return parseEther(s.trim()); } catch { return null; }
};

/** qor1... address of the same 20 bytes as the 0x address (QoreChain accounts are eth_secp256k1). */
export function cosmosAddressOf(evm: string): string {
  const bytes = Uint8Array.from(evm.replace(/^0x/, '').match(/../g) ?? [], (x) => parseInt(x, 16));
  return bech32.encode('qor', bech32.toWords(bytes));
}

/** Inverse of cosmosAddressOf: the 0x form of a qor1... address, or null if it is not a 20-byte qor address. */
export function evmAddressOf(cosmos: string): Hex | null {
  try {
    const { prefix, words } = bech32.decode(cosmos.trim() as Parameters<typeof bech32.decode>[0]);
    if (prefix !== 'qor') return null;
    const bytes = bech32.fromWords(words);
    if (bytes.length !== 20) return null;
    return getAddress(`0x${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`);
  } catch {
    return null;
  }
}

export async function chainNow(): Promise<number> {
  try { return Number((await pub.getBlock()).timestamp); } catch { return Math.floor(Date.now() / 1000); }
}
export const getBalance = (address: Hex) => pub.getBalance({ address });

/** Code size and balance of any address (contract or account), for the /check address view. */
export async function accountFacts(address: Hex): Promise<{ contract: boolean; codeBytes: number; balance: string }> {
  const [code, bal] = await Promise.all([pub.getCode({ address }), pub.getBalance({ address })]);
  const codeBytes = code && code !== '0x' ? (code.length - 2) / 2 : 0;
  return { contract: codeBytes > 0, codeBytes, balance: formatEther(bal) };
}
