import { describe, expect, it } from 'vitest';
import { channelExposure, channels, deliverMessage, deliverySafety, detectPlatform, mailtoUri, openModeWarning, smsUri, telegramUri, whatsappUri } from '../src/lib/deliver';

const URL_ = 'https://pocket-drop.vercel.app/c/s20#k=' + 'ab'.repeat(32);
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

describe('deliver anywhere', () => {
  it('detects iOS (including iPadOS posing as a Mac), Android and others', () => {
    expect(detectPlatform(IPHONE)).toBe('ios');
    expect(detectPlatform(IPAD_DESKTOP, 5)).toBe('ios');
    expect(detectPlatform(IPAD_DESKTOP, 0)).toBe('other');
    expect(detectPlatform(ANDROID)).toBe('android');
  });
  it('uses sms:&body= on iOS and sms:?body= on Android, with no phone number and the # encoded', () => {
    const m = deliverMessage({ amountText: '0.1', url: URL_, mode: 'Confirmed' });
    const ios = smsUri(m.body, 'ios'); const and = smsUri(m.body, 'android');
    expect(ios.startsWith('sms:&body=')).toBe(true);
    expect(and.startsWith('sms:?body=')).toBe(true);
    for (const u of [ios, and]) { expect(u).not.toContain('#'); expect(u).toContain('%23k%3D'); expect(decodeURIComponent(u.split('body=')[1])).toBe(m.body); }
  });
  it('puts the full link in every channel and the check question only in the message', () => {
    const m = deliverMessage({ amountText: '0.1', url: URL_, mode: 'Confirmed', checkQuestion: '  the street we grew up on  ' });
    expect(m.body).toContain(URL_);
    expect(m.body).toContain('with your answer to: the street we grew up on');
    expect(decodeURIComponent(whatsappUri(m.body).split('text=')[1])).toBe(m.body);
    const tg = new URL(telegramUri(m));
    expect(tg.origin + tg.pathname).toBe('https://t.me/share/url');
    expect(tg.searchParams.get('url')).toBe(URL_);
    expect(tg.searchParams.get('text')).not.toContain(URL_);
    const mail = mailtoUri(m);
    expect(mail.startsWith('mailto:?subject=')).toBe(true);
    expect(decodeURIComponent(mail.split('body=')[1])).toBe(m.body);
  });
  it('Open mode carries no confirm instruction', () => {
    expect(deliverMessage({ amountText: '1', url: URL_, mode: 'Open' }).body).not.toContain('4 words');
  });
  it('lists share only when the browser has it, copy last', () => {
    const m = deliverMessage({ amountText: '1', url: URL_, mode: 'Confirmed' });
    expect(channels(m, 'ios', false).map((c) => c.id)).toEqual(['sms', 'whatsapp', 'telegram', 'email', 'qr', 'copy']);
    expect(channels(m, 'android', true).map((c) => c.id)).toEqual(['sms', 'whatsapp', 'telegram', 'email', 'qr', 'share', 'copy']);
  });
  it('an interceptor can bind but never claim a Confirmed link; Open pays whoever binds', () => {
    expect(deliverySafety('Confirmed')).toMatchObject({ canBind: true, canClaim: false });
    expect(deliverySafety('Open')).toMatchObject({ canBind: true, canClaim: true });
  });
});

describe('who carries the link (judge review: the share URLs reach WhatsApp and Telegram servers)', () => {
  it('names the third party for every channel that carries the full link', () => {
    expect(Object.keys(channelExposure).sort()).toEqual(['email', 'sms', 'telegram', 'whatsapp']);
    expect(channelExposure.whatsapp).toMatch(/WhatsApp/);
    expect(channelExposure.telegram).toMatch(/Telegram/);
  });
  it('Open mode warns on SMS, WhatsApp, Telegram, email, share and copy; not on the in-person QR', () => {
    for (const id of ['sms', 'whatsapp', 'telegram', 'email', 'share', 'copy'] as const) expect(openModeWarning(id)).toMatch(/can claim/);
    expect(openModeWarning('qr')).toBeNull();
  });
  it('the module header no longer claims nothing talks to a server', async () => {
    const src = (await import('node:fs')).readFileSync(new URL('../src/lib/deliver.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/Nothing here talks to a server/);
    expect(src).toMatch(/WhatsApp's or Telegram's servers/);
  });
});
