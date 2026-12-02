// LIVE (Diana testnet): the transaction checker re-verifies the ML-DSA-87 signatures of recorded hybrid-lane relays with keys read
// from the chain, and a changed intent (amount, payout, next nonce) is rejected by the same signature.
import { describe, expect, it } from 'vitest';
import { checkTx, verdict } from '../src/lib/txcheck';
import { liveDeps, withQoresign } from '../src/lib/txcheckChain';

const CASES: [string, string, string, string[]][] = [
  ['600BE0CF0FA16927D9E2C9C08285E504EF028BFE71A5CB6431483639A1E561A8', 'deployAndRelay', 'createDrop', ['owner']],
  ['B5C0F87E7DD0CDD87CD4FE6A1B5BF9A37C8964BB23A0F18F47EA9FA879798348', 'relay', 'bind', ['link key']],
  ['9EC512273BD97B520F3B058BB30AA42E1CE82815FCDA99C16D932DB2422D820B', 'relay', 'confirmDrop', ['owner']],
  ['E64662F8E0503C8A2C18E267A52ABE2670958E22A8BF6B10C6563FEFB9864FC8', 'relay', 'claim', ['recipient']],
  ['13E0443F28C3E4ABA61F8AF83C1C6EDEB5CA67E59AEA8B07F255154F03D34B94', 'deployAndRelay', 'spend', ['owner']],
];
// Recorded EVM-lane relays (before the hybrid lane): pool, guardians, freeze, unanimous recovery, the QoreX-format intent.
const EVM: [string, string, string, string[]][] = [
  ['0x4bb7274991c0cdf63ab0391f2bbaa62878ca995771e326d20232e652d0c12f61', 'deployAndRelay', 'createPool', ['owner']],
  ['0x7902a9608c49fff8a63f5823fe0993bbdf83dedb58cbe788a12b5f6194de131b', 'relay', 'claim', ['link key', 'recipient']],
  ['0x164b10b1b485cb996b7a57a311b2a33fd1368a6e967bdaaf7dd4a76bd889c816', 'relay', 'setGuardians', ['owner']],
  ['0x0c653400b781cf9501a28d76b1ace95dfb6398282b0f053e5d7c61a60e769007', 'relay', 'guardianFreeze', ['guardian', 'guardian']],
  ['0x2452055d3d58238709d79e4e2fffe98ff76d3981be09e5ce2c7e3f58a52b25be', 'relay', 'proposeRecoveryUnanimous', ['guardian', 'guardian', 'guardian']],
  ['0x36909c05a300789652254abcaad394d36ab1be2e37cd7c64090818eda61cd04d', 'deployAndRelay', 'spend', ['owner']],
];

describe('checkTx on recorded EVM-lane relays', () => {
  it.each(EVM)('%s', async (hash, action, fn, who) => {
    const r = await checkTx(hash, await withQoresign(liveDeps));
    console.log(hash.slice(0, 10), r.action, r.fn, r.note, r.checks.map((c) => [c.who, c.valid, c.tamperedValid, c.pinned, c.nonce]));
    expect(r.tx.lane).toBe('evm');
    for (const c of r.checks) expect(c.qoresign).toEqual({ sameText: true, valid: true });
    expect(r.action).toBe(action);
    expect(r.fn).toBe(fn);
    expect(r.checks.map((c) => c.who)).toEqual(who);
    expect(verdict(r)).toBe('verified');
  }, 60_000);
});

describe('checkTx on recorded hybrid relays', () => {
  it.each(CASES)('%s', async (hash, action, fn, who) => {
    const r = await checkTx(hash, await withQoresign(liveDeps));
    console.log(hash.slice(0, 8), r.action, r.fn, r.checks.map((c) => [c.who, c.valid, c.tamperedValid, c.pinned, c.nonce, c.tamperedWhat]));
    expect(r.tx.lane).toBe('hybrid');
    expect(r.tx.relayerHybridVerified).toBe(true);
    expect(r.action).toBe(action);
    expect(r.fn).toBe(fn);
    expect(r.checks.map((c) => c.who)).toEqual(who);
    for (const c of r.checks) { expect(c.sigBytes).toBe(4627); expect(c.pkBytes).toBe(2592); expect(c.qoresign).toEqual({ sameText: true, valid: true }); }
    expect(verdict(r)).toBe('verified');
  }, 60_000);
});

describe('checkTx on a refused attack', () => {
  it('a Q-Day bot spend on bait B2 (EVM lane) reverted and its signature does not verify: refused', async () => {
    const r = await checkTx('0x3a646b71d493e40717492f2c1db3711d6e0cce5e32234b64dd645e610639f488', await withQoresign(liveDeps));
    expect(r.tx.ok).toBe(false);
    expect(r.fn).toBe('spend');
    expect(r.checks[0]).toMatchObject({ who: 'owner', valid: false });
    expect(verdict(r)).toBe('refused');
  }, 60_000);
});

// v5.2 signed recovery finalize (BUILDER-RUN, lab instance, 26 Nov 2026; README "Check our claims"): the approved new owner's
// authorization verifies; the forged signature and the unrelated account are refused by the signature check itself.
describe('checkTx on v5.2 finalizeRecovery (signed authorization)', () => {
  it('the new owner finishing it: signature valid', async () => {
    const r = await checkTx('0x6c1e0a0039e96b0911b8d884cb2c452297cfa0a00cf7287373802e571b1ec2a7', await withQoresign(liveDeps));
    console.log('finalize ok', r.fn, r.note, r.checks.map((c) => [c.who, c.valid, c.tamperedValid]));
    expect(r.fn).toMatch(/^finalizeRecovery/);
    expect(r.note).toBeUndefined();
    expect(r.checks.map((c) => c.who)).toEqual(['authorizer']);
    expect(r.checks[0].valid).toBe(true);
    expect(r.checks[0].tamperedValid).toBe(false);
    expect(verdict(r)).toBe('verified');
  }, 60_000);
  it('a forged signature: not valid, refused', async () => {
    const r = await checkTx('0x743e98ad0171a74c9f896f1c2602259d55218d595c07b17ae4dd4544085a370e', await withQoresign(liveDeps));
    console.log('finalize forged', r.fn, r.tx.ok, r.checks.map((c) => [c.who, c.valid, c.tamperedValid]));
    expect(r.fn).toMatch(/^finalizeRecovery/);
    expect(r.checks[0].valid).toBe(false);
    expect(verdict(r)).not.toBe('verified');
  }, 60_000);
});

// Valid signature, reverted transaction (v5 prod, link 11, BUILDER-RUN 26 Nov 2026): the interceptor bound the link with its
// own key and signed a claim with it; the contract refused the claim. The verdict must not read as an accepted transaction.
describe('checkTx on a reverted transaction with a valid signature', () => {
  it('the intercepted-link claim: signature valid, transaction reverted, verdict reverted', async () => {
    const r = await checkTx('0xe83979b1c34beac28df888c20bb732b9f58b897d448c46d0dd091f318bf439a9', await withQoresign(liveDeps));
    expect(r.tx.ok).toBe(false);
    expect(r.fn).toBe('claim');
    expect(r.checks[0].valid).toBe(true);
    expect(verdict(r)).toBe('reverted');
  }, 60_000);
});
