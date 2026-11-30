// Ask by link: the review screen calls an ask an ask and a payment "Pay request #id" (never "create a drop"),
// the note hash matches the contract's keccak256(bytes(note)), and the link carries no address and no secret.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { keccak256, parseEther, toBytes, toHex, type Hex } from 'viem';
import { describeIntent } from '../src/lib/clearsign';
import { ACT, params } from '../src/lib/intents';
import { ASK_LIMITS, MODE_ASK, MODE_PAY, PAY_STATUS_TEXT, ZERO32, askAddress, askEnvOf, askUrl, noteHashOf } from '../src/lib/ask';
import data from '../src/data/ask.json';

const V = '0x00000000000000000000000000000000000a0a01' as Hex;
const REQ = askAddress('prod')!;
const lines = (c: { lines: { k: string; v: string }[] }) => Object.fromEntries(c.lines.map((l) => [l.k, l.v]));

describe('Ask by link', () => {
  it('addresses match contracts-v4/deployments/diana.json and are only on the current generation', () => {
    const d = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'contracts-v4', 'deployments', 'diana.json'), 'utf8')).ask;
    expect(REQ.toLowerCase()).toBe(d.prod.address.toLowerCase());
    expect(askAddress('lab')!.toLowerCase()).toBe(d.lab.address.toLowerCase());
    expect(data.instances.prod.factory.toLowerCase()).toBe(d.prod.readBack.factory.toLowerCase());
    expect(askEnvOf(REQ)).toBe('prod');
    expect(askEnvOf(V)).toBeNull();
    expect(MODE_ASK).toBe(0x41); expect(MODE_PAY).toBe(0x50);
    expect(ASK_LIMITS.min).toBe(parseEther('0.01'));
  });

  it('an ask reads "Ask for QOR by link", shows the amount and that nothing leaves the Pocket', () => {
    const nh = noteHashOf('dinner');
    const p = params.createDrop(REQ, nh, MODE_ASK, 1_900_000_000n, parseEther('0.2'), 0n, 0n);
    const c = describeIntent({ action: ACT.CREATE_DROP, vault: V, nonce: 1n, deadline: 1_900_000_000n, params: p });
    const m = lines(c);
    expect(c.title).toBe('Ask for QOR by link');
    expect(m['Amount you ask for']).toBe('0.2 QOR (200000000000000000 wei)');
    expect(m['Leaving your Pocket now']).toBe('0 QOR (0 wei)');
    expect(m['Note hash (keccak256 of your note)']).toBe(nh);
    expect(JSON.stringify(c).toLowerCase()).not.toContain('drop');
  });

  it('a payment reads "Pay request #id" with the amount, never "create a drop" or "payment link"', () => {
    const p = params.createDrop(REQ, toHex(7n, { size: 32 }), MODE_PAY, 0n, parseEther('0.2'), 0n, parseEther('0.2'));
    const c = describeIntent({ action: ACT.CREATE_DROP, vault: V, nonce: 2n, deadline: 1_900_000_000n, params: p });
    expect(c.title).toBe('Pay request #7');
    expect(lines(c)['Amount you pay']).toBe('0.2 QOR (200000000000000000 wei)');
    expect(lines(c)['Request id']).toBe('7');
    expect(JSON.stringify(c).toLowerCase()).not.toMatch(/create a|payment link|drop contract/);
  });

  it('a cancel on the request contract reads "Cancel your request #id"; a normal drop is unchanged', () => {
    const c = describeIntent({ action: ACT.CANCEL_DROP, vault: V, nonce: 3n, deadline: 1_900_000_000n, params: params.cancel(REQ, 4n) });
    expect(c.title).toBe('Cancel your request #4');
    const other = '0xf0103854937897d6D117F947046d53FBc66A2639' as Hex;
    const n = describeIntent({ action: ACT.CREATE_DROP, vault: V, nonce: 4n, deadline: 1_900_000_000n, params: params.createDrop(other, ZERO32, 0x50, 0n, 0n, 0n, 1n) });
    expect(n.title).toBe('Create a payment link');
  });

  it('note hash = keccak256(utf8 bytes), zero for no note; the link has the id and note only', () => {
    expect(noteHashOf('  rent  ')).toBe(keccak256(toBytes('rent')));
    expect(noteHashOf('')).toBe(ZERO32);
    const u = askUrl('https://x.test', 'prod', 12n, 'rent & food');
    expect(u).toBe('https://x.test/ask/12?n=rent+%26+food');
    expect(u).not.toMatch(/0x[0-9a-f]{40}/i);
    expect(askUrl('https://x.test', 'lab', 3n, '')).toBe('https://x.test/ask/3?env=lab');
  });

  it('every refusal reason has a plain sentence', () => {
    for (const k of ['Ok', 'NotOpen', 'Expired', 'OwnerChanged', 'KeyChanged', 'KeyNotUsable', 'Frozen'] as const) expect(PAY_STATUS_TEXT[k].length).toBeGreaterThan(10);
  });
});
