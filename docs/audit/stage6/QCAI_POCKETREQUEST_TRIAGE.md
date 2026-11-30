# QCAI Stage 6: PocketRequest (Ask by link), triage

| | |
|---|---|
| Run | dashboard.qorechain.io, AI Smart Contract Auditor, Testnet, Ethereum (EVM/Solidity), 1 Dec 2026 00:28 Cairo (UTC+2), cost 150 QOR |
| Name in the run | `PocketRequest (Ask by link, v5.2 add-on)` |
| Source sent | [`PocketRequest-flattened.sol`](PocketRequest-flattened.sol), 576 lines, sha256 `048af319aafce1046b4717349b448d8a9877c0b7882e8aecfde01cd2886334c6`. It is `forge flatten contracts-v4/src/PocketRequest.sol` of the deployed source byte for byte, except that forge prints one extra trailing newline. |
| Deployed code | prod `0x81e0fad0e0799877a695b3c7df35fe164769a284`, lab `0x1609202ac2be3828244ef4e096cb9d6d7fffb3dc` (runtime matches the build: `node contracts-v4/script/deploy-ask.mjs --check`) |
| Result | **72 / 100, MEDIUM**, Quantum Safe "Not scored", 6 findings (1 HIGH, 3 MEDIUM, 2 LOW) |
| Report id | none shown in the dashboard (no QCAIA id, no public URL for this run). Evidence: [PDF export](QCAI-stage6-PocketRequest.pdf), [dashboard screenshot](QCAI-stage6-PocketRequest-dashboard.png), [record](qcai-stage6-pocketrequest.json) |
| Regression tests | [`contracts-v4/test/request/QcaiPocketRequestRegression.t.sol`](../../../contracts-v4/test/request/QcaiPocketRequestRegression.t.sol), 14 tests (one fuzz), all pass |

**Outcome: 0 valid vulnerabilities. 4 false positives (1, 2, 3, 4), 1 by design (5), 1 informational (6). No code change, no redeploy.**

About the line numbers: the report cites `PocketRequest.sol:230, 243, 250, 260, 274`. In the file that was sent, those lines are inside `PqcLib` (key-status decoding and message-prefix constants), not in the code each finding describes. Each finding is therefore mapped by the function it names. Lines below are in the flattened file, with the `contracts-v4/src/PocketRequest.sol` line in brackets (flattened = src + 390).

## 1. HIGH "Potential Reentrancy in _pay Function": false positive
QCAI: the call to the payee is made "after the state change and lock is released", so the guard is bypassed.

Code:
- `nonReentrant` (454–459 [64–69]): `_lock = 2; _; _lock = 1;`. The lock is released only after the function body, which includes the transfer, returns.
- Every state-changing entry point carries it: `create` (480 [90]), `pay` (496 [106]), `cancel` (501 [111]). `_pay` is internal and reachable only through `create` and `pay`.
- `_pay` (561–575 [171–185]) runs checks (`payStatus`, exact amount, payer ≠ payee), then effects (`state = Paid`, `payer`, `paidAt`, 567–569), then the call (573).

So the lock is held during the call, and the request already reads as Paid.

Tests (a hostile payee that a stub factory accepts as a Pocket):
- `test_qcai1_reentrantPayeeCannotReenterAnyEntryPoint`: from its `receive`, it tries `pay`, `cancel`, `create` (pay) and `create` (ask). All four revert with `Reentrancy()`, and it sees `payStatus == NotOpen` during the transfer. It is paid once, and PocketRequest keeps 0 QOR.
- `test_qcai1_aBubblingReentryUndoesTheWholePayment`: if the re-entry revert propagates, the payment reverts with `SendFailed`, the request stays Open, and the payer keeps the money.
- `test_qcai1_lockIsBackToFreeAfterEachCall`: the lock slot reads 1 after the transfer returned.

## 2. MEDIUM "Missing Access Control on Critical Functions": false positive (cancel), by design (pay)
QCAI: cancel lacks a check that "only the actual owner of the Pocket" cancels; pay does not check who pays.

Code:
- `cancel` (504 [114]): `if (msg.sender != r.payee) revert NotPayee();`. The payee is the asking Pocket, recorded at ask time from `msg.sender` (546 [156]), and only a factory Pocket can ask (`factory.isPocket`, 536 [146]).
- A v5.2 Pocket calls `cancel(id)` only from `cancelDrop`, after its owner's ML-DSA-87 intent passes `pqcVerify` and `pqcKeyStatus`. That is the owner-only check QCAI asks for, enforced one layer down in the frozen v5.2 Pocket.
- `pay` is open on purpose: a payment request is meant to be paid by anyone. Whoever pays, the QOR can only go to `r.payee` (573).

Tests:
- `test_qcai2_onlyTheAskingPocketCanCancel`: the Pocket's owner calling directly (not through a Pocket intent), the payer, the relayer, a stranger and the test contract all get `NotPayee`. Another Pocket's signed `cancelDrop` gets `NotPayee` too. The request stays Open.
- `test_qcai2_anyonePaysButTheMoneyOnlyReachesTheAskingPocket`.
- Already in the suite: `test_cancel_byAnyoneElseIsRefused`, `test_cancel_byThePayeePocketIntent`.

## 3. MEDIUM "Potential Overflow in Amount Validation": false positive
QCAI: `amount` is `uint96` while `minAmount` / `maxAmount` are `uint256`.

Code:
- In `amount < minAmount || amount > maxAmount` (537 [147]), Solidity widens `uint96` to `uint256` with no loss, and a comparison cannot overflow.
- The constructor refuses `maxAmount_ > type(uint96).max` (467 [77]), so every accepted amount fits the stored `uint96`.
- In `_pay`, `msg.value != r.amount` compares in `uint256` too, so a value above 2^96 is never cut down to match. Solidity 0.8 checked arithmetic is on throughout.

Tests:
- `test_qcai3_amountBoundsAtTheEdges`: min−1 refused, min ok, max ok, max+1 refused, `type(uint96).max` refused.
- `test_qcai3_maxAmountCannotExceedUint96`: the constructor accepts `type(uint96).max` and refuses one more; the largest amount is stored exactly.
- `test_qcai3_valueAbove2pow96IsNotTruncatedToTheAmount`: paying 1 QOR + 2^96 wei is refused with `BadAmount`.
- `testFuzz_qcai3_onlyAmountsInsideTheBoundsAreStored` (1000 runs).

## 4. LOW "Unchecked Return Value in Low-Level Call": false positive
QCAI itself says the call "reverts with SendFailed" if it fails.

Code: `(bool ok,) = r.payee.call{value: msg.value}(""); if (!ok) revert SendFailed();` (573–574 [183–184]). The return value is checked, and a failure reverts the whole transaction: the state goes back to Open and the payer's QOR goes back to the payer. PocketRequest never holds QOR between transactions.

Test: `test_qcai4_aPayeeThatRefusesQorRevertsWithSendFailed`. With a payee whose `receive` reverts, the payment reverts with `SendFailed`. The request stays Open with no payer, the payer's balance is unchanged, and PocketRequest keeps 0. Once the payee accepts again, the same request pays.

## 5. MEDIUM "Potential Front-Running Vulnerability": by design (the recommendation is already implemented)
QCAI: `payStatus` reads the Pocket and the key registry, which can change between ask and pay. It recommends storing snapshots at ask time.

Code:
- The snapshot is stored at ask time: `owner` and `ownerKeyHash` (545–556 [155–166]).
- `payStatus` (520–531 [130–141]) compares the live state with that snapshot, on purpose. This re-check is the feature: money must not follow a key the asker did not have (a stolen key recovered by guardians, an unregistered key, a frozen Pocket).
- A change can only make the payment **refuse** (the whole transaction reverts and the payer keeps its QOR). It can never send the QOR anywhere other than the snapshot payee.
- Only the asker's own Pocket (its owner by ML-DSA-87 intent, or its guardians for a freeze or recovery) can change that state. A third party cannot.
- A front-runner who pays first just pays the asker, with its own money. The later payment is refused as NotOpen.

Tests:
- `test_qcai5_theSnapshotIsStoredAtAskTime`.
- `test_qcai5_aKeyChangeInTheSameBlockBeforeThePayIsRefusedAndThePayerKeepsTheMoney`: refused as KeyNotUsable with the payer's balance unchanged; after the key is restored the same request pays.
- `test_qcai5_aFrontRunningPayerOnlyPaysTheAskerAndTheLatePayerIsRefused`.
- Already in the suite: rotation, unproven key, freeze, and recovery to a new owner or key (`PocketRequestPay.t.sol`), plus the fork test against the live key registry.

## 6. LOW "Unbounded Storage Growth": informational
QCAI: requests are never removed.

True as an observation, with no security impact:
- Requests sit in a `mapping(uint256 => Request)` keyed by id, and no code path iterates over them, so no call gets more expensive as the count grows.
- Each ask needs the asker's ML-DSA-87 Pocket intent and pays its own gas.
- Keeping paid and cancelled requests is deliberate: `/ask/<id>` and `reverify.mjs` read them as the on-chain record.

Test: `test_qcai6_payCostDoesNotGrowWithTheNumberOfRequests`. After 200 requests, paying #200 costs the same as paying #1, within warm/cold accounting.

## Do we need a second run?
Not for safety: no finding is a real vulnerability, the contract is unchanged, and every verdict is pinned by a test that runs in CI.
A second run on the same source would most likely repeat the same pattern-level findings, because the run does not see the v5.2 Pocket that makes the cancel owner-only.
It is worth it only if the contract changes. If it does, send the flattened file with the Pocket interface notes kept, and archive it here as a new stage.
