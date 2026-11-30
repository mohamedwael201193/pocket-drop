# Ask by link (PocketRequest)

Additive to v5.2: the v5.2 contracts (Router, Factory, Vault impl, PocketDrop, DropPool) are NOT modified or redeployed.

## 1. The idea in one line
A Pocket owner asks for QOR with a link (`/ask/<id>`). The request lives on chain, was authorised by the asker's ML-DSA-87
intent, and the money can only land in the Pocket whose post-quantum key the asker had when asking. The payer sees the
asker's 4 words (fingerprint of that key) before paying, exactly the 4-word seal of Confirmed drops, in reverse.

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

## Status
Design. Contract, tests, deployment and live evidence are added below as they land.
