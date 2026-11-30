import { insideQorex, qorexBrowseLink } from '../lib/qorexLink';

/** "Open in QoreX" for the current page; hidden inside QoreX and when QoreX would refuse the address. */
export function OpenInQorex({ url, testId = 'open-in-qorex' }: { url?: string; testId?: string }) {
  if (typeof window === 'undefined' || insideQorex()) return null;
  const l = qorexBrowseLink(url ?? window.location.href);
  if (!l) return null;
  // QoreX docs (https://docs.qorechain.io/qorex/dapp-integration/, "Testnet"): a dApp cannot switch the wallet's network;
  // "Tell your users to switch before opening your testnet page." App: Settings, then "Use testnet (developers)".
  return (
    <div className="text-xs text-zinc-600" data-testid={testId} data-form={l.form}>
      <p>
        Have the QoreX app on this phone? <a className="font-medium text-zinc-800 underline" href={l.href}>Open this page in QoreX</a>{' '}
        <span className="ml-1 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-amber-900" data-testid={`${testId}-testnet`}>Testnet</span>
      </p>
      <p className="mt-1" data-testid={`${testId}-switch`}>
        Pocket Drop runs on Diana <b>testnet</b> (chain 9800). QoreX opens on mainnet and a page cannot switch it, so first switch QoreX: <b>Settings → Use testnet (developers)</b>. A TESTNET banner then shows in the app.
        {l.form === 'app' ? ' The link key stays on this phone: the app link is never sent to a server.' : ''}
      </p>
    </div>
  );
}
