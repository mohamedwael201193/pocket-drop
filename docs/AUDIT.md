# Pocket Drop - QCAI audit (v4 Stages 1 and 2; v5 Stage 3; v5.1 Stage 4; v5.2 Stage 5; PocketRequest Stage 6)

**Summary (one line, reused in the README and the project page):** five QCAI runs across v4, v5, v5.1 and v5.2. Stage 1 (v4) scored 82 on 19 Nov 2026, Stage 2 (v4) 78 on 20 Nov 2026, Stage 3 (v5) 85 on 25 Nov 2026 UTC, Stage 4 (v5.1) 82 on 26 Nov 2026 01:09 UTC (03:09 Cairo), and Stage 5 on the deployed v5.2 code 78 on 26 Nov 2026 03:38 UTC (05:38 Cairo; audit `QCAIA-1795664336974-576A1865`) (MEDIUM, 0 critical, 7 items: 5 false positives, 1 bound at 5 guardians, 1 informational). The last three runs, on v5, v5.1 and v5.2, scored 85, 82 and 78 while the code got stricter; the same titles come back after the checks they ask for exist, and every one has a verdict and named Foundry tests ([Stage 5 triage](audit/stage5/QCAI_V5_2_TRIAGE.md), [Stage 4 triage](audit/stage4/QCAI_V5_1_TRIAGE.md)). No real vulnerability has been found in any run. Stage 6 (1 Dec 2026 00:28 Cairo, 30 Nov 22:28 UTC) audited the new additive contract `PocketRequest` (Ask by link): **72 / MEDIUM**, 6 items (1 high, 3 medium, 2 low): 4 false positives, 1 by design, 1 informational, 0 valid; no code change and no redeploy ([Stage 6 triage](audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md), section 15).

All of this runs on the Diana testnet (chain id 9800); QOR there has no monetary value.

**Current version: v5.2** (deployed 26 Nov 2026). See [`docs/V5_2.md`](V5_2.md). v5.1, v5 and v4 stay deployed; links and Pockets made on those contracts keep working. Stage 5 ran on the v5.2 source: section 14.

**v5 (25 Nov 2026).** v5 changes one library, `PqcLib`, to close the hygiene item that used to be listed at the end of section 5.1 (exact ML-DSA-87 sizes and the exact key-status layout are now checked in the contract). The rest of `src/` is byte-for-byte the audited Stage 2 source. v5 remains deployed on Diana as a previous version, with v4 still deployed before it. Stage 3 QCAI ran on the v5 flattened source on 25 Nov 2026 UTC (26 Nov 2026 00:26 Cairo) and scored 85/100 (MEDIUM, Quantum Safe: Not scored under the EVM setting). Artifacts and triage are in [`docs/audit/stage3/`](audit/stage3/) and section 9. Details of v5: [`docs/V5.md`](V5.md).

## 0. One screen: every run, every finding (RECORDED)

Six automated QCAI runs, all on the "Ethereum (EVM/Solidity)" setting (Stages 1 to 5 on the Pocket Drop core, Stage 6 on the additive `PocketRequest`). Public reports: [Stage 1](https://dashboard.qorechain.io/api/proxy/audits/QCAIA-1795130931306-3D8DAA40), [Stage 2](https://dashboard.qorechain.io/api/proxy/audits/QCAIA-1795138339351-F6A93427), [Stage 3](https://dashboard.qorechain.io/audits/QCAIA-1795645590445-DF0CEDA6), [Stage 4](https://dashboard.qorechain.io/audits/QCAIA-1795655356279-BA1C1020), [Stage 5](https://dashboard.qorechain.io/audits/QCAIA-1795664336974-576A1865).

| Run | Code | Date (UTC) | Score / risk | Findings (H/M/L/I) |
|---|---|---|---|---|
| Stage 1 | v4 | 19 Nov 23:28 | 82 / MEDIUM | 5 (1/2/1/1) |
| Stage 2 | v4 (after Stage 1 answers) | 20 Nov 01:32 | 78 / MEDIUM | 5 (1/2/1/1) |
| Stage 3 | v5 (exact ML-DSA sizes in `PqcLib`) | 25 Nov 22:26 | 85 / MEDIUM | 5 (1/2/1/1) |
| Stage 4 | v5.1 (open review items fixed) | 26 Nov 01:09 | 82 / HIGH | 5 (1/2/1/1) |
| Stage 5 | **v5.2, the deployed code** | 26 Nov 03:38 | 78 / MEDIUM | 7 (1/3/2/1) |
| Stage 6 | `PocketRequest` (Ask by link, additive to v5.2; the deployed code) | 30 Nov 22:28 | 72 / MEDIUM | 6 (1/3/2/0) |

The same seven finding classes account for all 27 findings. "S1" to "S5" mark the runs that raised each class. Code lines refer to `contracts-v4/src` at v5.2. Tests are in `contracts-v4/test` and pass in CI.

| Class (raised in) | What the report claims | Status on v5.2 | Code (v5.2) | Tests (one or more per run) |
|---|---|---|---|---|
| Recovery finalize access control (S1, S2, S3, S4, S5) | Anyone, or the old owner, can finalize a recovery | **False positive on v4 to v5.1** (finalize only applies a guardian-approved proposal after the delay). **Hardened in v5.2:** finalize needs an ML-DSA-87 signature from the owner, a guardian or the approved new owner; the unanimous path never accepts the old owner | [`PocketVault.sol:498`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L498), [`:564`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L564) | `test_finalized_recovery_kills_queued_spends_and_pending_changes`, `test_qcai51_h1_third_party_finalize_reverts_without_pending_before_timelock_and_after_veto`, `test_qcai52_f2_unanimous_path_never_accepts_the_old_owner`, `testFuzz_qcai52_f2_unrelated_authorizer_is_refused` |
| Reentrancy in payouts (S1, S2, S4, S5) | `_pay` or an external call can be re-entered | **False positive** (state changes before the call, `nonReentrant` callers). **Hardened in v5.2:** `_pay` reverts `PayoutOutsideLock` unless the lock is held | [`Payout.sol:59`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/Payout.sol#L59) | `test_qcai51_m3_reentry_into_every_entry_point_is_refused`, `test_qcai52_f1_pay_reverts_outside_lock_and_receiver_cannot_reenter_the_locked_path`, `test_qcai52_f1_vault_spend_receiver_cannot_reenter_spend` |
| Daily drip overflow (S1, S2, S3, S4, S5) | Adding drips to the daily total can overflow | **False positive** (Solidity 0.8.28 checked math, no `unchecked` in `src/`). **Hardened in v5.1/v5.2:** headroom by subtraction before the sum; constructor caps at `uint128` | [`PocketDrop.sol:384-386`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketDrop.sol#L384), [`:139`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketDrop.sol#L139) | `test_qcai51_m2_cap_is_exact_and_drip_is_bounded`, `testFuzz_qcai52_f3_exact_sum_up_to_the_cap_and_refusal_above`, `test_qcai52_f3_constructor_bounds_cap_to_uint128_and_maxdrip_to_cap` |
| Guardian loop gas (S1, S2, S3, S4, S5) | `_checkGuardianSigs` loops without a bound | **Not exploitable:** `MAX_GUARDIANS = 5`, fail-fast above 5 signers, bitmap duplicate check; worst case measured | [`PocketVault.sol:66`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L66), [`:891`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L891) | `test_qcai51_l4_six_guardians_rejected_at_deploy`, `test_qcai51_l4_worst_case_five_signer_check_is_bounded`, `test_qcai52_f6_six_signers_revert_before_any_signature_work` |
| Guardian freeze race or front-run (S3, S5) | Concurrent or front-run freezes with a predictable `freezeNonce` | **False positive:** EVM execution is sequential; a freeze needs guardian ML-DSA-87 signatures bound to the nonce and the Pocket, so a front-runner can only deliver the freeze the guardians signed | [`PocketVault.sol:633`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L633), [`:657`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L657) | `test_qcai52_f5_attacker_who_knows_the_nonce_cannot_freeze`, `test_qcai52_f5_front_running_the_signed_freeze_only_delivers_the_intended_freeze`, `test_qcai52_f5_freeze_signature_is_bound_to_nonce_and_pocket` |
| Unchecked call results (S5) | Low-level calls without a success check | **False positive:** the vault has one low-level call and it is checked; a refused payout push is deferred on purpose, not lost | [`PocketVault.sol:921`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L921) | `test_qcai52_f4_failed_send_reverts_spend_and_changes_nothing`, `test_qcai52_f4_refused_payout_is_deferred_not_lost`, `test_qcai52_f4_return_bomb_receiver_does_not_affect_the_claim` |
| ERC-1271 / ERC-165 (S1 to S5, INFO) | Informational: ERC-1271 present (S2 asked for ERC-165) | **Informational.** ERC-1271 is implemented and bound to the owner's tagged approval; ERC-165 is not required by ERC-1271 and nothing calls it | [`PocketVault.sol:289`](https://github.com/mohamedwael201193/pocket-drop/blob/main/contracts-v4/src/PocketVault.sol#L289) | `test_erc1271`, `test_qcai52_f7_erc1271_accepts_only_the_owners_bound_approval` |

Stage 6 findings are on a different contract and are listed in section 15: reentrancy in `_pay`, cancel/pay access, `uint96` amount bounds, the checked payee call, state changes between ask and pay, and storage growth. Tests: `test_qcai1_reentrantPayeeCannotReenterAnyEntryPoint`, `test_qcai2_onlyTheAskingPocketCanCancel`, `test_qcai3_valueAbove2pow96IsNotTruncatedToTheAmount`, `test_qcai4_aPayeeThatRefusesQorRevertsWithSendFailed`, `test_qcai5_aKeyChangeInTheSameBlockBeforeThePayIsRefusedAndThePayerKeepsTheMoney`, `test_qcai6_payCostDoesNotGrowWithTheNumberOfRequests` (in `contracts-v4/test/request/QcaiPocketRequestRegression.t.sol`).

**Result:** 0 findings open, 0 real vulnerabilities found by the six runs. Two classes, finalize access and payout reentrancy, were hardened in code anyway, so that the claim cannot be made against v5.2 even in principle. The score moved 82, 78, 85, 82, 78 while the class list stayed the same. Our reading is that the auditor's wording and score vary between runs. It is not a trend in the code. The per-run tables with the exact report text follow in sections 2, 3, 9, 12 and 14.

## 1. Reports

| Stage | Date (UTC) | Audit ID | Score / risk | PDF | JSON | Audited source |
|---|---|---|---|---|---|---|
| 1 | 2026-11-19 23:28 | `QCAIA-1795130931306-3D8DAA40` | 82 / MEDIUM | [`docs/audit/stage1/QCAI-stage1-2026-11-19.pdf`](audit/stage1/QCAI-stage1-2026-11-19.pdf) | [`.json`](audit/stage1/QCAI-stage1-2026-11-19.json) | [`stage1/PocketDrop-v4-flattened.sol`](audit/stage1/PocketDrop-v4-flattened.sol), 1601 lines, SHA-256 `a4fdacc97a798149c6ce0b15e46b9944c94fb5ecb11ab68d235440692ad32cd4` |
| 3 (v5) | 2026-11-25 22:26 | `QCAIA-1795645590445-DF0CEDA6` | 85 / MEDIUM | [`docs/audit/stage3/QCAI-stage3-v5.pdf`](audit/stage3/QCAI-stage3-v5.pdf) | [`.json`](audit/stage3/qcai-stage3-v5.json) | [`stage3/PocketDrop-v5-flattened.sol`](audit/stage3/PocketDrop-v5-flattened.sol), 1617 lines, SHA-256 `2b27a1498ff29dd73b4f1175e3e608f84c34dc9b2523b8c6c8e5bf8e2959e610` |
| 4 (v5.1) | 2026-11-26 01:09 | `QCAIA-1795655356279-BA1C1020` | 82 / HIGH | [`docs/audit/stage4/QCAI-stage4-v5.1.pdf`](audit/stage4/QCAI-stage4-v5.1.pdf) | [`.json`](audit/stage4/QCAI-stage4-v5.1-api.json), [record](audit/stage4/qcai-stage4-v5.1.json) | [`stage4/PocketDrop-v5.1-flattened.sol`](audit/stage4/PocketDrop-v5.1-flattened.sol), 1944 lines, SHA-256 `22faf22b3aa59124a3cc19fa77f8dcc9d65e924a98ea147918deee02cdd61b8a` |
| 5 (v5.2) | 2026-11-26 03:38 | `QCAIA-1795664336974-576A1865` | 78 / MEDIUM | [`docs/audit/stage5/QCAI-stage5-v5.2.pdf`](audit/stage5/QCAI-stage5-v5.2.pdf) | [`.json`](audit/stage5/QCAI-stage5-v5.2-api.json), [record](audit/stage5/qcai-stage5-v5.2.json) | [`stage5/PocketDrop-v5.2-flattened.sol`](audit/stage5/PocketDrop-v5.2-flattened.sol), 2168 lines, SHA-256 `ec71d762edfc5343d867a7c674a05ff06b5796ec85c4576f79067f8d2fa81b7d` |
| 2 | 2026-11-20 01:32 | `QCAIA-1795138339351-F6A93427` | 78 / MEDIUM | [`docs/audit/stage2/QCAI-stage2-2026-11-20.pdf`](audit/stage2/QCAI-stage2-2026-11-20.pdf) | [`.json`](audit/stage2/QCAI-stage2-2026-11-20.json), SHA-256 `a1d587ebb749c6cd8601b47bbcf63f6cf4f5709e0b72f6168c114ba2eb30bbc7` | [`stage2/PocketDrop-v4-flattened.sol`](audit/stage2/PocketDrop-v4-flattened.sol), 1605 lines, SHA-256 `c4b19a8d00879b64417aece0d7dd65a20e1398285c4fbf895f19e78cdfe1b0cf` |

Public reports:
- Stage 1: https://dashboard.qorechain.io/api/proxy/audits/QCAIA-1795130931306-3D8DAA40
- Stage 2: https://dashboard.qorechain.io/api/proxy/audits/QCAIA-1795138339351-F6A93427
- Stage 3 (v5): https://dashboard.qorechain.io/audits/QCAIA-1795645590445-DF0CEDA6
- Stage 4 (v5.1): https://dashboard.qorechain.io/audits/QCAIA-1795655356279-BA1C1020
- Stage 5 (v5.2): https://dashboard.qorechain.io/audits/QCAIA-1795664336974-576A1865
- Stage 6 (PocketRequest): no report id or public URL was shown for this run; the PDF export, a dashboard screenshot and a structured record are archived in [`audit/stage6/`](audit/stage6/) with [`SHA256SUMS`](audit/stage6/SHA256SUMS)

All five runs use the blockchain setting "Ethereum (EVM/Solidity)". The dashboard showed a cost of 150 QOR (testnet) for each run.

The flattened file joins IPocket (interfaces), PqcLib, Payout, PqGuard, PocketVault, PocketFactory, PocketRouter, PocketDrop and DropPool. Imports, repeated pragmas and SPDX lines are removed. Stage 1 audited repo HEAD `ca9a5e7`. The file compiles with `forge build` (solc 0.8.28, cancun). The example consumer `src/examples/PqGuardedCounter.sol` is not part of the audited file.

The dashboard's "Export PDF" button produced no download in the automated browser. Both PDFs were therefore rendered from the official JSON reports. The first page of each PDF says so, and the content is unchanged.

## 2. Stage 1 findings: resolution and tests

Resolution types: **fixed** (code changed), **regression test** (the behaviour is pinned by a named test), **false positive** (the claim does not hold; the test shows why). The line numbers in the report refer to the flattened file.

| ID | Severity | Location | Claim | Resolution | Tests (contracts-v4/test) |
|---|---|---|---|---|---|
| ETH-001 | HIGH | PocketVault `finalizeRecovery`, `finalizeRecoveryUnanimous` | Anyone can finalize recovery | **False positive.** Permissionless finalize is deliberate, and the NatSpec says so ("Anyone may call"). The caller chooses nothing. Finalize only applies a proposal that was already authorised by threshold guardian ML-DSA signatures or by all guardians. It runs only after the delay, and only if the new key still passes `PqcLib.requireKey`. The owner can veto a threshold proposal. | `test_finalized_recovery_kills_queued_spends_and_pending_changes`, `test_finalize_fails_closed_if_new_key_disappears`, `test_threshold_recovery_stays_vetoable_by_the_owner`, `test_unanimous_finalize_kills_queue_and_pending_changes`, `testFuzz_unanimous_recovery_is_not_vetoable`, `testFuzz_forged_recovery_never_proposes` |
| ETH-002 | MEDIUM | PocketDrop `_validateCreate` (daily drip sum) | Unchecked overflow in `_dripSpent + drip` | **False positive.** Solidity 0.8.28 uses checked arithmetic. `drip` is capped by `MAX_DRIP` (at most uint96) before the sum, and the sum is bounded by `DAILY_DRIP_CAP`. No `unchecked` block is involved. | `test_daily_drip_cap`, `testFuzz_drop_create_accounting` |
| ETH-003 | MEDIUM | PocketVault `_send` | Return value of a call not checked; reentrancy | **False positive.** `_send` reverts with `SendFailed` when the call fails. Every caller updates the nonce, the daily spend and the queue before the call, so a reentrant call finds the nonce consumed and the allowance debited. PocketDrop holds escrow and uses a `nonReentrant` lock. | `test_spend_to_self_and_send_failure`, `test_reentrant_pocket_is_blocked_by_the_lock`, `invariant_nonce_counts_successful_intents`, `invariant_vault_balance_conservation` |
| ETH-004 | LOW | PocketVault `_checkGuardianSigs` (nested loop) | Unbounded guardian loop; gas DoS | **Real, already bounded (regression test).** `_validateGuardians` enforces `MAX_GUARDIANS = 5`, so the worst case is a few iterations. No logic change. A comment at the loop now names the bound (commit `9c03147`, see section 4). | `test_max_five_guardians_accepted`, `test_bad_guardian_configs_revert`, `test_recovery_same_guardian_twice_and_non_guardian_fail` |
| ETH-005 | INFO | PocketVault `isValidSignature` | ERC-1271 not fully compliant | **False positive.** The function returns the magic value `0x1626ba7e` for a valid ML-DSA-87 signature over the QoreX-prefixed message, and `0xffffffff` otherwise, as the standard requires. The report names no concrete deviation. | `test_erc1271`, `test_pocket_and_plain_account_both_approve` (PqGuard) |

Counts: 5 findings (1 high, 2 medium, 1 low, 1 info). None needed a code fix; ETH-004 is documented in code.

## 3. Stage 2 findings: resolution and tests

Stage 2 reported the same counts (1 high, 2 medium, 1 low, 1 info). Three items repeat the Stage 1 claims. Two keep their IDs but name a different subject, so they are triaged here as new claims.

| ID | Stage 2 claim | Same as Stage 1? | Resolution | Tests |
|---|---|---|---|---|
| ETH-001 | Recovery finalize has no access control | Yes | **False positive**, same triage as section 2. | as in section 2 |
| ETH-002 | `_dripSpent + drip` overflow | Yes | **False positive**, same triage as section 2. | as in section 2 |
| ETH-003 (S2) | `Payout._pay` uses a raw call without checking the return value; reentrancy | No, new target | **False positive.** The return value is checked. `_pay` tests `_rawSend`; on failure it credits `pending[to]` and emits `PayoutDeferred` (pull payment) instead of reverting. The call is capped at `SEND_GAS` = 100,000 gas and copies no return data. Callers finish all state updates first and hold the `nonReentrant` lock in `Payout`. | `test_reverting_pocket_defers_payout_and_withdraw_works_later`, `test_gas_burning_pocket_cannot_block_claim`, `test_hostile_sender_cancel_is_deferred`, `test_reentrant_pocket_is_blocked_by_the_lock` (PocketDrop.t.sol), `test_reverting_pocket_defers_pool_payout` (DropPool.t.sol), `invariant_drop_balance_equals_unpaid_plus_pending`, `invariant_pool_balance_equals_unclaimed_plus_pending` |
| ETH-004 | Guardian loop | Yes, still reported with the comment in the audited source | **Real, already bounded**, as in section 2. The auditor did not mark it resolved. | as in section 2 |
| ETH-005 (S2) | PocketVault implements ERC-1271 but not ERC-165 | No, new claim | **False positive / not required.** ERC-1271 does not require ERC-165, and nothing in `src/` calls `supportsInterface` on a Pocket. Adding ERC-165 would change audited, deployed bytecode with no security benefit. | `test_erc1271` |

Other notes on the Stage 2 report:
- Its line numbers do not match the audited file. For example, flattened line 675 is a NatSpec line of the owner-veto function, not `finalizeRecovery`.
- It cites `src/` paths rather than the flattened file.
- Its gas suggestions (a mapping for the 5-entry guardian list, assembly address compares) are not adopted. They would change audited, deployed code for a negligible gain.

Outcome: no new real issue. ETH-004 is still the only real item, and it stays bounded by `MAX_GUARDIANS = 5`.

## 4. Why Stage 2 scored lower (82 → 78)

- **Change between the stages:** four NatSpec comment lines above `_checkGuardianSigs` in `contracts-v4/src/PocketVault.sol` (commit `9c03147`). They document the ETH-004 bound. There is no logic change.
- **Bytecode check:** `forge build --force` with solc 0.8.28, optimizer 200, `bytecode_hash = "none"` and `cbor_metadata = false`. The `deployedBytecode` of PocketVault, PocketFactory, PocketRouter, PocketDrop and DropPool is byte-for-byte identical before and after the comment. The deployed v4 contracts are therefore exactly the code audited in Stage 2.
- **Cause of the lower score:** the auditor is a model, and its output varies between runs on near-identical input. In Stage 2 it moved two findings to new targets (ETH-003, ETH-005) and kept ETH-004 open despite the comment. The 4-point drop reflects run-to-run variance, not a regression. Both scores are reported exactly as they came. The builder FAQ says a lower Stage 2 score is acceptable when the findings are answered.
- **Local results on the Stage 2 source:**
  - `forge test`: 167 passed, 0 failed, 0 skipped (14 suites).
  - `forge coverage --report summary`: 100.00% of lines, statements, branches and functions in every file under `src/`. PocketVault covers 258/258 lines, 324/324 statements, 60/60 branches and 42/42 functions. The "Total" row (98.95% of lines) also counts `test/` and `script/` files.
- **Charge evidence (Stage 2):**
  - The confirm dialog showed 150 QOR, and no wallet prompt appeared.
  - `eth_getBalance` of the paying address `0x8ab5...bBDd` read 405.825 QOR both before and after the run. The charge does not appear as an on-chain balance change at that address; the dashboard may bill a separate ledger.
  - The report is listed under "My audits".

## 5. Post-quantum design: every pqcVerify and pqcKeyStatus call site

QCAI only computes its "Quantum readiness" score for QoreChain-native contracts. It shows "Not scored" for an EVM-setting audit. That is expected and does not mean the contracts lack PQC. This section lists every place the contracts reach the two precompiles. It says what each call protects, which test pins it, and, where one exists, a live Diana transaction. The live hashes are re-checked by `node frontend/scripts/reverify.mjs`.

**Shared message format.** Every signed digest is turned into bytes by `PqcLib.pqMessage`: `"qorechain-msg-v1|qorechain-diana|0x<hex digest>"`. That is the QoreX `signArbitrary` format, so QoreX and browser-key users share one verification path. Each digest binds the chain id, the contract address and the action. Owner intents also bind the nonce and the deadline. Tests: `test_pqMessage_is_qorex_prefix_plus_hex_digest`, `testFuzz_pqMessage_matches_reference`, `test_digest_views_match_independent_encoding`, `test_digests_commit_to_everything`.

### 5.1 The two precompile wrappers (PqcLib)

| Call site | Precompile | What it guarantees | Tests (PqcLib.t.sol) |
|---|---|---|---|
| [`PqcLib.verify`](../contracts-v4/src/PqcLib.sol#L44-L54) | `pqcVerify` at `0x0A01` | True only if the call succeeds and returns exactly one 32-byte word equal to 1. Anything else (failure, no code, short or extra data, any other value) is false, never a revert. | `test_verify_true_only_for_exactly_one_word_equal_one`, `test_verify_false_variants`, `test_verify_false_when_precompile_has_no_code`, `test_verify_passes_exact_calldata`, `testFuzz_verify_never_reverts` |
| [`PqcLib.keyStatus`](../contracts-v4/src/PqcLib.sol#L59-L99) | `pqcKeyStatus` at `0x0A02` | Strict ABI decode of `(registered, algoId, pubkey, possessionProven)`. Non-boolean flags, a bad offset, an oversize key or short data all return `ok = false` (fail closed). | `test_keyStatus_valid_decode`, `test_keyStatus_fail_closed_on_call_failure`, `test_keyStatus_fail_closed_on_no_code`, `test_keyStatus_fail_closed_on_short_data`, `test_keyStatus_fail_closed_on_non_bool_flags`, `test_keyStatus_fail_closed_on_bad_offsets`, `test_keyStatus_fail_closed_on_bad_length`, `test_keyStatus_cap_boundary`, `testFuzz_keyStatus_never_reverts`, `testFuzz_keyStatus_mutated_word` |
| [`PqcLib.checkKey` / `requireKey`](../contracts-v4/src/PqcLib.sol#L148-L169) | `pqcKeyStatus` | The key must be registered, ML-DSA-87, have possession proven and, when a hash is pinned, match it. `requireKey` reverts with `KeyUnavailable`, `NotRegistered`, `UnsupportedAlgo`, `PossessionNotProven` or `KeyMismatch`. | `test_checkKey_codes`, `test_requireKey_reverts_per_code` |
| [`PqcLib.verifyFor` / `verifyForKey`](../contracts-v4/src/PqcLib.sol#L173-L186) | both | Reads the account's registered key with `checkKey`, then verifies with `verify`. Returns false (no revert) if the key is missing, unproven, of another algorithm, mismatched with the pinned hash, or the signature is wrong. | `test_verifyFor_uses_registered_key_and_exact_message` |

**Added 23 Nov 2026 (tests only, no source change, the audited bytecode is unchanged).**

| Property | Where | Tests |
|---|---|---|
| `keyStatus` on 18 shared raw-return vectors, two of them RECORDED from the Diana precompile (block 10,624,498): canonical layout is offset 0x80 and a 2,592-byte key | `contracts-v4/test/fixtures/keystatus/` | `KeyStatusVectors.t.sol`: `test_every_vector_decodes_as_recorded`, `test_live_diana_return_is_canonical_and_usable`, `test_live_key_without_possession_is_refused` |
| Owner key re-read from `pqcKeyStatus` on every intent: withdrawn PoP, other algorithm, unregistered, rotated registry key, missing key or verify precompile all refuse without consuming the nonce | `PqcLib.verifyForKey` via `PocketVault._auth` | `Hardening.t.sol`: `test_owner_key_status_is_re_read_on_every_intent`, `test_erc1271_applies_the_same_key_rules`, `test_missing_key_precompile_fails_closed`, `test_missing_verify_precompile_fails_closed` |
| New owner key must be proven at proposal and at finalization (threshold and unanimous) | `requireKey(newOwner, newKeyHash)` | `test_threshold_recovery_needs_a_proven_new_key_at_proposal_and_finalization`, `test_unanimous_recovery_needs_a_proven_new_key_at_proposal_and_finalization` |
| Expired and replayed intents never execute (any time after the deadline; any time after first use) | `_auth` | `testFuzz_expired_intent_never_executes`, `testFuzz_replayed_intent_never_executes` |
| No permanent lock: every live link and every pool unwinds after expiry from any reachable state | `PocketDrop.refund`, `DropPool.close`, `Payout.withdraw` | `invariant_every_live_link_can_be_unwound_after_expiry`, `invariant_every_pool_can_be_closed_after_expiry` |
| Signed bytes identical across the contracts' fixtures, the app and `@qorechain/qoresign`; all 596 fixture signatures reproduced byte for byte by qoresign | `PqcLib.pqMessage`, `frontend/src/lib/intents.ts` | `frontend/test/qoresign.diff.test.ts` |

**Fixed in v5 (25 Nov 2026).** Formerly listed here as a known limit (hygiene, not a finding we could exploit): the v4 `PqcLib` left the 4,627 / 2,592 byte sizes to the precompile and the pinned key hash, and accepted a key-status offset above 0x80. v5 checks both sizes before calling the precompile, requires a 2,592-byte registered key (`BadKeyLength`), and requires offset 0x80 with no trailing data. Tests: `test_v5_verify_refuses_wrong_sizes_before_the_precompile`, `testFuzz_v5_verify_true_only_at_exact_sizes`, `test_v5_keyStatus_refuses_trailing_data`, `test_v5_keyStatus_refuses_gap_between_head_and_tail`, `test_v5_checkKey_refuses_ml_dsa_87_key_of_wrong_length`. v4 text, kept for history: The API checks the sizes before relaying (`backend/src/pqPreflight.ts`). Changing `PqcLib` would need a redeploy and a new QCAI run; see `docs/THREAT_MODEL.md` section 5.

### 5.2 PocketVault (the smart account)

| Call site | Calls | What it protects | Tests | Live on Diana |
|---|---|---|---|---|
| [`initialize`, L214](../contracts-v4/src/PocketVault.sol#L214) `requireKey(owner_, 0)` | keyStatus | A Pocket can only be created for an owner with a registered, proven ML-DSA-87 key. That key's hash is pinned as `ownerKeyHash`. | `test_deploy_requires_registered_proven_owner_key`, `test_owner_key_is_pinned` | owner intent with lazy deploy `0x9c21d3ca…9cf4` |
| [`_auth`, L601](../contracts-v4/src/PocketVault.sol#L598-L602) `verifyForKey(owner, ownerKeyHash, …)` | both | Every owner action (spend, veto of a queued spend, limit and guardian changes, cancelling pending changes, recovery veto, and drop and pool create, confirm, cancel and close) needs an ML-DSA-87 signature by the pinned key over the next-nonce digest. The nonce is consumed before any effect. | `test_wrong_key_wrong_prefix_raw_digest_are_rejected`, `test_wrong_nonce_wrong_params_wrong_deadline_rejected`, `test_replayed_intent_reverts`, `test_intent_for_one_vault_does_not_work_on_another`, `test_veto_by_non_owner_key_reverts`, `testFuzz_forged_owner_intents_never_execute`, `invariant_nonce_counts_successful_intents` | another proven key, reverted BadSignature: `0x312c0fe1…0dcb`; replay, reverted BadSignature: `0x54d99c1e…7fec` |
| [`isValidSignature`, L233](../contracts-v4/src/PocketVault.sol#L233) | both | ERC-1271: other contracts can accept a Pocket's ML-DSA-87 approval. The check is the same as in `_auth`, with the pinned key. | `test_erc1271` | QoreX `signArbitrary` intent through the prod router: `0xf98daf5e…6d1a` |
| [`proposeRecovery`, L365 and L367](../contracts-v4/src/PocketVault.sol#L353-L370) | `_checkGuardianSigs`, then `requireKey(newOwner, newKeyHash)` | Threshold guardians must each sign with their own registered key. The new owner key must already be registered and proven, and match the proposed hash. | `test_recovery_happy_path_and_old_key_dies`, `test_recovery_with_one_of_three_guardians_fails`, `test_recovery_wrong_message_and_foreign_vault_signatures_fail`, `test_recovery_with_bad_hash_signed_by_guardians`, `testFuzz_forged_recovery_never_proposes` | |
| [`finalizeRecovery`, L388](../contracts-v4/src/PocketVault.sol#L384-L392) | keyStatus | Re-checks the new key at finalize time. If it was removed or replaced in the meantime, the recovery fails closed. | `test_finalize_fails_closed_if_new_key_disappears` | |
| [`proposeRecoveryUnanimous`, L414 and L415](../contracts-v4/src/PocketVault.sol#L402-L418) | `_checkGuardianSigs`, then `requireKey` | Stolen-key path: all guardians sign, the old key cannot veto, and the new key must be proven. | `test_unanimous_recovery_old_key_cannot_veto`, `test_stolen_key_scenario_end_to_end`, `test_unanimous_needs_all_guardians_after_a_set_change`, `testFuzz_forged_freeze_and_unanimous_never_succeed`, `invariant_old_key_cannot_veto_unanimous_recovery` | unanimous recovery finalized: `0x97aa69e5…5494`; old key afterwards, reverted BadSignature: `0x3aee0b02…4f4c` |
| [`finalizeRecoveryUnanimous`, L429](../contracts-v4/src/PocketVault.sol#L425-L432) | keyStatus | As for `finalizeRecovery`: fails closed if the new key disappears. | `test_unanimous_can_be_replaced_and_fails_closed_if_key_disappears`, `test_unanimous_finalize_kills_queue_and_pending_changes` | |
| [`guardianFreeze`, L464](../contracts-v4/src/PocketVault.sol#L456-L470) | `_checkGuardianSigs` | A threshold of guardian ML-DSA signatures freezes spending for a fixed period. The owner key cannot lift a freeze. | `test_freeze_happy_path_and_auto_expiry`, `test_freeze_signatures_cannot_be_replayed_and_cannot_stack_while_frozen`, `test_owner_key_cannot_lift_a_freeze`, `invariant_no_spend_or_execute_succeeds_while_frozen` | guardian freeze 2 of 3: `0xa0042ee4…56cf`; thief spend while frozen, reverted Frozen: `0xd4ca2455…f416` |
| [`_checkGuardianSigs`, L630](../contracts-v4/src/PocketVault.sol#L621-L632) `verifyFor(signer, …)` | both | Each signer must be a distinct configured guardian with a valid signature from its own registered key. The loop is bounded by `MAX_GUARDIANS = 5` (ETH-004). | `test_recovery_same_guardian_twice_and_non_guardian_fail`, `test_max_five_guardians_accepted`, `test_old_guardian_signatures_cannot_be_replayed_after_veto` | |

### 5.3 PocketDrop (send by link)

| Call site | Calls | What it protects | Tests | Live on Diana |
|---|---|---|---|---|
| [`bind`, L184](../contracts-v4/src/PocketDrop.sol#L184) `verify(linkPk, …)` | pqcVerify | The one-time link key (ML-DSA-87, carried in the link fragment) signs which recipient, key hash and payout address the link binds to. A mempool observer cannot swap the recipient. | `test_bind_rejects`, `test_bind_state_expiry_and_rebind`, `test_digests_commit_to_everything` | thief swaps the recipient, reverted BadLinkSignature: `0xf72a9a09…6318` |
| [`claim`, L237](../contracts-v4/src/PocketDrop.sol#L237) `requireKey(recipient, recipientKeyHash)` | pqcKeyStatus | The recipient must hold a registered, proven ML-DSA-87 key that matches the key hash bound at `bind`. | `test_claim_key_requirements` | no proof of possession, reverted PossessionNotProven: `0x4664a69a…5b5b` |
| [`claim`, L238](../contracts-v4/src/PocketDrop.sol#L238) `verify(pk, recipientSig, …)` | pqcVerify | The recipient signs the claim, including `payTo`, with that key. | `test_claim_signature_checks`, `test_confirmed_claim_pays_the_pocket`, `test_full_journey_sender_pocket_to_recipient_pocket_through_the_router` | claim lands in the recipient Pocket: `0x94d872a4…a275` |

### 5.4 DropPool (one link, many claimers)

| Call site | Calls | What it protects | Tests | Live on Diana |
|---|---|---|---|---|
| [`claim`, L106](../contracts-v4/src/DropPool.sol#L106) `verify(linkPk, …)` | pqcVerify | The pool's link key approves this claimer and payout address. | `test_claim_rejects_bad_inputs`, `test_digests` | |
| [`claim`, L109](../contracts-v4/src/DropPool.sol#L109) `requireKey(recipient, 0)` | pqcKeyStatus | Only accounts with a proven ML-DSA-87 key can take a slot (one slot per account). | `test_account_without_pop_cannot_claim`, `test_same_account_cannot_claim_twice`, `invariant_one_slot_per_account_and_never_beyond_slots` | no PQ key, reverted NotRegistered: `0x634daaba…3e26` |
| [`claim`, L110](../contracts-v4/src/DropPool.sol#L110) `verify(pk, recipientSig, …)` | pqcVerify | The claimer signs with that key. | `test_two_distinct_claimers_get_paid_into_pockets` | |

### 5.5 PqGuard (drop-in check for other dApps)

| Call site | Calls | What it protects | Tests (PqGuard.t.sol) |
|---|---|---|---|
| [`isPqApproved`, L25](../contracts-v4/src/PqGuard.sol#L25) `verifyFor(account, …)` | both | Lets a plain PoP-proven ML-DSA account approve a digest. Contract accounts such as Pockets go through ERC-1271 (`PocketVault.isValidSignature`, above). | `test_pocket_and_plain_account_both_approve`, `test_replay_and_cross_account_signatures_fail`, `test_undeployed_pocket_and_non_pop_account_fail_closed`, `test_hostile_contract_accounts_are_false_not_reverts`, `testFuzz_random_signature_never_approves` |

`src/examples/PqGuardedCounter.sol` is a small consumer of PqGuard. It is deployed as the shared counter `0x5ae81c71b7ff0c93886df8fe7502f3c846c3835f` and is not part of the audited file.

**ECDSA.** No spend or recovery path uses an ECDSA authority. The relayer's secp256k1 key only pays gas. Relays are hybrid `MsgCrossVMCall` (secp256k1 + ML-DSA-87); the relayer's ECDSA-only EVM window is closed. A Pocket refuses any intent without the owner's ML-DSA-87 signature.

### 5.6 For jurors: the two Solidity PQC features, checked by hand

The project page can only show "Solidity PQC signature check" and "Solidity PQC key status" as Declared: the FAQ says these two features never turn Verified automatically and jurors check them in the repository. This is where to look, and how to confirm the deployed bytecode really calls the precompiles.

| Feature | Source | Deployed on Diana (v4 PROD, deployer `qor18yh4pvv4t2p8gk9ryqs9uxdv7lrxfugkaksdhq`) | Deployment tx (status 1) |
|---|---|---|---|
| pqcVerify `0x…0a01` and pqcKeyStatus `0x…0a02` | [`PqcLib.sol` L14-L16](../contracts-v4/src/PqcLib.sol#L14-L16) (constants), `verify` L44-L54, `keyStatus` L59-L99 | PocketVault implementation `0x899b289ef60444ac74d82dea5cacc6637a2a29c3` (every Pocket is an EIP-1167 clone of it) | `0x220d854be6d942af2e0f32bb8ca47794ee027967b2df27c95d91c0ec6ca245bc` |
| same | [`PocketDrop.sol`](../contracts-v4/src/PocketDrop.sol) bind / claim | PocketDrop `0xbc13b9ee91f31ed56932abdb796693515c351f00` | `0x5c69b08bd9d8201c56d9a54ee76cfaafe766460b29e6f06412c5299f2500aa7c` |
| same | [`DropPool.sol`](../contracts-v4/src/DropPool.sol) claim | DropPool `0xaa981588e5430e3db9a789a3754e108cc01e3d00` | `0xf44405b57d8bb41c15e6e59cc9ec84c65e936cdf5f7c5da7050473983d2e360a` |

Bytecode check (read 23 Nov 2026, 19:40 Cairo): the runtime code of all three contains `PUSH2 0x0a01` (`610a01`) and `PUSH2 0x0a02` (`610a02`), the precompile addresses. Re-check with `eth_getCode` on `https://evm-testnet.qore.host`. Live accepted and refused calls for both features are in sections 5.2-5.4 and on `/judges`.

## 6. Reproduce

```bash
cd contracts-v4
forge test                                   # 241 tests (v5.2), mock precompiles
FOUNDRY_PROFILE=realcrypto forge test        # 26 tests, real ML-DSA-87 via vm.ffi (needs npm ci in contracts-v4)
FOUNDRY_PROFILE=live forge test              # 31 tests, eth_call against the live Diana precompiles
sh script/ffi/mutation-check.sh              # accept-all verifier must break the real-crypto suite
node script/probe-precompiles.mjs            # precompile conformance probe (eth_call only)
forge coverage --report summary              # 100% on src/
node ../frontend/scripts/reverify.mjs        # re-checks every recorded live hash and both deployments on Diana
```

## 7. Testing beyond mocks (added 25 Nov 2026)

The default suite replaces the two precompiles with Solidity mocks. Three further layers check the real thing.

| Layer | What it proves | Where | Count |
|---|---|---|---|
| Real-crypto suite | Every signature in these tests is a real ML-DSA-87 signature. The `pqcVerify` stand-in calls out (`vm.ffi`) to two independent ML-DSA-87 implementations and accepts only when both agree. Covers spend, replay, tamper, a single flipped bit, wrong key, truncated / oversized / empty signatures, wrong domain, chain id, nonce and deadline, a rotated registry key, truncated keys, ERC-1271, guardian freeze, both drop modes and pool domain separation. | `contracts-v4/test-real/`, `contracts-v4/script/ffi/mldsa.mjs` | 26 tests |
| Mutation check | With the verifier forced to accept everything, the real-crypto suite must fail. It does: 19 of 26 tests fail (the 7 that pass do not depend on a signature being rejected). | `contracts-v4/script/ffi/mutation-check.sh`, CI job `contracts-realcrypto` | 19 / 26 fail as required |
| Live profile | The same 26 tests rerun with `pqcVerify` answered by the live Diana precompile (eth_call), plus 5 tests on live key status and on a fork (a fork has no precompile code, and `PqcLib` fails closed there). | `contracts-v4/test-live/`, CI job `contracts-live` | 31 tests |
| Precompile conformance | 43 eth_call cases against 0x0A01 / 0x0A02, compared with FIPS 204: 0 anomalies in 28 reached verify cases. Wrong sizes, ML-DSA-65 / 44, context and internal-API signatures return false (no revert). The key-status bytes offset is always 0x80. An empty message is refused at block 10,654,799 and accepted from 10,654,800 (archive query), an independent reproduction of a chain change; Pocket Drop never signs an empty message. The recorded answers are replayed against `PqcLib` in CI. | [`docs/PRECOMPILE_CONFORMANCE.md`](PRECOMPILE_CONFORMANCE.md), `contracts-v4/test/PrecompileConformance.t.sol` | 3 tests over the recorded answers |

v5 on chain: the deploy transactions of all 11 contracts and their runtime code hashes are in `contracts-v4/deployments/diana.json` (`v5`), re-checked by `reverify.mjs`. A live smoke on the v5 production instance (one drop sent, bound, claimed by a newcomer whose key registration was paid by the drip; one pool hosted, claimed and closed) is in [`contracts-v4/LIVE_RESULTS.md`](../contracts-v4/LIVE_RESULTS.md), section "v5 deploy and live smoke".

## 8. Stage 3 (v5): run procedure (completed 25 Nov 2026 UTC)

The QCAI auditor runs from the dashboard (`dashboard.qorechain.io/audit`, sidebar Build > AI Audit) and needs a signed-in dashboard account (email or identity provider). It cannot be started from a chain key or an API. Per the QoreChain docs, the first audit each UTC day is free; on testnet, extra audits are paid in test QOR from the dashboard's own test wallet after a "Confirm Security Audit" dialog (earlier runs showed 150 QOR).

1. Sign in, open AI Audit, set Blockchain to **Ethereum (EVM/Solidity)** (the setting used for Stages 1 and 2).
2. Name: `PocketDrop v5 (strict PqcLib)`. Paste `docs/audit/stage3/PocketDrop-v5-flattened.sol` (SHA-256 above).
3. Run Security Audit, then confirm. Make the report public.
4. Save the JSON from `https://dashboard.qorechain.io/api/proxy/audits/<id>` as `docs/audit/stage3/QCAI-stage3-<date>.json`, fill the Stage 3 row in section 1, and triage the findings like sections 2 and 3.

## 9. Stage 3 (v5) findings: resolution and tests

Run metadata:
- **Date:** 2026-11-25 22:26:43 UTC (2026-11-26 00:26:43 Africa/Cairo, UTC+2)
- **Target:** `dashboard.qorechain.io/audit`, Testnet, 150 test QOR fee, Blockchain `Ethereum (EVM/Solidity)`, Name `PocketDrop v5 (strict PqcLib)`
- **Audited source:** [`docs/audit/stage3/PocketDrop-v5-flattened.sol`](audit/stage3/PocketDrop-v5-flattened.sol), 1617 lines, SHA-256 `2b27a1498ff29dd73b4f1175e3e608f84c34dc9b2523b8c6c8e5bf8e2959e610`
- **Score history:** Stage 1 (v4) `82/100` -> Stage 2 (v4) `78/100` -> Stage 3 (v5) `85/100` (Risk: `MEDIUM`, Quantum Safe: `Not scored` for Ethereum/EVM setting)
- **Audit ID:** `QCAIA-1795645590445-DF0CEDA6`. Public report: https://dashboard.qorechain.io/audits/QCAIA-1795645590445-DF0CEDA6 (the report page title shows "Unknown contract"; the public audits list names it "PocketDrop v5 (strict PqcLib)").
- **Artifacts:** [`QCAI-stage3-v5.pdf`](audit/stage3/QCAI-stage3-v5.pdf), [`qcai-stage3-v5.json`](audit/stage3/qcai-stage3-v5.json), [`QCAI-stage3-v5-summary.png`](audit/stage3/QCAI-stage3-v5-summary.png), [`QCAI-stage3-v5-findings.png`](audit/stage3/QCAI-stage3-v5-findings.png).

Executive summary (verbatim from the report):
> The PocketDrop v5 contract implements a robust post-quantum secure smart account system with multiple security features including ML-DSA-87 signature verification, guardian-based recovery mechanisms, and reentrancy protection. However, there are several medium-severity issues related to access control and potential logic flaws that need attention. The contract follows best practices for post-quantum cryptography and includes comprehensive error handling.

| # | Severity | Reported location | Claim (verbatim) | Verdict | Code evidence (`contracts-v4/src`) & reasoning | Foundry tests |
|---|---|---|---|---|---|---|
| 1 | HIGH | `PocketVault.sol:750,780` (actual `PocketVault.sol:384-396,425-437`; flattened `:697-709,738-750`) | **Missing Access Control on Critical Functions:** "The `finalizeRecovery` and `finalizeRecoveryUnanimous` functions in PocketVault lack proper access control checks. These functions can be called by anyone, potentially allowing unauthorized key recovery." | **False positive** | Permissionless finalization is deliberate and documented in NatSpec ("Anyone may call"). The caller supplies no arguments and chooses neither `newOwner` nor `newKeyHash`. Both functions require a pending proposal (`recoveryAt != 0` / `uRecoveryAt != 0`, else `NoRecoveryPending`) created earlier via guardian ML-DSA-87 signatures (`proposeRecovery` lines 353–373, `proposeRecoveryUnanimous` lines 402–422), require `block.timestamp >= at` (else `TooEarly`), and re-verify `PqcLib.requireKey` on the proposed key before rotating `owner` and incrementing `epoch`. Threshold proposals remain vetoable by the owner (`vetoRecovery`, lines 376–381). | `test_stage3_random_caller_cannot_finalize_threshold_recovery_unauthorized`, `test_stage3_random_caller_cannot_finalize_unanimous_recovery_unauthorized` (`Stage3AuditRegression.t.sol`); `test_cannot_propose_while_pending_then_veto_clears`, `test_finalized_recovery_kills_queued_spends_and_pending_changes`, `test_finalize_fails_closed_if_new_key_disappears` (`PocketVault.t.sol`); `test_unanimous_finalize_kills_queue_and_pending_changes` (`PocketVaultFreeze.t.sol`); `testFuzz_forged_recovery_never_proposes`, `testFuzz_unanimous_recovery_is_not_vetoable` (`V4.fuzz.t.sol`) |
| 2 | MEDIUM | `PocketDrop.sol:360` (actual `PocketDrop.sol:311-323`; flattened `:1443-1455`) | **Potential Overflow in Daily Drip Calculation:** "In PocketDrop.sol, the calculation of daily drip spending may overflow if multiple large drips are processed within the same day." | **False positive** | `PocketDrop.sol` compiles under `pragma solidity ^0.8.24` (solc 0.8.28) with checked arithmetic and no `unchecked` block in `_validateCreate`. `drip` is `uint96`, bounded by `if (drip > MAX_DRIP) revert DripTooHigh();` (line 316), and `used = _dripSpent[msg.sender][day] + drip` (line 320) is bounded by `if (used > DAILY_DRIP_CAP) revert DailyDripCapExceeded();` (line 321), where `MAX_DRIP <= type(uint96).max` (constructor line 123). Overflow is impossible. | `test_stage3_daily_drip_checked_math_cannot_overflow_at_max_bounds` (`Stage3AuditRegression.t.sol`); `test_daily_drip_cap` (`PocketDrop.t.sol`); `testFuzz_drop_create_accounting` (`V4.fuzz.t.sol`) |
| 3 | MEDIUM | `PocketVault.sol:620` (actual `PocketVault.sol:456-473`; flattened `:769-786`) | **Potential Race Condition in Guardian Freeze:** "The guardian freeze functionality in PocketVault.sol has a potential race condition where multiple freeze requests could be processed simultaneously, leading to inconsistent freeze states." | **False positive** | EVM execution is sequential (no concurrent calls). `guardianFreeze` (`PocketVault.sol:456-473`) checks `if (nonce_ != freezeNonce) revert BadNonce();` (line 461) and `if (frozen()) revert AlreadyFrozen();` (line 462), then increments `freezeNonce = nonce_ + 1` (line 470) and sets `frozenUntil` (line 471). Any second freeze attempt in the same block or while frozen deterministically reverts with `BadNonce` or `AlreadyFrozen`. | `test_stage3_guardian_freeze_rejects_concurrent_or_second_freeze_same_block` (`Stage3AuditRegression.t.sol`); `test_freeze_signatures_cannot_be_replayed_and_cannot_stack_while_frozen` (`PocketVaultFreeze.t.sol`); `testFuzz_freeze_streak_never_exceeds_cap` (`V4.fuzz.t.sol`) |
| 4 | LOW | `PocketVault.sol:660` (actual `PocketVault.sol:621-632`; flattened `:934-945`) | **Unbounded Loop in Guardian Signature Validation:** "The `_checkGuardianSigs` function in PocketVault.sol contains nested loops that iterate over guardian arrays, which could be exploited to cause gas exhaustion." | **Informational (bounded)** | `MAX_GUARDIANS = 5` (`PocketVault.sol:53`) is enforced by `_validateGuardians` (line 671) in both `initialize` (line 213) and `setGuardians` (line 318). Inside `_checkGuardianSigs` (lines 621–632), every element must pass `_isGuardian(signers[i])` (`NotGuardian`) and uniqueness (`DuplicateSigner`) before signature verification, so any call with more than 5 signers reverts at or before index 5. Worst-case duplicate checks are `5 * 4 / 2 = 10` iterations. | `test_stage3_six_signers_always_revert_in_checkGuardianSigs` (`Stage3AuditRegression.t.sol`); `test_max_five_guardians_accepted`, `test_bad_guardian_configs_revert`, `test_recovery_same_guardian_twice_and_non_guardian_fail` (`PocketVault.t.sol`) |
| 5 | INFO | `PocketVault.sol:270` (actual `PocketVault.sol:232-235`; flattened `:545-548`) | **ERC-1271 Implementation:** "The PocketVault contract implements ERC-1271 correctly with the `isValidSignature` function." | **Informational** | `isValidSignature` (`PocketVault.sol:232-235`) verifies the owner's ML-DSA-87 signature against `owner` and `ownerKeyHash` over `PqcLib.pqMessage(hash)`, returning `0x1626ba7e` when valid and `0xffffffff` otherwise. Report recommends "None required." | `test_erc1271` (`PocketVault.t.sol`); `test_erc1271_applies_the_same_key_rules` (`Hardening.t.sol`); `test_pocket_and_plain_account_both_approve` (`PqGuard.t.sol`) |

Counts: 5 findings (1 high, 2 medium, 1 low, 1 info). 0 valid unmitigated bugs; no contract source changes required.

## 10. Stage 4 on the v5 source (superseded)

The Stage 4 flattened source is in [`docs/audit/stage4/`](audit/stage4/) (`PocketDrop-v5-stage4-flattened.sol`, SHA-256 `0716a307935475256cf1fd813e9317abbd567715f89481778a9e4770a251fc47`). A paid testnet re-run of that source failed twice on the dashboard side (HTTP 402 "Send failed"). No QOR was charged. Stage 4 then ran on the v5.1 source instead (section 12).

## 11. v5.1 (deployed 26 Nov 2026): open items fixed

v5.1 fixes the items still open after Stage 3 and folds in the Stage 4 cleanups; details, addresses and live txs in [`docs/V5_1.md`](V5_1.md).

| Item | Fix | Regression tests |
|---|---|---|
| F1 a copied first bind collected `relayerFee` (`contracts-v4/KNOWN_ISSUES.md`) | the link key signs `feeTo` (`POCKETDROP_BIND_V3`); `BadFeeTo` for zero or self | `test_v51_F1_frontrunner_cannot_take_the_relayer_fee`, `test_v51_F1_feeTo_must_be_a_real_address`; live F1 revert `0x6700c859…` |
| F2/F4 ERC-1271 and PqGuard approvals shared the intent message format | purpose tags `pocket-erc1271-v1` / `pqguard-v1`, digests bound to account and chainid | `test_v51_F2_outside_approvals_are_never_intents`, `test_v51_F2_untagged_plain_approval_refused`, `test_erc1271_real_signature` (real ML-DSA-87) |
| F3 router could hold and sweep QOR | `receive()` and the sweep removed | `test_v51_router_rejects_plain_sends`, `test_v51_relay_from_reverting_caller_succeeds` |
| Stage 4 cleanups (`audit/stage4/STAGE4_DIFF.md`) | recovery modifiers, subtractive drip headroom, `guardianFreeze` assert, `len > MAX_GUARDIANS` fail-fast | `test_stage3_six_signers_always_revert_in_checkGuardianSigs` (now `NotGuardian` first) and the existing suites |

Audit source for the next QCAI run: `docs/audit/stage4/PocketDrop-v5.1-flattened.sol` (1,944 lines, SHA-256 `22faf22b3aa59124a3cc19fa77f8dcc9d65e924a98ea147918deee02cdd61b8a`). `node contracts-v4/script/flatten-v51.mjs --check` proves it compiles alone and equals the deployed v5.1 runtime code (immutables masked).

## 12. Stage 4 (v5.1) findings: resolution and tests

QCAI ran on the v5.1 flattened source (the deployed code) on 26 Nov 2026 01:09 UTC (03:09 Cairo): `QCAIA-1795655356279-BA1C1020`, 82/100, risk HIGH, 0 critical. Cost 150 QOR (testnet). Full triage with the reasoning: [`audit/stage4/QCAI_V5_1_TRIAGE.md`](audit/stage4/QCAI_V5_1_TRIAGE.md). Evidence tests: `contracts-v4/test/QcaiV51AuditRegression.t.sol` (11 tests, run against the unchanged v5.1 `src/`). The report's line numbers do not point at the code they name (for example flattened line 410 is `contract PocketVault is IERC1271 {`).

| # | Severity | Finding | Resolution | Tests |
|---|---|---|---|---|
| 1 | HIGH | Missing access control on `finalizeRecovery` / `finalizeRecoveryUnanimous` | **False positive.** Finalize takes no arguments; the new owner and key were fixed by guardian ML-DSA-87 signatures at proposal time, the timelock and owner veto apply, the key is re-checked, and no value moves. | `test_qcai51_h1_attacker_cannot_propose_itself_with_guardian_sigs`, `test_qcai51_h1_third_party_finalize_reverts_without_pending_before_timelock_and_after_veto`, `testFuzz_qcai51_h1_finalize_outcome_is_independent_of_caller`, `testFuzz_qcai51_h1_unanimous_finalize_outcome_is_independent_of_caller`, `test_qcai51_h1_finalize_rechecks_the_approved_key` |
| 2 | MEDIUM | Overflow in `spent + drip <= DAILY_DRIP_CAP` | **False positive.** The quoted text is a comment; the code checks the headroom by subtraction before adding, and 0.8.28 checked math is a second guard. | `testFuzz_qcai51_m2_drip_sum_never_wraps_at_extreme_bounds`, `test_qcai51_m2_cap_is_exact_and_drip_is_bounded` |
| 3 | MEDIUM | Reentrancy in `Payout._pay` | **False positive.** Every entry point that pays is `nonReentrant` and CEI; `withdraw` zeroes the balance before the call; a failed push becomes a pull balance. | `test_qcai51_m3_reentry_into_every_entry_point_is_refused`, `test_qcai51_m3_deferred_balance_is_paid_exactly_once` |
| 4 | LOW | Gas limit in `_checkGuardianSigs` with large guardian sets | **Not exploitable.** `MAX_GUARDIANS = 5` at init and in `setGuardians`; more than 5 signers fails fast; worst case measured. | `test_qcai51_l4_six_guardians_rejected_at_deploy`, `test_qcai51_l4_worst_case_five_signer_check_is_bounded` |
| 5 | INFO | ERC-1271 implemented correctly | **Informational.** | `test_v51_real_erc1271_is_domain_separated_from_intents` (real crypto) |

Counts: 5 findings (1 high, 2 medium, 1 low, 1 info), 0 critical. 0 valid unmitigated bugs; the deployed v5.1 contracts are unchanged.

## 13. v5.2 (deployed 26 Nov 2026): Stage 4 items answered in code

The Stage 4 findings on v5.1 were false positives or bounded (section 12). v5.2 still turns each guarantee behind them into an explicit check, so the next run does not have to infer it; details, addresses, deploy txs and live txs in [`docs/V5_2.md`](V5_2.md), per-finding changes in [`audit/stage4/V5_2_CHANGES.md`](audit/stage4/V5_2_CHANGES.md).

| Stage 4 item | v5.2 change | Live evidence (BUILDER-RUN, Diana) |
|---|---|---|
| 1 finalize access control | `finalizeRecovery(authorizer, deadline, sig)` / `finalizeRecoveryUnanimous(...)`: the owner, a guardian or the approved new owner signs `finalizeDigest` with ML-DSA-87; the old owner is not accepted on the unanimous path | refused: unrelated authorizer `0xe44212b3…` (`NotAuthorized`), forged signature `0x743e98ad…` (`BadSignature`), before the delay `0x679e36b3…` (`TooEarly`), old owner on the unanimous path `0x8eeb97cd…` (`NotAuthorized`); accepted: new owner `0x6c1e0a00…`, guardian `0x186e007b…` |
| 2 drip sum | `spent > cap` checked first, then `drip > cap - spent`; constructor bound on the cap | Foundry `test_v52_drip_*` |
| 3 payout reentrancy | vault lock on every external-call function; `_pay` asserts the lock (`PayoutOutsideLock`) | Foundry `test_v52_payout_*`, `test_v52_vault_lock_*` |
| 4 guardian loop | bitmap duplicate check, every loop bounded by `MAX_GUARDIANS` | Foundry `test_qcai51_l4_*` |

Audit source for Stage 5: [`audit/stage5/PocketDrop-v5.2-flattened.sol`](audit/stage5/PocketDrop-v5.2-flattened.sol), 2,168 lines, SHA-256 `ec71d762edfc5343d867a7c674a05ff06b5796ec85c4576f79067f8d2fa81b7d` ([`SHA256SUMS`](audit/stage5/SHA256SUMS)). `node contracts-v4/script/flatten-v52.mjs --check` compiles it alone and compares each runtime bytecode with the build and with the code at the v5.2 addresses (immutables masked): all equal. Stage 5 ran on this file; see section 14.

## 14. Stage 5 (v5.2): three AI audit runs scored 85, 82 and 78

QCAI ran on the v5.2 flattened source (the deployed code, SHA-256 `ec71d762edfc5343d867a7c674a05ff06b5796ec85c4576f79067f8d2fa81b7d`) on 26 Nov 2026 03:38 UTC (05:38 Cairo), from a separate QCAI account: `QCAIA-1795664336974-576A1865`. Result: **78/100, risk MEDIUM**, Quantum readiness "Not scored" (expected for an EVM audit), 7 findings (1 high, 3 medium, 2 low, 1 info), 0 critical. Cost 150 QOR (testnet). Public report: https://dashboard.qorechain.io/audits/QCAIA-1795664336974-576A1865 (the report page title shows "Unknown contract"; the PDF names it "PocketDrop v5.2"). The record with the seven findings verbatim is [`audit/stage5/qcai-stage5-v5.2.json`](audit/stage5/qcai-stage5-v5.2.json); the PDF is [`audit/stage5/QCAI-stage5-v5.2.pdf`](audit/stage5/QCAI-stage5-v5.2.pdf); the public API is archived as [`audit/stage5/QCAI-stage5-v5.2-api.json`](audit/stage5/QCAI-stage5-v5.2-api.json) (e-mail field removed). The reasoning for each finding, with the exact code lines in `src/` and in the audited flattened file: [`audit/stage5/QCAI_V5_2_TRIAGE.md`](audit/stage5/QCAI_V5_2_TRIAGE.md). Evidence tests: `contracts-v4/test/QcaiV52AuditRegression.t.sol` (24 tests, all against the unchanged v5.2 `src/`).

**Three AI audit runs, three scores: 85 (v5), 82 (v5.1), 78 (v5.2).** The code got stricter each time (v5.1 and v5.2 added explicit checks for exactly the points the reports raised), and the score went down. The findings repeat: the reentrancy, finalize access control, drip overflow and guardian-loop titles appear in more than one run, including after the code was changed so that the stated concern could not occur. The report text and its line numbers differ between runs of the same code family. Each finding below has a verdict and at least one test that proves it, so a reviewer can check the claim instead of relying on the number. The QoreChain FAQ says the audit score is not fed into judging automatically and that jurors read the reports with the builder's explanations.

| # | Severity | Finding | Verdict | Tests |
|---|---|---|---|---|
| 1 | HIGH | Potential reentrancy in `Payout` (`_pay` has no guard of its own) | **False positive.** `_pay` reverts `PayoutOutsideLock` unless the lock is held, and every caller is `nonReentrant` with state changes first. | `test_qcai52_f1_pay_reverts_outside_lock_and_receiver_cannot_reenter_the_locked_path`, `test_qcai52_f1_vault_spend_receiver_cannot_reenter_spend`, `test_qcai52_f1_vault_executeQueued_receiver_cannot_reenter`, `test_qcai52_f1_claim_receiver_cannot_reenter_and_payout_is_recorded_once` |
| 2 | MEDIUM | Missing access control in recovery finalization (old owner and a veto) | **False positive.** A vetoed recovery has nothing pending; the unanimous path never accepts the old owner; on the threshold path the owner can only complete what the guardians approved. | `test_qcai52_f2_old_owner_cannot_finalize_a_recovery_it_vetoed`, `test_qcai52_f2_unanimous_path_never_accepts_the_old_owner`, `testFuzz_qcai52_f2_unrelated_authorizer_is_refused`, `test_qcai52_f2_threshold_owner_finalize_only_completes_the_guardian_approved_target` |
| 3 | MEDIUM | Potential overflow in the daily drip calculation | **False positive.** Subtractive headroom check before the sum, constructor bounds (uint128 cap), 0.8.28 checked math, no `unchecked` block in `src/`. | `test_qcai52_f3_constructor_bounds_cap_to_uint128_and_maxdrip_to_cap`, `testFuzz_qcai52_f3_exact_sum_up_to_the_cap_and_refusal_above`, `test_qcai52_f3_allowance_is_per_sender_and_resets_daily` |
| 4 | LOW | Unchecked return values in external calls (`PocketVault.sol`) | **False positive.** The vault has one low-level call (`_send`) and it is checked; the payout push is deferred on failure on purpose. | `test_qcai52_f4_failed_send_reverts_spend_and_changes_nothing`, `test_qcai52_f4_failed_send_keeps_the_queued_spend_pending`, `test_qcai52_f4_refused_payout_is_deferred_not_lost`, `test_qcai52_f4_return_bomb_receiver_does_not_affect_the_claim`, `test_qcai52_f4_gas_burning_receiver_is_deferred` |
| 5 | MEDIUM | Front-running of the guardian freeze through a predictable `freezeNonce` | **False positive.** The nonce is a replay counter; a freeze needs guardian ML-DSA-87 signatures that bind it. A front-runner can only deliver the freeze the guardians signed. | `test_qcai52_f5_attacker_who_knows_the_nonce_cannot_freeze`, `test_qcai52_f5_front_running_the_signed_freeze_only_delivers_the_intended_freeze`, `testFuzz_qcai52_f5_wrong_nonce_is_refused_and_changes_nothing`, `test_qcai52_f5_freeze_signature_is_bound_to_nonce_and_pocket` |
| 6 | LOW | Gas limit in `_checkGuardianSigs` | **Not exploitable.** `MAX_GUARDIANS = 5` at init, fail-fast above 5 signers, bitmap duplicate check; worst case measured. | `test_qcai52_f6_six_signers_revert_before_any_signature_work`, `test_qcai52_f6_guardian_set_is_capped_at_deploy`, `test_qcai52_f6_five_of_five_unanimous_check_gas_is_bounded` |
| 7 | INFO | ERC-1271 implementation | **Informational (positive).** | `test_qcai52_f7_erc1271_accepts_only_the_owners_bound_approval` |

Counts: 7 findings (1 high, 3 medium, 2 low, 1 info), 0 critical. 0 valid unmitigated bugs; the deployed v5.2 contracts are unchanged by this triage.

## 15. Stage 6 (PocketRequest, Ask by link): 72 / MEDIUM, 0 valid

QCAI ran on [`audit/stage6/PocketRequest-flattened.sol`](audit/stage6/PocketRequest-flattened.sol) (576 lines, SHA-256 `048af319aafce1046b4717349b448d8a9877c0b7882e8aecfde01cd2886334c6`, equal to `forge flatten contracts-v4/src/PocketRequest.sol` of the deployed source) on 1 Dec 2026 00:28 Cairo (30 Nov 22:28 UTC), name "PocketRequest (Ask by link, v5.2 add-on)", Testnet, 150 QOR. Result: **72/100, risk MEDIUM**, Quantum readiness "Not scored", 6 findings. No report id was shown. Deployed code: prod `0x81e0fad0e0799877a695b3c7df35fe164769a284`, lab `0x1609202ac2be3828244ef4e096cb9d6d7fffb3dc`. The line numbers cited by the report (230 to 274) fall inside `PqcLib` in the submitted file, so each finding is mapped by the function it names. Full reasoning with exact lines: [Stage 6 triage](audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md).

| # | Severity | Finding | Verdict | Tests |
|---|---|---|---|---|
| 1 | HIGH | Reentrancy in `_pay` ("lock released before the call") | **False positive.** `nonReentrant` releases the lock after the body, so it is held during the transfer; `create`, `pay` and `cancel` all carry it; state is Paid before the call. | `test_qcai1_reentrantPayeeCannotReenterAnyEntryPoint`, `test_qcai1_aBubblingReentryUndoesTheWholePayment`, `test_qcai1_lockIsBackToFreeAfterEachCall` |
| 2 | MEDIUM | Missing access control on cancel / pay | **False positive (cancel), by design (pay).** `cancel` is payee-only, the payee is the asking factory Pocket, which calls it only after its owner's ML-DSA-87 intent; anyone may pay, the QOR only reaches the payee. | `test_qcai2_onlyTheAskingPocketCanCancel`, `test_qcai2_anyonePaysButTheMoneyOnlyReachesTheAskingPocket` |
| 3 | MEDIUM | Overflow, `uint96` amount vs `uint256` bounds | **False positive.** Lossless widening; constructor caps `maxAmount` at `type(uint96).max`; `msg.value` compared in `uint256`. | `test_qcai3_amountBoundsAtTheEdges`, `test_qcai3_maxAmountCannotExceedUint96`, `test_qcai3_valueAbove2pow96IsNotTruncatedToTheAmount`, `testFuzz_qcai3_onlyAmountsInsideTheBoundsAreStored` |
| 4 | LOW | Unchecked low-level call return | **False positive.** Checked: `if (!ok) revert SendFailed();` the whole payment reverts. | `test_qcai4_aPayeeThatRefusesQorRevertsWithSendFailed` |
| 5 | MEDIUM | Front-running: Pocket / key-registry state can change between ask and pay | **By design** (the recommended snapshot is stored). The re-check against the snapshot is the feature; a change can only refuse, never redirect, and only the asker's own Pocket can make it. | `test_qcai5_theSnapshotIsStoredAtAskTime`, `test_qcai5_aKeyChangeInTheSameBlockBeforeThePayIsRefusedAndThePayerKeepsTheMoney`, `test_qcai5_aFrontRunningPayerOnlyPaysTheAskerAndTheLatePayerIsRefused` |
| 6 | LOW | Unbounded storage growth | **Informational.** Mapping by id, no iteration; each ask costs the asker an ML-DSA-87 intent and gas; kept as the on-chain record. | `test_qcai6_payCostDoesNotGrowWithTheNumberOfRequests` |

Counts: 6 findings (1 high, 3 medium, 2 low), 0 critical. 0 valid; `PocketRequest` is unchanged and was not redeployed.

