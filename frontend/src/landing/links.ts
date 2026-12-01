// Landing-only constants. Kept free of viem and of the app's config module so the landing chunk stays small.
import { PUBLIC_POOL_PATH } from '../lib/publicPool';

export const API_BASE: string = import.meta.env.VITE_API_BASE || 'https://pocket-drop-api.vercel.app';
export const SOURCE_URL = 'https://github.com/mohamedwael201193/pocket-drop';
// Public explorers open on mainnet with no network parameter, so every hash opens /check (reads Diana directly).
export const explorerTx = (h: string) => `/check/${h}`;
/** The public sample Drop Pool (funded by the builder): "Claim a sample slot" opens /pool, which resolves the current pool. */
export const SAMPLE_PATH: string = PUBLIC_POOL_PATH;
/** Dashboard home. */
export const APP_PATH = '/app';
