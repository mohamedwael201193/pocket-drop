// A chunk from an older build that is gone after a redeploy (or one that a cache served as index.html) makes a dynamic
// import fail. Reload once to fetch the current build instead of hanging. Guarded so a real outage cannot loop.
const FLAG = 'pd.chunk-reload-at';
const CHUNK_ERR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|is not a valid JavaScript MIME type|Expected a JavaScript.*module script/i;

export const isChunkLoadError = (e: unknown): boolean => CHUNK_ERR.test(String((e as Error)?.message ?? e));

/** Reload unless this tab already reloaded for a chunk in the last 60 s. Returns true when a reload was started. */
export function reloadOnce(now = Date.now(), store: Pick<Storage, 'getItem' | 'setItem'> | null = typeof sessionStorage === 'undefined' ? null : sessionStorage, reload: () => void = () => window.location.reload()): boolean {
  try {
    const last = Number(store?.getItem(FLAG) ?? 0);
    if (now - last < 60_000) return false;
    store?.setItem(FLAG, String(now));
  } catch { /* storage blocked: still try once */ }
  reload();
  return true;
}

/** Vite fires `vite:preloadError` when a dynamic import's chunk fails (https://vite.dev/guide/build#load-error-handling). */
export function installChunkReload() {
  window.addEventListener('vite:preloadError', (e) => { if (reloadOnce()) e.preventDefault(); });
  window.addEventListener('unhandledrejection', (e) => { if (isChunkLoadError(e.reason) && reloadOnce()) e.preventDefault(); });
}
