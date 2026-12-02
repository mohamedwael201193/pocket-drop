# AI usage

This file says what people did on Pocket Drop and what was done with AI assistance. It is written to be accurate, not flattering.

## Summary

Pocket Drop was built by its human builder (the repository owner) working with an AI coding assistant. The builder chose the product, the track, the rules and every external action. The assistant wrote most of the code, tests, scripts and documentation under the builder's direction. Every claim in the repo is backed by a mined Diana transaction, a test, or a file a script produced. No number was typed in by hand from an AI answer.

## What the builder did

- Chose the idea (send QOR by link into a post-quantum smart account) and the Post-Quantum dApp track.
- Set the rules the work follows: contracts frozen after the audit; no mocks, fake numbers or fake users; testnet-only labelling; LIVE/RECORDED badges on every figure; one navigation (Send, Receive, Pocket, Proof); and the design direction.
- Made the decisions that need judgement or carry risk: what to build next, what to cut, when to deploy, and every spend of testnet QOR.
- Owned the wallets and secrets (deployer, relayer, sponsor and test wallets, GitHub and Vercel credentials). Approved the BUILDER-RUN QoreX wallet run before it was done.
- Supplied the design images in `frontend/public/`. A script only resized and converted them.
- Reviewed the results, the drafts and the public text before anything was published.

## What was AI-assisted

| Area | What the assistant did | How it was checked |
|---|---|---|
| Solidity (`contracts-v4/src`) | Wrote and revised the contracts to the builder's spec: PocketVault, factory, router, PocketDrop, DropPool, PqcLib, PqGuard. | 241 Foundry tests with 100% coverage of `src/`; five QCAI runs (Stages 1–5, the last three scored 85, 82 and 78 and every finding has a test) ([docs/AUDIT.md](docs/AUDIT.md)); live attack runs on Diana ([contracts-v4/LIVE_RESULTS.md](contracts-v4/LIVE_RESULTS.md)) |
| Tests | Wrote unit, fuzz and invariant tests, backend and frontend unit tests, and Playwright e2e and QA specs. | CI on every push; the counts are recorded by `frontend/scripts/count-tests.mjs` |
| Relayer API (`backend/`) | Wrote the endpoints, input validation, rate limits, health and stats. | Backend unit tests; the deployed API |
| Web app (`frontend/`) | Wrote the pages and the signing code, and reworked layouts within the given design. | Playwright on the deployed app (Chromium and WebKit, 390 px and 1440 px), screenshots in `frontend/evidence/` |
| Live runs and scripts | Wrote the deploy scripts, the live attack runner, the Q-Day bait setup and the hourly attacker bot, and the re-verification script. | `node frontend/scripts/reverify.mjs` re-checks every recorded hash against the chain |
| Documentation | Drafted the README, AUDIT, THREAT_MODEL, KNOWN_ISSUES and this file. | Reviewed by the builder; every number links to its source |
| Audit triage | Read the QCAI reports and proposed a verdict and tests for each finding. | Each verdict names tests that exist and pass |

## Workflow

The work ran as a loop between the owner and AI coding agents, with the owner deciding and the agents building and checking.

1. **Brief.** The owner writes the goal, the rules (testnet only, frozen contracts, labels on every number, no fake users) and what needs approval.
2. **Plan from evidence.** An agent reads the repo, the live app, the chain and the official QoreChain docs and workshop, then writes an ordered plan with effort, risk and a cut line for each item. Separate agents act as independent reviewers: they score the project on the published rubric, red-team the threat model and look for broken pages. Their reports go to the owner, not into the product.
3. **Build in small commits.** One agent at a time changes the code, in small commits on `main`, each with its tests.
4. **Verify before reporting.** No agent's report is accepted without a check: tests run locally and in CI, transaction hashes re-read on Diana (`eth_getTransactionReceipt` status 1, or Cosmos REST code 0 for native txs), live pages and API answers fetched after each deploy, `reverify.mjs` re-run, and a secret scan before every push.
5. **Hand off.** Every finished item gets a dated entry (time in Cairo, UTC+2) in a private hand-off log: what changed, commits, hashes, test counts, what is left. The next agent starts from that log, not from memory.

## Verification gates

| Gate | What it catches |
|---|---|
| CI on every push (contracts, real-crypto ML-DSA-87, live precompiles, frontend, backend, reverify) | regressions, a verifier that accepts everything (mutation check), drift between recorded hashes and the chain |
| `node frontend/scripts/reverify.mjs` | any recorded transaction that is missing, failed, or not what the docs say |
| Scheduled jobs (`warm-stats`, `qday-bot`, `refill-relayer`, `renew-window`) | a slow or broken endpoint, an empty relayer, a closed relay window; `warm-stats` fails the run on any non-200 answer |
| Pre-push secret scan | a key or token in a commit |
| Pre-send checks in live scripts (for example `PocketFactory.predict`, code and key-hash checks before a deploy) | a wrong parameter that would send funds to the wrong address |

## Examples from the history

- **A silent outage, found and fixed.** A review on 30 Nov 2026 found that `/api/stats` had been timing out (504) since about 28 Nov while the warm-up job still showed green, so the landing page never left its labelled snapshot. Fix: v4 logs up to a recent block are read from a committed snapshot (`backend/config/v4-log-snapshot.json`, written by `backend/scripts/snapshot-v4-logs.ts`) and only newer blocks are scanned; the result was checked to be identical to a full scan (about 0.4 s instead of about 53 s), and the warm-up job now fails on any non-200 answer.
- **A promised step, delivered with checks.** Bait B5 had been funded at its predicted address but not deployed. `contracts-v4/script/qday/deploy-b5.mjs` checks the predicted address, that no code exists yet and that the registered key hash matches before it sends anything, then re-reads owner, key hash and balance after the deploy.

## What the human contribution is

The owner decided what Pocket Drop is and what it is not, set every rule above, approved every deployment, spend and public message, held every key, and accepted or rejected each result. Agents never posted publicly, never contacted anyone and never touched mainnet.

## AI inside the product

The app itself has no AI features. The only AI service involved is the organisers' QCAI contract audit, which is required by the track.

## Limits

- AI-written code can be wrong in ways tests do not catch. Treat the threat model and known issues as the honest boundary of what has been checked.
- Everything runs on the Diana testnet. Nothing here has been reviewed for mainnet use.
