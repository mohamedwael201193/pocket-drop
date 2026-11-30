// Channel glyphs for "Deliver anywhere": drawn for Pocket Drop (24 px grid, 1.75 stroke, round joins), not brand logos.
import type { ChannelId } from '../lib/deliver';

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const paths: Record<ChannelId, JSX.Element> = {
  sms: <><path {...P} d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.4c-.4.3-.8 0-.8-.4V16.3A2.5 2.5 0 0 1 4 14Z" /><circle cx="8.5" cy="10" r="1.1" fill="currentColor" /><circle cx="12" cy="10" r="1.1" fill="currentColor" /><circle cx="15.5" cy="10" r="1.1" fill="currentColor" /></>,
  whatsapp: <><path {...P} d="M12 3.8a8.2 8.2 0 0 0-7.1 12.3L3.8 20.2l4.2-1.1A8.2 8.2 0 1 0 12 3.8Z" /><path {...P} d="M9.2 8.6c.3-.4.8-.4 1 0l.7 1.5c.1.3 0 .6-.2.8l-.4.4c.5 1.1 1.4 2 2.5 2.5l.4-.4c.2-.2.5-.3.8-.2l1.5.7c.4.2.4.7 0 1-.6.6-1.5.9-2.4.6a7.3 7.3 0 0 1-4.5-4.5c-.3-.9 0-1.8.6-2.4Z" /></>,
  telegram: <><path {...P} d="M20.2 4.6 3.9 11c-.7.3-.7 1.2 0 1.4l4 1.4 1.6 5c.2.6.9.8 1.4.3l2.3-2.2 4.2 3.1c.5.4 1.3.1 1.4-.6l2.5-12.8c.1-.8-.5-1.3-1.1-1Z" /><path {...P} d="m8 13.8 8.6-5.6-6.3 6.6-.6 3.6" /></>,
  email: <><rect {...P} x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path {...P} d="m4.5 7 6.6 5.2c.5.4 1.3.4 1.8 0L19.5 7" /></>,
  qr: <><rect {...P} x="4" y="4" width="6" height="6" rx="1.2" /><rect {...P} x="14" y="4" width="6" height="6" rx="1.2" /><rect {...P} x="4" y="14" width="6" height="6" rx="1.2" /><path {...P} d="M14 14h2.5v2.5H14zM18.5 14H20M14 19.5V20M17 18.5h3V20M6.6 6.6h.8v.8h-.8zM16.6 6.6h.8v.8h-.8zM6.6 16.6h.8v.8h-.8z" /></>,
  share: <><path {...P} d="M12 14.5V3.8M8.2 7.4 12 3.6l3.8 3.8" /><path {...P} d="M8 10.5H6.5A2.5 2.5 0 0 0 4 13v4.5A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V13a2.5 2.5 0 0 0-2.5-2.5H16" /></>,
  copy: <><rect {...P} x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" /><path {...P} d="M15.5 8.5V6.5A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2" /></>,
};

export function ChannelIcon({ id, className }: { id: ChannelId; className?: string }) {
  return <svg viewBox="0 0 24 24" width="1em" height="1em" className={className} aria-hidden="true" focusable="false">{paths[id]}</svg>;
}

/** Shield with a key-lock, used by the "Intercepted? Still safe" explainer. */
export function ShieldGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" className={className} aria-hidden="true" focusable="false">
      <path {...P} d="M12 3.5 5 6v5.6c0 4.3 2.9 7.7 7 8.9 4.1-1.2 7-4.6 7-8.9V6Z" />
      <path {...P} d="m9 12 2.2 2.2L15.4 10" />
    </svg>
  );
}
