# Coverage (src/ only)

`FOUNDRY_PROFILE=coverage forge coverage --report summary --no-match-coverage "test/"` (solc 0.8.28, optimizer off so source maps are exact).
100% line, statement, branch and function coverage on every file in `src/`, including `PocketRequest.sol` (Ask by link, 70/70 lines, 25/25 branches). 2 Dec 2026: Tests: 261 unit, 30 fuzz, 18 invariant functions (295 Foundry tests; the 18 invariants run as 4 stateful suites), adding 39 PocketRequest tests (`test/request/`) and 14 QCAI Stage 6 (PocketRequest) evidence tests in `test/request/QcaiPocketRequestRegression.t.sol`. Before PocketRequest, v5.2 (26 Nov 2026): Tests: 210 unit, 27 fuzz, 18 invariant functions (241 Foundry tests; the 18 invariants run as 4 stateful suites), including 11 QCAI Stage 4 (v5.1) evidence tests in `QcaiV51AuditRegression.t.sol`, 24 QCAI Stage 5 (v5.2) evidence tests in `QcaiV52AuditRegression.t.sol` (tests only, `src/` unchanged, so coverage is unchanged) and 12 v5.2 hardening tests in `V52Hardening.t.sol`. Before the Stage 5 evidence tests: 189 unit, 24 fuzz (217). v5.1 had 177 unit, 24 fuzz (205). v5 had 165 unit, 21 fuzz (190). Added 23 Nov 2026 (tests only, `src/` unchanged so coverage is unchanged): `KeyStatusVectors.t.sol`, `Hardening.t.sol`, and two liveness invariants (every live link / pool unwinds after expiry). New: guardian freeze + unanimous recovery (19 unit, 4 fuzz, 5 invariants incl. "no spend or execute succeeds while frozen").
CI profile (`FOUNDRY_PROFILE=ci forge test`: fuzz 10,000 runs, invariants 256 runs x depth 50): 295 passed, 0 failed (2 Dec 2026, v5.2 plus PocketRequest, plus a PqcLib test added by the mutation check, including 5 Stage 3, 11 Stage 4, 24 Stage 5 and 14 Stage 6 audit regression tests and 12 v5.2 hardening tests). Real ML-DSA-87 profile: 30 passed (an accept-all verifier fails 22); live-precompile profile: 37 passed. On 26 Nov 2026 (v5.2 only): 241, 26 and 31.

| File | % Lines | % Statements | % Branches | % Funcs |
|---|---|---|---|---|
| src/DropPool.sol | 100.00% (58/58) | 100.00% (92/92) | 100.00% (20/20) | 100.00% (9/9) |
| src/Payout.sol | 100.00% (21/21) | 100.00% (22/22) | 100.00% (7/7) | 100.00% (4/4) |
| src/PocketDrop.sol | 100.00% (133/133) | 100.00% (200/200) | 100.00% (40/40) | 100.00% (18/18) |
| src/PocketFactory.sol | 100.00% (19/19) | 100.00% (23/23) | 100.00% (2/2) | 100.00% (4/4) |
| src/PocketRequest.sol | 100.00% (70/70) | 100.00% (109/109) | 100.00% (25/25) | 100.00% (10/10) |
| src/PocketRouter.sol | 100.00% (22/22) | 100.00% (31/31) | 100.00% (5/5) | 100.00% (5/5) |
| src/PocketVault.sol | 100.00% (313/313) | 100.00% (392/392) | 100.00% (78/78) | 100.00% (50/50) |
| src/PqGuard.sol | 100.00% (10/10) | 100.00% (16/16) | 100.00% (3/3) | 100.00% (3/3) |
| src/PqcLib.sol | 100.00% (73/73) | 100.00% (113/113) | 100.00% (20/20) | 100.00% (9/9) |
| src/examples/PqGuardedCounter.sol | 100.00% (6/6) | 100.00% (6/6) | N/A (0/0) | 100.00% (2/2) |
| Total | 100.00% (725/725) | 100.00% (1004/1004) | 100.00% (200/200) | 100.00% (114/114) |
