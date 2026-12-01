# Ask by link (PocketRequest)

Additive to v5.2: the v5.2 contracts (Router, Factory, Vault impl, PocketDrop, DropPool) are NOT modified or redeployed.

## 1. The idea in one line
A Pocket owner asks for QOR with a link (`/ask/<id>`). The request lives on chain, was authorised by the asker's ML-DSA-87
intent, and the money can only land in the Pocket whose post-quantum key the asker had when asking. The pay page shows the
asker's 4 words (fingerprint of that key). Those words only help if the payer hears them from the asker on a call or in
person: a link alone does not prove who sent it, and the app says so next to the Pay button.

## What is new compared with an ordinary wallet payment request
An ordinary request (an address plus an amount in a QR code, or an EIP-681 / EIP-712 link) is a classical object: the
address in it can be swapped, it never expires on chain, and a signed one becomes forgeable once ECDSA falls.
| | ordinary wallet request | Ask by link |
|---|---|---|
| who authorises it | nobody, or an ECDSA signature | an ML-DSA-87 intent checked by `pqcVerify` (0x0A01) when the request is created |
| where the money goes | the address written in the link (swappable) | the Pocket fixed on chain at ask time; the link carries only a number |
| after the asker's key is stolen and recovered | old requests still point at the old address | old requests stop: the contract refuses payment (KeyChanged / OwnerChanged) |
| while guardians freeze a Pocket | nothing stops a payment into it | refused (Frozen) |
| key no longer registered or proven | not checked | refused (KeyNotUsable, re-read from `pqcKeyStatus` 0x0A02 at pay time) |
| the payment itself | a classical tx | from a Pocket, an ML-DSA-87 intent that binds the request id AND the amount ("Pay request #id") |
| double pay / wrong amount / after cancel or expiry | possible | refused on chain |

## 2. How it plugs into v5.2 without touching it
`PocketVault.createDrop(drop, linkKeyHash, mode, expiry, drip, relayerFee, value, deadline, sig)` calls
`IPocketDropSender(drop).create{value}(...)` on ANY contract target (`_requireTarget` only asks for code), after the owner's
ML-DSA-87 intent is checked by `pqcVerify` + `pqcKeyStatus`. `cancelDrop` calls `cancel(id)`. `PocketRequest` implements the
same interface, so every existing v5.2 Pocket can ask, pay and cancel through the live relayer (`/api/route` relays
Pocket calls through PocketRouter; the router forwards to the Pocket, the Pocket calls PocketRequest). No backend change.

- ASK  = `create(noteHash, 0x41, expiry, amount, 0)` with value 0, from a factory Pocket (`factory.isPocket(msg.sender)`).
  Snapshot: payee = the Pocket, owner = `Pocket.owner()`, ownerKeyHash = `Pocket.ownerKeyHash()`. Requires
  `PqcLib.checkKey(owner, ownerKeyHash) == Ok` (registered, ML-DSA-87, 2592-byte key, proof of possession, hash match).
- PAY  = `create(bytes32(id), 0x50, 0, amount, 0)` with value = amount, from a payer Pocket (its own ML-DSA intent signs
  the request id AND the amount), or `pay(id)` from any account (QoreX / EOA).
- CANCEL = Pocket `cancelDrop(PocketRequest, id)` -> `cancel(id)`, only the payee Pocket.
- `confirmRecipient` reverts `Unsupported` (no confirm step for asks).

## 3. Pay-time checks (all must hold, else revert; mined refusals are the drill)
1. state Open, not expired, exact amount (no over/under pay), payer != payee.
2. payee Pocket still owned by the snapshot owner AND still pins the snapshot `ownerKeyHash` (a recovery since the ask
   voids it: money never follows a key the asker did not have).
3. `pqcKeyStatus(owner)` still registered + proven + same key hash (re-read at pay time, precompile 0x0A02).
4. payee Pocket not frozen by its guardians (a freeze means "key may be stolen"; do not pay into a suspicious Pocket).
Effects before the transfer (state Paid, payer, paidAt), reentrancy lock, then the QOR goes straight to the payee Pocket.
`payStatus(id)` returns the first failing reason for the UI (Ok / NotOpen / Expired / OwnerChanged / KeyChanged /
KeyNotUsable / Frozen).

## 4. Bounds / params
minAmount 0.01 QOR, maxAmount 50 QOR, maxExpiry 30 days. No admin, no owner, no upgrade, holds no funds between txs.

## 5. Threats and what answers them
| Threat | Answer |
|---|---|
| Link edited to another id | Payer sees amount, payee and the asker's 4 words read from chain; the note text in the link is checked against the on-chain noteHash |
| Payee address swapped (QR/clipboard) | No address in the link; payee is fixed on chain by the asker's PQ intent |
| Asker key stolen, guardians recover to a new key | Old asks die (KeyChanged / OwnerChanged), new key must ask again |
| Key unregistered / not proven | KeyNotUsable, refused |
| Pocket frozen | refused |
| Double pay, pay after cancel/expiry, wrong amount | refused (state, expiry, exact amount) |
| Front-runner | can only pay the same request to the same payee; the payer's Pocket intent binds id + amount |
| Q-Day forgery of the request | the request was created by an ML-DSA-87 intent (pqcVerify) and stays bound to that key hash |

## Status: live on Diana (chain 9800)
| | address | deploy tx |
|---|---|---|
| PocketRequest (production, next to v5.2 prod factory `0x8Aa57c26…5278`) | `0x81e0fad0e0799877a695b3c7df35fe164769a284` | `0x75a2999e8e50d9661d61cdf25b12c68450b390ce927ba1e638e572f5d4dda465` |
| PocketRequest (lab, next to v5.2 lab factory `0x40E163c0…2A20`) | `0x1609202ac2be3828244ef4e096cb9d6d7fffb3dc` | `0x26821d55e80dc9509150a15fdb3145f8f23a423b9f8f9b3d62f7e628d90af148` |

Recorded in `contracts-v4/deployments/diana.json` (`ask`); `node contracts-v4/script/deploy-ask.mjs --check` rebuilds and
compares the runtime bytecode with the chain. The deployer's scoped EVM window was closed again after the deploy.

### Tests
- Foundry unit tests `contracts-v4/test/request/`: 39 (ask 15, pay 16, cancel + constructor 6, fuzz 2), against
  signature-real precompile mocks; full default suite 280.
- Real ML-DSA-87 (`test-real/PocketRequestReal.t.sol`, realcrypto profile): 4; a verifier that accepts everything makes
  22 tests fail (`script/ffi/mutation-check.sh`).
- Fork of Diana through the live v5.2 production factory and router, live `pqcVerify` / `pqcKeyStatus`
  (`test-live/PocketRequestFork.t.sol`): 6.
- QCAI Stage 6 on this contract (1 Dec 2026): 72 / MEDIUM, 6 findings, 0 valid (4 false positives, 1 by design, 1 informational); 14 regression tests in `test/request/QcaiPocketRequestRegression.t.sol`. See [audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md](audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md).
- App: `frontend/test/ask.test.ts` (review screen says "Ask for QOR by link" / "Pay request #id" / "Cancel your request #id").

### Live end-to-end (BUILDER-RUN, `frontend/evidence/v4/e2e/ask-by-link-v52.json`)
Through the unchanged live relayer, hybrid lane (`MsgCrossVMCall`, `pqc_hybrid_verify` verified):
- Ask #1 for 0.2 QOR: `B85D653B37E9A53CCACC0617A6AD5EB1F8ABFB988F2DFE8A87F7A687F18C2D95`
- Pay request #1 from another Pocket: `D3710E87C6E6E2328DE3717F25DD249F299AC54F1EC78978F349CD9A8DFC5EF4` (state Paid on chain)
- Ask #2 then cancel: `07BD7B31984D06C719F4BA6D7DBC69F46F6F286F898686DE61FF037504DDAB41`, `5D5914C5D1D9C6ECFA722A7756A840A60E800220D8D6B34F46E61D61BC9F910C`
- Ask #3 with a 90 s expiry: `DBD1A3643977F74A1383CAD48E4E2029B348F93CA44F05CE5212DC84CE2DA5AC`

Mined refusals (status 0 on chain): not a Pocket `0x182b2e93…3dadb3a`, amount out of bounds `0x3c678a5f…70d2b`, double pay
`0x474f667b…8df4e`, pay after cancel `0x6d9396f3…5834c`, pay after expiry `0x7dc33d48…55141`.
`node frontend/scripts/reverify.mjs` section 16 re-reads all of this from the chain (both nodes).

### Honest limits
- The 4 words identify a key, not a person. They protect a payer only if the asker reads them out on a call or in person.
- Hybrid relays leave no EVM logs; the app and reverify read the request state with `getRequest` / `payStatus`.
- Diana has no explorer source verification; reproducible build `--check` is used instead.
