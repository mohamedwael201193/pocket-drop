// "Deliver anywhere": hand a personal link to the sender's own apps. Nothing here talks to a server: every channel is a
// URI the sender's device opens (sms:, mailto:, a messenger share URL, the OS share sheet), a QR code drawn in the
// browser, or the clipboard. No phone number is asked for, stored or used as a key. The link key sits after the #, which a
// browser never sends to our servers; the message still travels through the app the sender picks, which is why the
// Confirmed mode matters: whoever reads the message can only bind, never claim (see deliverySafety below).

export type Platform = 'ios' | 'android' | 'other';
export type ChannelId = 'sms' | 'whatsapp' | 'telegram' | 'email' | 'qr' | 'share' | 'copy';

/** iPhone, iPad (also iPadOS that reports a Mac with touch), iPod: iOS. Android: Android. Anything else: other. */
export function detectPlatform(ua: string, maxTouchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export interface DeliverMessage { subject: string; body: string; text: string; url: string }

/** The words the sender sends. `checkQuestion` is optional and only ever lives inside this message: it is the question
 *  the recipient answers when they send their 4 words back, so the sender knows the words come from the right person. */
export function deliverMessage(o: { amountText: string; url: string; mode: 'Confirmed' | 'Open'; checkQuestion?: string }): DeliverMessage {
  const q = (o.checkQuestion ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const lead = `I sent you ${o.amountText} testnet QOR on QoreChain. No wallet needed, just open this link:`;
  const after = o.mode === 'Confirmed'
    ? ` It shows you 4 words: send them back to me${q ? `, with your answer to: ${q}` : ''}. The money moves only after I check them.`
    : '';
  return { subject: `${o.amountText} testnet QOR for you (Pocket Drop)`, text: lead, url: o.url, body: `${lead} ${o.url}${after}` };
}

const enc = encodeURIComponent;

/** sms: with a prefilled body. iOS reads `sms:&body=`, Android `sms:?body=` (no recipient: the sender picks the contact
 *  in their own Messages app). `other` uses the RFC 5724 form `sms:?body=`. */
export function smsUri(body: string, platform: Platform): string {
  return platform === 'ios' ? `sms:&body=${enc(body)}` : `sms:?body=${enc(body)}`;
}
export const whatsappUri = (body: string) => `https://wa.me/?text=${enc(body)}`;
/** Telegram's documented share URL: https://t.me/share/url?url=<url>&text=<text>. */
export const telegramUri = (m: DeliverMessage) => `https://t.me/share/url?url=${enc(m.url)}&text=${enc(m.body.replace(` ${m.url}`, ''))}`;
export const mailtoUri = (m: DeliverMessage) => `mailto:?subject=${enc(m.subject)}&body=${enc(m.body)}`;

export interface Channel { id: ChannelId; label: string; href?: string; hint: string }

/** The channels in the order shown. `share` only when the browser has navigator.share. */
export function channels(m: DeliverMessage, platform: Platform, canShare: boolean): Channel[] {
  const list: Channel[] = [
    { id: 'sms', label: 'Text message', href: smsUri(m.body, platform), hint: 'Opens Messages on this phone' },
    { id: 'whatsapp', label: 'WhatsApp', href: whatsappUri(m.body), hint: 'Opens WhatsApp' },
    { id: 'telegram', label: 'Telegram', href: telegramUri(m), hint: 'Opens Telegram' },
    { id: 'email', label: 'Email', href: mailtoUri(m), hint: 'Opens your mail app' },
    { id: 'qr', label: 'QR code', hint: 'Show it to scan in person' },
  ];
  if (canShare) list.push({ id: 'share', label: 'More apps', hint: 'Your phone\'s share sheet' });
  list.push({ id: 'copy', label: 'Copy', hint: 'Paste it anywhere' });
  return list;
}

/** What an interceptor (SIM swap, recycled number, forwarded chat, shoulder-surfed QR) can and cannot do, per mode.
 *  Source: PocketDrop v5.2 (frozen) bind / confirm / claim; claim needs the bound key's ML-DSA-87 signature and, in
 *  Confirmed mode, the sender's ML-DSA-87-signed confirm of that exact key (CONFIRM_DROP intent). */
export const deliverySafety = (mode: 'Confirmed' | 'Open') => mode === 'Confirmed'
  ? { canBind: true, canClaim: false, why: 'The money moves only after you confirm the 4 words of the key that bound it, with your own post-quantum signature. An interceptor\'s key shows different words, so you cancel and send a new link.' }
  : { canBind: true, canClaim: true, why: 'Open mode pays whoever binds first. Use it only with a channel you trust, or switch to Confirmed.' };
