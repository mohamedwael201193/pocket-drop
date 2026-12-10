<p align="center">
  <img alt="Pocket Drop. Text it. Only they can claim it. Send QOR to a friend with no wallet; their browser makes a post-quantum Pocket. ML-DSA-87 checked on chain by pqcVerify 0x0A01, 0 Q-Day thefts." src="docs/assets/cover.png" width="100%">
</p>

<h1 align="center">Pocket Drop</h1>

<p align="center"><b>Text it. Only they can claim it.</b><br>Send testnet QOR by link to someone with no wallet. Their browser makes a post-quantum Pocket that only their ML-DSA-87 key can move.</p>

<p align="center">
  <a href="https://github.com/mohamedwael201193/pocket-drop/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/mohamedwael201193/pocket-drop/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0b6b4b"></a>
  <a href="#tests"><img alt="Tests: 295 Foundry, 30 real ML-DSA-87, 37 live" src="https://img.shields.io/badge/foundry-295%20%C2%B7%2030%20real%20crypto%20%C2%B7%2037%20live-0b6b4b"></a>
  <a href="#verify-it-yourself"><img alt="reverify: 910 checks, 0 failed" src="https://img.shields.io/badge/reverify-910%20checks%20%C2%B7%200%20failed-0b6b4b"></a>
  <a href="#hostile-calls-on-the-live-contracts"><img alt="Hostile calls on the live contracts, hourly" src="https://github.com/mohamedwael201193/pocket-drop/actions/workflows/hostile-campaign.yml/badge.svg?branch=main"></a>
  <a href="#how-the-chain-checks-the-post-quantum-signature"><img alt="Signatures: ML-DSA-87 (FIPS 204), checked on chain by pqcVerify 0x0A01" src="https://img.shields.io/badge/ML--DSA--87-FIPS%20204%20%C2%B7%20pqcVerify%200x0A01-0b6b4b"></a>
  <a href="#contracts-on-diana-v52"><img alt="Contracts: v5.2, no owner, admin, pause or upgrade" src="https://img.shields.io/badge/contracts-v5.2%20%C2%B7%20no%20admin%20%C2%B7%20no%20upgrade-18181b"></a>
  <a href="#contracts-on-diana-v52"><img alt="Network: QoreChain Diana testnet, EVM 9800" src="https://img.shields.io/badge/QoreChain-Diana%20testnet%20%C2%B7%20EVM%209800-18181b"></a>
  <a href="https://build.qorechain.io/p/pocket-drop"><img alt="Hackathon: QoreChain Build Before Q-Day, Post-Quantum dApp track" src="https://img.shields.io/badge/Build%20Before%20Q--Day-Post--Quantum%20dApp%20track-18181b"></a>
  <a href="#tech-stack"><img alt="Stack: Solidity 0.8.28, Foundry, React, Vite, TypeScript" src="https://img.shields.io/badge/stack-Solidity%200.8.28%20%C2%B7%20Foundry%20%C2%B7%20React%20%C2%B7%20Vite%20%C2%B7%20TypeScript-18181b"></a>
</p>

<div align="center">

[![Built on QoreChain](https://build.qorechain.io/badge/pocket-drop.svg)](https://build.qorechain.io/p/pocket-drop)

</div>

<p align="center">
  <a href="https://pocket-drop.vercel.app"><b>Live app</b></a> ·
  <a href="https://pocket-drop.vercel.app/judges">Judges checklist</a> ·
  <a href="https://pocket-drop.vercel.app/qday">Q-Day drill</a> ·
  <a href="https://pocket-drop-api.vercel.app/api/health">API health</a> ·
  <a href="docs/AUDIT.md">Audit</a> ·
  <a href="#demo">Demo film</a> ·
  <a href="https://build.qorechain.io/p/pocket-drop">Submission page</a> ·
  <a href="https://explore.qore.network/address/0xe0a2679ae760a843880489c8cf8da15c00559a88">Explorer (switch to Testnet)</a> ·
  <a href="#proofs-and-evidence">Proofs</a>
</p>

### Quick links

| Use it | Verify it | Read it | Attack it |
|---|---|---|---|
| [Live app](https://pocket-drop.vercel.app)<br>[Try it in 60 seconds](#try-it-in-60-seconds)<br>[Demo film](#demo)<br>[Screens](#screens) | [`/judges`](https://pocket-drop.vercel.app/judges)<br>[`/check`](https://pocket-drop.vercel.app/check)<br>[`/radar`](https://pocket-drop.vercel.app/radar)<br>[Verify it yourself](#verify-it-yourself) | [Manual](docs/MANUAL.md)<br>[Spec](SPEC.md)<br>[Audit](docs/AUDIT.md)<br>[Threat model](docs/THREAT_MODEL.md) | [`/qday`](https://pocket-drop.vercel.app/qday) (published classical keys)<br>[Hostile calls](#hostile-calls-on-the-live-contracts)<br>[Known issues](#known-issues)<br>[Trust model](#trust-model-and-custody) |

| API | What it returns |
|---|---|
| [`/api/health`](https://pocket-drop-api.vercel.app/api/health) | relayer, relay lane and balances |
| [`/api/stats`](https://pocket-drop-api.vercel.app/api/stats) | counts read from the chain logs, `summary` first |
| [`/api/radar`](https://pocket-drop-api.vercel.app/api/radar) | the per-instance numbers behind [`/radar`](https://pocket-drop.vercel.app/radar), from the same scan as `/api/stats` |
| [`/api/qday`](https://pocket-drop-api.vercel.app/api/qday) | the five bait Pockets and the attack log |

### Where to start

| You are | Start here |
|---|---|
| A judge | [For judges in 60 seconds](#for-judges-in-60-seconds), then [By judging criterion](#by-judging-criterion) |
| A user | [Try it in 60 seconds](#try-it-in-60-seconds), then [What a link costs](#what-a-link-costs) |
| A developer | [Architecture](#architecture), [Run it locally](#run-it-locally), [Repository layout](#repository-layout) |
| A security reviewer | [How the chain checks the post-quantum signature](#how-the-chain-checks-the-post-quantum-signature), [Threats at a glance](#threats-at-a-glance), [Known issues](#known-issues) |

**Send QOR to someone who has no wallet.** You share a link. Their browser makes an ML-DSA-87 (FIPS 204) key and a **Pocket**: a smart account that only that key can move.

**A leaked classical key cannot move the money.** Every spend needs a post-quantum signature, and the chain checks it through its `pqcVerify` (0x0A01) and `pqcKeyStatus` (0x0A02) precompiles. No server does that check.

**Why start at the link.** Moving an existing wallet to post-quantum keys means migrating a classical key that already holds money. Someone getting their first QOR has no such key: the link gives them a Pocket whose every spend is post-quantum from the first one, so there is nothing to migrate later.

**Everything below is on the QoreChain Diana testnet** (EVM chain id 9800, Cosmos chain id `qorechain-diana`). The QOR there has no monetary value. Track: Post-Quantum dApp.

**Proof in one screen.** Each row is one Diana transaction; open it in the explorer or read the raw Cosmos REST record (code 0, events included). Steps before each claim (bind, key registration, sender confirm) are in [Real test: outside Confirmed claims](#real-test-outside-confirmed-claims).

| What happened | Diana height | Explorer | Cosmos REST |
|---|---|---|---|
| Outside recipient claims a Confirmed link from their own phone (s20) | 11,054,841 | [`40A0FDFF…`](https://explore.qore.network/tx/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04) | [tx record](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04) |
| Second outside recipient claims (s21) | 11,055,293 | [`038933B2…`](https://explore.qore.network/tx/038933B24E2FD8B9214757CEC3B17ED08642AA6EE4354867D77BE5F8B8D3C596) | [tx record](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/038933B24E2FD8B9214757CEC3B17ED08642AA6EE4354867D77BE5F8B8D3C596) |
| The s21 recipient confirms a link from their own Pocket with their own ML-DSA-87 key (s24) | 11,056,093 | [`3AADD0AC…`](https://explore.qore.network/tx/3AADD0AC89B7771E5AD4CA788F11024F349E04DDAE270BC8A7C8BDAB2952B189) | [tx record](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/3AADD0AC89B7771E5AD4CA788F11024F349E04DDAE270BC8A7C8BDAB2952B189) |
| Third person claims that link (s24) | 11,056,095 | [`CB688F58…`](https://explore.qore.network/tx/CB688F58D9FDFB740A944B5318EC0108AC6CBC29D74BD13D9D9B9D8DFCEBE121) | [tx record](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/CB688F58D9FDFB740A944B5318EC0108AC6CBC29D74BD13D9D9B9D8DFCEBE121) |
| Claim paid to a given QoreX wallet, opened in the QoreX in-app browser per the user (s22) | 11,147,405 | [`EB899AE3…`](https://explore.qore.network/tx/EB899AE3C3D8352EBA00BF4F8E62BC7AC89F90B998E5AE7CDF5DC09ABFEB66BE) | [tx record](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EB899AE3C3D8352EBA00BF4F8E62BC7AC89F90B998E5AE7CDF5DC09ABFEB66BE) |
| Signed release: manifest hash in the memo, chain event `pqc_hybrid_verify` = verified (secp256k1 + ML-DSA-87) | 11,149,209 | [`003899C9…`](https://explore.qore.network/tx/003899C96BC153851DAD0BB95D589BBC4689D3F474351390CAA05471E242CDBA) | [tx record](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/003899C96BC153851DAD0BB95D589BBC4689D3F474351390CAA05471E242CDBA) |
| A key rotation does not move a Pocket: after `MsgRotatePQCKey` (A → B) a spend signed with the new key is refused | 11,151,984 | [`0xdccf3c81…`](https://explore.qore.network/tx/0xdccf3c811fae86cf0e540dfaa5c6ff66f20f40e44eeeac0a454ee95329112f55) | rotation [tx record](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/ADA977548DE0FB0FB9BBDC2DC2431F3F25E7236B5292F9D86AF802E57016AD47) |
| 1,000 calls replayed against the live contracts, 639 of them hostile (wrong key, classical key, replay, stranger): 0 accepted, every refusal the predicted error | live, hourly | | [`docs/evidence/campaign/2026-12-02.json`](docs/evidence/campaign/2026-12-02.json) |
| Foundry suite on the contracts | | | 295 passed, 0 failed |

**Live right now (one call, read from the chain):** [`/api/stats`](https://pocket-drop-api.vercel.app/api/stats) opens with `summary`, the v5.2 production contracts only: links created, claimed and open; QOR funded, paid out and **held in escrow now**, checked against the live `PocketDrop` balance (`reconciles: true`); every personal link claimed by an outside account, with its transaction; the claim made inside the QoreX app; and how many ML-DSA-87 signatures `pqcVerify` accepted. Each number has its source next to it, and `verifyIn60s` gives the `curl` lines to check it yourself.

**What you do not have to trust.** No server signs, attests or approves a claim. The link secret stays in the browser (after `#k=`), the contracts check the ML-DSA-87 signatures through `pqcVerify` themselves, and the relayer only pays gas: it can delay a relay, never forge one, and anyone can relay it themselves. The release is pinned too: every file of commit `e97eec3` is hashed in a manifest whose hash sits in a hybrid-signed Diana transaction, and 20 of 20 hand-written mutants of the post-quantum checks fail the tests ([Verify it yourself](#verify-it-yourself), [mutation check](#mutants)). Limits: testnet only, browser-held keys, and the rest in [Known issues](#known-issues).

## At a glance

```mermaid
flowchart LR
    A["Sender<br/>creates a link<br/>QOR goes into escrow"] --> B["Link sent by any channel<br/>(secret stays after #k=)"]
    B --> C["Recipient opens it<br/>no wallet needed"]
    C --> D["Browser makes an<br/>ML-DSA-87 key and a Pocket"]
    D --> E["Sender confirms<br/>4 words of the key"]
    E --> F["Claim signed with<br/>the ML-DSA-87 key"]
    F --> G{{"pqcVerify 0x0A01<br/>checks it on chain"}}
    G -->|valid| H["QOR paid into<br/>the recipient's Pocket"]
    G -->|"classical key, wrong key, replay"| X["Refused by the contracts"]
```

| | |
|---|---|
| **Who can move the money** | Only the ML-DSA-87 key of the Pocket; a leaked classical key cannot. |
| **Who checks the signature** | The chain, through the `pqcVerify` and `pqcKeyStatus` precompiles. No server signs, attests or approves a claim. |
| **What the relayer does** | Pays gas. It can delay a relay, never forge one, and anyone can relay it themselves. |
| **Where it runs** | QoreChain Diana testnet (EVM chain id 9800); the QOR there has no monetary value. |

## Contents

<details open>
<summary><b>All sections</b> (click to fold)</summary>
<br>

- **[At a glance](#at-a-glance)**
- **[For judges in 60 seconds](#for-judges-in-60-seconds)**: [Post-Quantum dApp requirements, one proof each](#post-quantum-dapp-requirements-one-proof-each) · [By judging criterion](#by-judging-criterion)
- **[Demo](#demo)**
- **[Try it in 60 seconds](#try-it-in-60-seconds)**
- **[Architecture](#architecture)**
- **[How a Confirmed link works](#how-a-confirmed-link-works)**
- **[How the chain checks the post-quantum signature](#how-the-chain-checks-the-post-quantum-signature)**: [A key rotation on chain cannot move a Pocket (2 Dec 2026)](#a-key-rotation-on-chain-cannot-move-a-pocket-2-dec-2026)
- **[QoreChain features used](#qorechain-features-used)**
- **[Ask by link (30 Nov 2026)](#ask-by-link-30-nov-2026)**
- **[What a link costs](#what-a-link-costs)**
- **[Real test: real phone, real SMS](#real-test-real-phone-real-sms)**: [Real test: outside Confirmed claims](#real-test-outside-confirmed-claims) · [Real test: end to end on the official URL](#real-test-end-to-end-on-the-official-url) · [Deliver anywhere](#deliver-anywhere)
- **[Who has used it](#who-has-used-it)**: [Public calls on X](#public-calls-on-x)
- **[Screens](#screens)**
- **[The story](#the-story)**
- **[Manual](#manual)**: [Run it locally](#run-it-locally) · [Tech stack](#tech-stack) · [Repository layout](#repository-layout)
- **[Contracts on Diana (v5.2)](#contracts-on-diana-v52)**
- **[Numbers](#numbers)**
- **[Tests, mutation and re-checks](#tests-mutation-and-re-checks)**
- **[Audit](#audit)**
- **[Verify it yourself](#verify-it-yourself)**: [Hostile calls on the live contracts](#hostile-calls-on-the-live-contracts)
- **[Proofs and evidence](#proofs-and-evidence)**
- **[Threats at a glance](#threats-at-a-glance)**
- **[Trust model and custody](#trust-model-and-custody)**
- **[Security and cryptographic inventory](#security-and-cryptographic-inventory)**
- **[Known issues](#known-issues)**
- **[FAQ](#faq)**
- **[Milestones](#milestones)**
- **[Credits](#credits)**
- **[License](#license)**

</details>

## For judges in 60 seconds

| Question | Answer | Check it |
|---|---|---|
| What is it? | Send testnet QOR by link to someone with no wallet. Their browser makes an ML-DSA-87 key and a Pocket (smart account) that only that key can move. | [Live app](https://pocket-drop.vercel.app) |
| Who checks the post-quantum signature? | The chain. Every spend is an ML-DSA-87 intent verified by the contracts through `pqcVerify` (0x0A01) and `pqcKeyStatus` (0x0A02). No server, verifier or attestation sits in the claim path; the relayer only pays gas and cannot forge an intent. | [`/check`](https://pocket-drop.vercel.app/check) re-runs each signature check in your browser |
| What if the link is intercepted? | Confirmed mode (in the contracts since the first commit, [`a08689e`](https://github.com/mohamedwael201193/pocket-drop/commit/a08689e), 19 Nov 2026, and the app's default mode): whoever opens the link can bind a key, but the money moves only after the sender confirms four words of that key. Drill on v5.2 with a texted link (BUILDER-RUN, 30 Nov 2026): the interceptor's bind succeeded, its claims [before](https://pocket-drop.vercel.app/check/0x795372fb2e01fa2511752dc8faeae1b2d4fd9a03327eab347a1fa8c23db59f3d) and [after the cancel](https://pocket-drop.vercel.app/check/0x35fc992be0b1985dca10d26e1c7421f3ef92135732e99c80a7521b0f9833631f) reverted, and the re-sent link was [claimed](https://pocket-drop.vercel.app/check/0x677d7ed6c086b59215da76488254cca86c6ed722905c678becd29fb9c437f4f2) after the sender's [confirm](https://pocket-drop.vercel.app/check/0xa03907388e4e1df3d94dc074047ac503dddf24da80dcdcb426711eeb54e87ed2). | [How it works](docs/MANUAL.md#how-it-works), [`/judges`](https://pocket-drop.vercel.app/judges) |
| Does a leaked classical key move money? | No. Five bait Pockets (v4 Pockets, on purpose) have their secp256k1 keys **published**; all five are deployed and each holds 0.2 QOR (LIVE). Our hourly bot attacks them; successful thefts so far: 0. | [`/qday`](https://pocket-drop.vercel.app/qday), [`/api/qday`](https://pocket-drop-api.vercel.app/api/qday) |
| Which contracts are live? | v5.2 production on Diana (EVM 9800), deployed 26 Nov 2026, no owner, admin, pause or upgrade: PocketRouter `0xe0a2679ae760a843880489c8cf8da15c00559a88`, PocketFactory `0x8aa57c26fb2ce4389c7732ab7876265dbb9e5278`, PocketVault `0x02375366fc06356e0020c93fbe9d5d8fcbeb4f16`, PocketDrop `0xf0103854937897d6d117f947046d53fbc66a2639`, DropPool `0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9`. | [Contracts](#contracts-on-diana-v52), [`/api/health`](https://pocket-drop-api.vercel.app/api/health) |
| Who has used it? | **62** distinct accounts on the v5.2 production contracts (addresses, not people), **20** of them outside the project's own accounts. Per role: 28 pool claimers (16 outside the project's own accounts), 22 link recipients (4 outside the project's own accounts, each claimed a personal Confirmed link), 17 drop senders (1 outside the project's own accounts), 30 Pocket owners (1 outside the project's own accounts), 4 pool hosts. `/api/stats` counts each role from its own event: a pool claim (`PoolClaimed`) pays to a Pocket address, and that address only counts as a Pocket owner once the Pocket is deployed (`PocketDeployed`). | [Who has used it](#who-has-used-it), [`/radar`](https://pocket-drop.vercel.app/radar) |
| Audit and tests? | QCAI audit on every contract generation (Stage 5 on v5.2: 78 / MEDIUM; Stage 6 on the new `PocketRequest`: 72 / MEDIUM, 0 valid; every finding triaged), Foundry unit, fuzz and invariant tests, real ML-DSA-87 tests, tests against the live precompiles; `reverify.mjs` re-reads every recorded hash on Diana. | [Audit](#audit), [Verify it yourself](#verify-it-yourself) |

### Post-Quantum dApp requirements, one proof each

| Track requirement | Where it is | One proof on Diana |
|---|---|---|
| Sensitive actions get post-quantum protection | Every spend, bind, confirm and claim is an ML-DSA-87 (FIPS 204) intent the contracts check with `pqcVerify` 0x0A01 and `pqcKeyStatus` 0x0A02: [`PqcLib.sol`](contracts-v4/src/PqcLib.sol), [`PocketDrop.claim`](contracts-v4/src/PocketDrop.sol) | Outside claim of link 20 [`40A0FDFF…`](https://pocket-drop.vercel.app/check/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04); live count `summary.postQuantum` in [`/api/stats`](https://pocket-drop-api.vercel.app/api/stats) |
| Scoped EVM window | "Relay it yourself": the user's own window, scoped to the router only, about 9 minutes and 3 transactions ([`selfRelay.ts`](frontend/src/lib/selfRelay.ts)); the relayer's own window is closed | Window [`858D6C83…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/858D6C836B683DF28DCA3694481888C2B9FD432BC1A8B8FB62301437D889C395), own claim [`0xeb1c8529…`](https://pocket-drop.vercel.app/check/0xeb1c8529d6b8bd21a757a1a42b43ee692f17c14d2c7a84040ebac0d495e90190), window closed [`EF7A97BC…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EF7A97BCB4D48FFDDEC5A0A4DF3F41372318063DA505584FC6AE134107DA6168) |
| Two-stage QCAI audit | Stage 1 and Stage 2 on v4, then Stages 3 to 6 on every later generation, each finding triaged: [Audit](#audit), [docs/AUDIT.md](docs/AUDIT.md) | Stage 5 on the deployed v5.2: [public report](https://dashboard.qorechain.io/audits/QCAIA-1795664336974-576A1865) |
| Foundry tests | 295 Foundry tests, 30 with real ML-DSA-87 signatures, 37 against the live Diana precompiles; CI on every push: [tests](#tests) | [CI runs](https://github.com/mohamedwael201193/pocket-drop/actions/workflows/ci.yml) |

### By judging criterion

| Criterion (weight) | Where the evidence is |
|---|---|
| It works (25) | [Live app](https://pocket-drop.vercel.app), the [Real test](#real-test-real-phone-real-sms) on a real phone with a real SMS, [Who has used it](#who-has-used-it) (62 accounts on v5.2), [Verify it yourself](#verify-it-yourself) (910 checks, 0 failed) |
| Technical depth (25) | Five frozen contracts with no admin ([Contracts](#contracts-on-diana-v52)), relayed intents on the hybrid lane, relay it yourself, [Audit](#audit) (6 QCAI runs, every finding triaged), [tests](#tests) |
| Post-quantum use (20) | [How the chain checks the post-quantum signature](#how-the-chain-checks-the-post-quantum-signature): `pqcVerify` 0x0A01 and `pqcKeyStatus` 0x0A02 in every spend, bind, confirm and claim; [`/qday`](https://pocket-drop.vercel.app/qday) baits with published classical keys |
| Originality (15) | Send by link to someone with no wallet, and a 4-word key check before money moves: [How a Confirmed link works](#how-a-confirmed-link-works); ask by link, a payment request bound to a post-quantum key: [Ask by link](#ask-by-link-30-nov-2026) |
| Clarity (15) | Every number labelled LIVE, RECORDED or BUILDER-RUN; [`/judges`](https://pocket-drop.vercel.app/judges) maps each requirement to code, a transaction and a test; [docs/MANUAL.md](docs/MANUAL.md) |

The full manual (how it works, every proof row, running it locally, repository map) is in [docs/MANUAL.md](docs/MANUAL.md).

## Demo

https://github.com/user-attachments/assets/0da64b4d-2113-4935-9c96-f3850c1d9822

## Try it in 60 seconds

| | Open | What you should see |
|---|---|---|
| 1 | [`/qday`](https://pocket-drop.vercel.app/qday) | Five bait Pockets whose **classical private keys are published on the page**. Their balances are LIVE. Our own attacker bot tries to take the QOR every hour, and every attempt is refused. Copy a key and try it yourself. |
| 2 | [`/receive`](https://pocket-drop.vercel.app/receive) → **Open the sample pool** | Take one slot of the public sample pool (funded by the builder). Your browser creates a key and a Pocket, and the QOR lands in it. No wallet needed. |
| 3 | The transaction link shown after the claim, which opens [`/check`](https://pocket-drop.vercel.app/check) | The claim on Diana, mined through the router. `/check` re-runs each ML-DSA-87 signature check in your browser, using the public keys the chain holds. |
| 4 | [`/judges`](https://pocket-drop.vercel.app/judges) | Every track requirement, mapped to code, a live transaction and a test. |

> [!NOTE]
> Each number in this README carries a label. **LIVE** is read from the chain or the API when you open the link. **RECORDED** comes from a file in this repo, written by a named script on the date shown. **BUILDER-RUN** means the builder's own test accounts did it. **ILLUSTRATION** marks a picture that is not data.

## Architecture

The sender and the recipient only ever sign ML-DSA-87 intents in their browsers. The relayer turns each intent into a hybrid-signed QoreChain transaction and pays the gas; it cannot forge or redirect one, and anyone can relay it themselves. The contracts check every signature on chain through the two post-quantum precompiles.

```mermaid
flowchart LR
    subgraph SENDER["Sender's browser"]
        SK["ML-DSA-87 key<br/>+ sender Pocket"]
    end
    CH["Any channel<br/>SMS, WhatsApp, Telegram, QR"]
    subgraph RECIP["Recipient's browser, no wallet"]
        RK["ML-DSA-87 key<br/>made in the tab"]
    end
    subgraph RELAY["Relayer (pays gas only)"]
        API["backend/ API"]
        SIG["isolated signer<br/>ML-DSA-87 half"]
    end
    subgraph DIANA["QoreChain Diana testnet"]
        RT["PocketRouter"]
        FA["PocketFactory"]
        PK["Pocket<br/>(PocketVault clone)"]
        DR["PocketDrop · DropPool · PocketRequest"]
        PC["pqcVerify 0x0A01<br/>pqcKeyStatus 0x0A02"]
        XP["x/pqc key registry"]
    end
    SK -->|"signed intent: create link"| API
    SK -.->|"link, secret after #k="| CH
    CH -.-> RK
    RK -->|"register key, proof of possession"| XP
    RK -->|"signed intents: bind, claim, spend"| API
    SIG -.-> API
    API -->|"hybrid MsgCrossVMCall<br/>secp256k1 + ML-DSA-87"| RT
    RK -.->|"relay it yourself<br/>own scoped EVM window"| RT
    RT --> FA --> PK
    RT --> DR
    PK --> PC
    DR --> PC
    PC -.->|"reads the registered key"| XP
```

Code: contracts in [`contracts-v4/src`](contracts-v4/src), the app in [`frontend/src`](frontend/src), the relayer in [`backend/src/relayer.ts`](backend/src/relayer.ts), the isolated signer in [`signer/`](signer/README.md). The two sequence diagrams below show a Confirmed link and the signature check step by step.

## How a Confirmed link works

Confirmed is the app's default mode. Every arrow into `PocketDrop` is a transaction on Diana; the code is in [`contracts-v4/src/PocketDrop.sol`](contracts-v4/src/PocketDrop.sol) (`bind`, `confirmRecipient`, `claim`, `refund`).

```mermaid
sequenceDiagram
    autonumber
    actor S as Sender (Pocket)
    participant C as Any channel<br/>(SMS, WhatsApp, QR...)
    actor R as Recipient browser
    participant D as PocketDrop (v5.2)
    S->>D: create link: amount + setup fee + delivery fee in escrow
    S-->>C: personal link (the link key never reaches our servers)
    C-->>R: opens the link, no wallet needed
    R->>R: makes an ML-DSA-87 key and a Pocket
    R->>D: bind: link-key signature names the recipient key and Pocket
    D-->>R: first bind pays the setup fee (key registration)
    R-->>S: reads 4 words of its key fingerprint<br/>(by a call, in person or another app)
    S->>D: confirmRecipient(key hash), signed by the sender's ML-DSA-87 key
    R->>D: claim, signed by the recipient's ML-DSA-87 key
    D-->>R: escrow paid into the recipient's Pocket
    Note over S,D: Not claimed before expiry (7 days by default)? refund() returns the unpaid escrow to the sender.
```

An interceptor who reads the message can bind, but its 4 words will not match, so the sender cancels and sends again; `claim` only pays the key the sender confirmed. The app asks the sender to check the words by a call, in person or in a different app from the one that carried the link, because whoever intercepted the message could also answer from it.

## How the chain checks the post-quantum signature

No server and no off-chain verifier sit in this path. Every Pocket spend, bind, confirm and claim goes through [`PqcLib`](contracts-v4/src/PqcLib.sol), which calls the two QoreChain precompiles with a raw `staticcall` and fails closed on any error or malformed return.

```mermaid
flowchart LR
    I["Signed intent<br/>(ML-DSA-87, 4,627-byte signature)"] --> R["PocketRouter<br/>relays it"]
    R --> V["Pocket / PocketDrop / DropPool"]
    V -->|"pqcKeyStatus(account)"| K["0x0A02<br/>registered? ML-DSA-87?<br/>proof of possession?"]
    K -->|"key hash = pinned hash"| P{"pqcVerify(pk, sig, msg)"}
    P -->|"0x0A01: true"| OK["state change<br/>and payout"]
    P -->|"false or call failed"| NO["revert<br/>(nothing moves)"]
```

| Step | What is checked | QoreChain docs |
|---|---|---|
| Key status | `pqcKeyStatus(address)` at `0x…0A02` returns `registered`, `algorithmId`, `pubkey` and `possessionProven`; `PqcLib.requireKey` refuses an unregistered, non-ML-DSA-87, unproven or swapped key (`KeyMismatch` against the hash pinned at creation) | [EVM precompiles](https://docs.qorechain.io/developer-guide/evm-precompiles), [key binding](https://docs.qorechain.io/build-before-qday/key-binding) |
| Signature | `pqcVerify(bytes pk, bytes sig, bytes msg)` at `0x…0A01`: ML-DSA-87 (FIPS 204) verification over a domain-tagged digest that binds the chain id and the contract address, plus the Pocket nonce or the link id | [EVM precompiles](https://docs.qorechain.io/developer-guide/evm-precompiles), [post-quantum security](https://docs.qorechain.io/architecture/post-quantum-security) |
| Relayer transaction | The relayer signs each relay as a hybrid `MsgCrossVMCall` (secp256k1 + ML-DSA-87) and the chain checks both (`pqc_hybrid_verify`); its ECDSA-only EVM window is closed | [post-quantum security](https://docs.qorechain.io/architecture/post-quantum-security) |

Conformance: 43 `eth_call` cases on both precompiles, 0 anomalies against FIPS 204 ([docs/PRECOMPILE_CONFORMANCE.md](docs/PRECOMPILE_CONFORMANCE.md)).

### A key rotation on chain cannot move a Pocket (2 Dec 2026)

QoreChain lets an account replace its ML-DSA-87 key with `MsgRotatePQCKey`, signed by the old and the new key. Whoever holds the account's key can do that, including someone who stole it. A Pocket does not follow the rotation: it pinned keccak256 of the owner key when it was deployed, and every intent must pass both the chain's registry (`pqcKeyStatus`) and that pin. Recorded on the v5.2 production contracts with fresh builder-run test accounts:

| Step | What happened | Diana height | Result | Transaction |
|---|---|---|---|---|
| N2 | Owner account registers ML-DSA-87 key A (proof of possession) | 11,151,927 | code 0 | [`ED959010…`](https://explore.qore.network/tx/ED959010ABF011A54CAE9AE34F359BC6222EEDD12FC6BDB12FB5AEE333F0BBED) |
| E1 | Owner deploys its Pocket (2 guardians, threshold 2) and spends 0.01 QOR with key A | 11,151,942 | success; the Pocket pins keccak256(A) | [`0xdb25a75f…`](https://explore.qore.network/tx/0xdb25a75f8d7093756bf05ca4339a8e799035078b4f33e5744e190366e4bf9123) |
| N6 | Owner rotates its x/pqc key A → B with `MsgRotatePQCKey` (both keys sign; hybrid tx signed with A) | 11,151,943 | code 0; `pqcKeyStatus` now returns B; the account's EVM window is closed by the rotation | [`ADA97754…`](https://explore.qore.network/tx/ADA977548DE0FB0FB9BBDC2DC2431F3F25E7236B5292F9D86AF802E57016AD47) |
| E2 | Spend signed with the **new** key B | 11,151,984 | **reverted, `BadSignature`** (`pqcVerify` accepts the signature under B; the Pocket refuses because B is not the pinned key) | [`0xdccf3c81…`](https://explore.qore.network/tx/0xdccf3c811fae86cf0e540dfaa5c6ff66f20f40e44eeeac0a454ee95329112f55) |
| E3 | Spend signed with the **retired** key A | 11,152,005 | **reverted, `BadSignature`** (`pqcVerify` accepts it under A; the registry no longer holds A) | [`0x030fc7c1…`](https://explore.qore.network/tx/0x030fc7c1b27ca4937f61ab5253619da45b4f4d4cf349de2fbd61e3019e1b35ec) |
| E4 | Both guardians propose recovery to the same account with key B | 11,152,008 | success; finalizable from 4 Dec 2026 16:43 Cairo (48 h delay) | [`0x4dd1196e…`](https://explore.qore.network/tx/0x4dd1196e0fbad4035bebb32252b70c16b2716eedbe7223c5d6967d753f88ab53) |
| N7 | Owner closes its window, hybrid-signed with B | 11,152,009 | code 0; `pqc_hybrid_verify` = verified with the new key | [`60EB82BC…`](https://explore.qore.network/tx/60EB82BC9D1AD6052DBA36D0DECC7CE382CF2C2053DCF91785011639525118A7) |

The Pocket held 0.09 QOR before and after both refusals. Only the guardians can move the pin, and only after the 48 h recovery delay, so a rotation by a thief buys nothing and the owner's guardians have two days to refuse to finalize. Script: [`contracts-v4/script/rotation-pin-v52.mjs`](contracts-v4/script/rotation-pin-v52.mjs) (predicts every EVM step with `eth_call` before sending it). Record: [`docs/evidence/rotation-pin-v52.json`](docs/evidence/rotation-pin-v52.json). `node frontend/scripts/reverify.mjs` re-checks every transaction, replays both refused spends at the block before inclusion, and reads LIVE that the registry holds B while the Pocket still pins A.

## QoreChain features used

| QoreChain feature | What Pocket Drop does with it | Code | One proof on Diana |
|---|---|---|---|
| `pqcVerify` precompile `0x0A01` | Every Pocket spend, bind, confirm and claim is an ML-DSA-87 intent the contracts verify on chain; fails closed on any error | [`PqcLib.sol`](contracts-v4/src/PqcLib.sol) | Outside recipient's claim: [`40A0FDFF…`](https://pocket-drop.vercel.app/check/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04) |
| `pqcKeyStatus` precompile `0x0A02` | Refuses an unregistered, non-ML-DSA-87, unproven or swapped key against the hash pinned at creation | [`PqcLib.requireKey`](contracts-v4/src/PqcLib.sol) | Spend with a rotated-in key refused, `BadSignature`: [`0xdccf3c81…`](https://explore.qore.network/tx/0xdccf3c811fae86cf0e540dfaa5c6ff66f20f40e44eeeac0a454ee95329112f55) |
| x/pqc key registration with proof of possession | The recipient's browser registers its new ML-DSA-87 key; the link's setup fee pays for it | [`frontend/src/lib/recipient.ts`](frontend/src/lib/recipient.ts) | Key A registered: [`ED959010…` (REST)](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/ED959010ABF011A54CAE9AE34F359BC6222EEDD12FC6BDB12FB5AEE333F0BBED) |
| `MsgRotatePQCKey` | A rotation by whoever holds the account key cannot move a Pocket: the Pocket keeps its pinned key | [`contracts-v4/script/rotation-pin-v52.mjs`](contracts-v4/script/rotation-pin-v52.mjs) | Rotation A → B: [`ADA97754…` (REST)](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/ADA977548DE0FB0FB9BBDC2DC2431F3F25E7236B5292F9D86AF802E57016AD47) |
| Hybrid `MsgCrossVMCall` (secp256k1 + ML-DSA-87, `pqc_hybrid_verify`) | Every relay is hybrid-signed and both signatures are checked by the chain; the relayer's ECDSA-only window is closed | [`backend/src/relayer.ts`](backend/src/relayer.ts), [`signer/`](signer/README.md) | Second outside claim: [`038933B2…` (REST)](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/038933B24E2FD8B9214757CEC3B17ED08642AA6EE4354867D77BE5F8B8D3C596) |
| Scoped EVM window (`MsgOpenEVMWindow`) | "Relay it yourself": the user's own window, router only, about 9 minutes and 3 transactions | [`frontend/src/lib/selfRelay.ts`](frontend/src/lib/selfRelay.ts) | Window opened: [`858D6C83…` (REST)](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/858D6C836B683DF28DCA3694481888C2B9FD432BC1A8B8FB62301437D889C395) |
| QoreX wallet and `@qorechain/qoresign` | Claim into a QoreX wallet; `/check` re-verifies ML-DSA-87 signatures in the browser in the QoreX message format | [`frontend/src/lib/qorex.ts`](frontend/src/lib/qorex.ts), [`txcheck.ts`](frontend/src/lib/txcheck.ts) | QoreX-app claim (s22): [`EB899AE3…` (REST)](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EB899AE3C3D8352EBA00BF4F8E62BC7AC89F90B998E5AE7CDF5DC09ABFEB66BE) |
| QCAI audit | Six runs on every contract generation, every finding triaged | [`docs/AUDIT.md`](docs/AUDIT.md) | [Stage 5 public report](https://dashboard.qorechain.io/audits/QCAIA-1795664336974-576A1865) |
| QoreScan CBOM | Cryptographic bill of materials with a CI gate | [`docs/cbom`](docs/cbom/README.md) | [`docs/cbom/cbom.json`](docs/cbom/cbom.json) |

## Ask by link (30 Nov 2026)

The other direction: a Pocket owner asks for QOR with a link, `/ask/<id>`. The request is created by the asker's ML-DSA-87 intent and lives in a new contract, `PocketRequest`, that plugs into the existing v5.2 Pockets through their `createDrop` / `cancelDrop` calls. The v5.2 contracts and the relayer are unchanged.

What is new compared with an ordinary wallet payment request (an address and an amount in a QR code or a signed link):
- **No address in the link.** It carries only a number. The Pocket that gets paid was fixed on chain when the asker's post-quantum key signed the request.
- **The request follows the key, not the address.** At payment time the contract re-reads the asking Pocket: if it has moved to another key (a guardian recovery), its key is no longer registered and proven in `pqcKeyStatus` (0x0A02), or its guardians froze it, the payment is refused.
- **Paying is post-quantum too.** From a Pocket, "Pay request #id" is one ML-DSA-87 intent that signs the request id and the amount; double pays, wrong amounts and payments after a cancel or expiry are refused on chain.
- **Honest limit.** The pay page shows the 4 words of the asker's key. They identify the key, not the person: pay only if the asker reads them to you on a call or in person.

| | |
|---|---|
| Contract (production) | `PocketRequest` `0x81e0fad0e0799877a695b3c7df35fe164769a284` (lab: `0x1609202ac2be3828244ef4e096cb9d6d7fffb3dc`), no owner, admin or upgrade |
| Live run (BUILDER-RUN, through the live relayer) | [ask #1](https://pocket-drop.vercel.app/check/B85D653B37E9A53CCACC0617A6AD5EB1F8ABFB988F2DFE8A87F7A687F18C2D95), [Pay request #1](https://pocket-drop.vercel.app/check/D3710E87C6E6E2328DE3717F25DD249F299AC54F1EC78978F349CD9A8DFC5EF4), [cancel #2](https://pocket-drop.vercel.app/check/5D5914C5D1D9C6ECFA722A7756A840A60E800220D8D6B34F46E61D61BC9F910C), refused on chain: [double pay](https://pocket-drop.vercel.app/check/0x474f667b5a396f78bd2425ce33960105c51ebcd8ee39428ed2e55fc58308df4e), [after cancel](https://pocket-drop.vercel.app/check/0x6d9396f38a92d46be1c62a04c55e6d61e511d82c8e15d2575c20af3e1155834c), [after expiry](https://pocket-drop.vercel.app/check/0x7dc33d486ebf3eeb8d574f1ff1181be1563c0fd9a7f53138588f3dfbc2d55141) |
| Tests and audit | 53 unit (39 + 14 QCAI regressions), 4 with real ML-DSA-87 signatures, 6 on a fork of Diana through the live v5.2 factory and router; `reverify.mjs` section 16. QCAI Stage 6: 72 / MEDIUM, 0 valid ([triage](docs/audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md)) |
| Details | [docs/ASK.md](docs/ASK.md) (design, pay-time checks, threats), [`contracts-v4/src/PocketRequest.sol`](contracts-v4/src/PocketRequest.sol), evidence [`frontend/evidence/v4/e2e/ask-by-link-v52.json`](frontend/evidence/v4/e2e/ask-by-link-v52.json) |

## What a link costs

A first link of 0.1 QOR, as the app builds it. Neither side holds QOR for gas: the relayer pays every network fee, and the delivery fee in the link pays it back for the relays the recipient's side needs.

| Part | Confirmed (default) | Open | Paid to, and when | Source |
|---|---|---|---|---|
| Gift | 0.1 QOR | 0.1 QOR | the recipient's Pocket, at `claim` | the sender's choice |
| Receiver setup fee | 0.1 QOR | 0.1 QOR | the recipient account, at the first `bind`; it pays the ML-DSA-87 key registration | `DEFAULTS.drip` in [`frontend/src/lib/v4.ts`](frontend/src/lib/v4.ts) |
| Delivery fee | 0.38 QOR | 0.26 QOR | the relayer, at the first `bind`: bind, confirm and claim in Confirmed mode (bind and claim in Open), at the highest recorded cost × 1.15, rounded up to 0.01 QOR | [`frontend/src/lib/fees.ts`](frontend/src/lib/fees.ts), [`frontend/src/data/relayCosts.json`](frontend/src/data/relayCosts.json) |
| **Total from the sender's Pocket** | **0.58 QOR** | **0.46 QOR** | | |

That is why a public-pool slot is 1 QOR: it covers a first Confirmed link of your own, with room left over. A link nobody claims returns its unpaid escrow to the sender after expiry (7 days by default).

## Real test: real phone, real SMS

An Android phone, Chrome, the app on v5.2 production (Diana testnet), 30 Nov 2026 21:56-22:01 Cairo (19:56-20:01 UTC). The link went out as a real text message from the phone's own Messages app; it was opened from that message, its 4 words (FILM FATHER GAUGE POTTERY) were checked, the sender confirmed and the QOR was claimed. Every hash opens [`/check`](https://pocket-drop.vercel.app/check); `node frontend/scripts/reverify.mjs` re-checks all five (section "real phone + real SMS", from [`real-phone-sms-v52.json`](frontend/evidence/v4/e2e/real-phone-sms-v52.json)). No link key or phone number appears in any image.

<table>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/01-pool.webp" width="200" alt="Open the public pool (s7, 1 QOR a slot)"><br><sub><b>1.</b> Open the public pool (s7, 1 QOR a slot)</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/02-slot.webp" width="200" alt="Take a slot (claim transaction)"><br><sub><b>2.</b> Take a slot. Claim <a href="https://pocket-drop.vercel.app/check/21EB5E9477815B67151FE127A5897175DF7198698ED32F408BA2160C151F33A0"><code>21EB5E94…</code></a></sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/03-pass-it-on.webp" width="200" alt="Pass it on: 0.1 QOR as a Confirmed link"><br><sub><b>3.</b> Pass it on: 0.1 QOR as a Confirmed link</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/04-deliver-anywhere.webp" width="200" alt="Deliver anywhere: link s16 created"><br><sub><b>4.</b> Deliver anywhere. Link s16 created <a href="https://pocket-drop.vercel.app/check/01D8E331F0055DCFB0623585F437538C90B689AC1732217CB83E22CFD06B6A0A"><code>01D8E331…</code></a></sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/05-text-message.webp" width="200" alt="Text message: sent as a real SMS, with an optional check question"><br><sub><b>5.</b> Text message: sent as a real SMS, with an optional check question</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/06-four-words-confirm.webp" width="200" alt="Link opened from the SMS; the sender sees the 4 words"><br><sub><b>6.</b> Link opened from the SMS <a href="https://pocket-drop.vercel.app/check/7CB725ED0A3B6F4E4DFC45151218CF5458162EA50538854ED895426721774638"><code>7CB725ED…</code></a>; the sender sees the 4 words</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/07-confirmed.webp" width="200" alt="Words match: confirmed with ML-DSA-87"><br><sub><b>7.</b> Words match: confirmed with ML-DSA-87 <a href="https://pocket-drop.vercel.app/check/82EC696690CD3D07CA874E341E59C2FB85EDF1587E4BBDE0254CBEB65EFBC646"><code>82EC6966…</code></a></sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/08-claimed.webp" width="200" alt="Claimed: It is yours"><br><sub><b>8.</b> Claimed: "It is yours" <a href="https://pocket-drop.vercel.app/check/AD60AE84830BA6C118404C1FDEAA44C6134C94456A141233D22B598F0E8ABD2B"><code>AD60AE84…</code></a></sub></td>
</tr>
</table>

| # | Step | Diana height | Time (UTC / Cairo) | Transaction |
|---|---|---|---|---|
| 1 | Take a slot on public pool s7 | 11,046,544 | 19:56:09 / 21:56:09 | [`21EB5E94…`](https://pocket-drop.vercel.app/check/21EB5E9477815B67151FE127A5897175DF7198698ED32F408BA2160C151F33A0) |
| 2 | Pass it on: Pocket deployed and Confirmed link s16 (0.1 QOR) created | 11,046,628 | 19:58:13 / 21:58:13 | [`01D8E331…`](https://pocket-drop.vercel.app/check/01D8E331F0055DCFB0623585F437538C90B689AC1732217CB83E22CFD06B6A0A) |
| 3 | Link opened from the SMS: bind s16 | 11,046,679 | 19:59:28 / 21:59:28 | [`7CB725ED…`](https://pocket-drop.vercel.app/check/7CB725ED0A3B6F4E4DFC45151218CF5458162EA50538854ED895426721774638) |
| 4 | Sender checks the 4 words and confirms (ML-DSA-87 intent) | 11,046,763 | 20:01:32 / 22:01:32 | [`82EC6966…`](https://pocket-drop.vercel.app/check/82EC696690CD3D07CA874E341E59C2FB85EDF1587E4BBDE0254CBEB65EFBC646) |
| 5 | Claim s16 | 11,046,773 | 20:01:47 / 22:01:47 | [`AD60AE84…`](https://pocket-drop.vercel.app/check/AD60AE84830BA6C118404C1FDEAA44C6134C94456A141233D22B598F0E8ABD2B) |

From slot to claim: 5 min 38 s. The relayer paid every network fee; the phone never needed QOR for gas.

### Real test: outside Confirmed claims

**2** people outside the project's own accounts each claimed a personal Confirmed link on v5.2 production from their own phone, 1 Dec 2026 01:16-01:29 Cairo (30 Nov 23:16-23:29 UTC). Each one opened the link, read their 4 words back to the sender, the sender compared them with the key bound on chain and confirmed by ML-DSA-87 intent, and the 2 QOR was claimed into their Pocket address. Builder-run: the sender Pocket `0x495088C8…b5Eb` is the project's (owned by the project deployer key) and the relayer submitted the bind, confirm and claim; the recipients' accounts are not in [`own-accounts.json`](backend/config/own-accounts.json). Recorded in [`docs/evidence/outside-confirmed-v52.json`](docs/evidence/outside-confirmed-v52.json) (no link keys); `node frontend/scripts/reverify.mjs` re-checks every hash and reads both links LIVE as Claimed (section "outside Confirmed claims").

| Link | 4 words | Step | Diana height | Time (UTC / Cairo) | Transaction | Explorer / REST |
|---|---|---|---|---|---|---|
| s20 | SOFT KIT WINDOW SUCH | Link created by the project's Pocket, 2 QOR | 11,054,571 | 23:11:23 / 01:11:23 | [`2D057547…`](https://pocket-drop.vercel.app/check/2D05754737E0A6884C69EF79A7712A7E42B91B7B4F7B0D8C3841354725468FAB) | [explorer](https://explore.qore.network/tx/2D05754737E0A6884C69EF79A7712A7E42B91B7B4F7B0D8C3841354725468FAB) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/2D05754737E0A6884C69EF79A7712A7E42B91B7B4F7B0D8C3841354725468FAB) |
| s20 | | Opened on the recipient's phone: bind | 11,054,775 | 23:16:20 / 01:16:20 | [`A919AA6B…`](https://pocket-drop.vercel.app/check/A919AA6B9674F25ABD87E71560CD141714FE55F2FDC0BB7860E34C52CD0DAA68) | [explorer](https://explore.qore.network/tx/A919AA6B9674F25ABD87E71560CD141714FE55F2FDC0BB7860E34C52CD0DAA68) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/A919AA6B9674F25ABD87E71560CD141714FE55F2FDC0BB7860E34C52CD0DAA68) |
| s20 | | Recipient's ML-DSA-87 key registered | 11,054,778 | 23:16:25 / 01:16:25 | [`1CD08AC9…`](https://pocket-drop.vercel.app/check/1CD08AC9D930B297C0C8255C4342E391F47B65B060BCD8826A9A8B06A7F947BA) | [explorer](https://explore.qore.network/tx/1CD08AC9D930B297C0C8255C4342E391F47B65B060BCD8826A9A8B06A7F947BA) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/1CD08AC9D930B297C0C8255C4342E391F47B65B060BCD8826A9A8B06A7F947BA) |
| s20 | | Words match: sender confirms | 11,054,837 | 23:17:51 / 01:17:51 | [`152B4199…`](https://pocket-drop.vercel.app/check/152B41997B71AFEDA1968868241F9434BF9C1B92AB6E1FD945A108352B7C6735) | [explorer](https://explore.qore.network/tx/152B41997B71AFEDA1968868241F9434BF9C1B92AB6E1FD945A108352B7C6735) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/152B41997B71AFEDA1968868241F9434BF9C1B92AB6E1FD945A108352B7C6735) |
| s20 | | Claimed: 2 QOR to `0x5E116886…fF63` | 11,054,841 | 23:17:57 / 01:17:57 | [`40A0FDFF…`](https://pocket-drop.vercel.app/check/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04) | [explorer](https://explore.qore.network/tx/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04) |
| s21 | FURY SPEND WELCOME CIVIL | Link created by the project's Pocket, 2 QOR | 11,054,575 | 23:11:29 / 01:11:29 | [`59ECB817…`](https://pocket-drop.vercel.app/check/59ECB817C7E14A417D0135AC612F6C5519C6966BE270385890048BD5120914E1) | [explorer](https://explore.qore.network/tx/59ECB817C7E14A417D0135AC612F6C5519C6966BE270385890048BD5120914E1) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/59ECB817C7E14A417D0135AC612F6C5519C6966BE270385890048BD5120914E1) |
| s21 | | Opened on the recipient's phone: bind | 11,055,248 | 23:27:49 / 01:27:49 | [`4D59BE2B…`](https://pocket-drop.vercel.app/check/4D59BE2BD578AC0D5C50AA570FCA42A141C31B1D114142737528B50EC43746FD) | [explorer](https://explore.qore.network/tx/4D59BE2BD578AC0D5C50AA570FCA42A141C31B1D114142737528B50EC43746FD) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/4D59BE2BD578AC0D5C50AA570FCA42A141C31B1D114142737528B50EC43746FD) |
| s21 | | Recipient's ML-DSA-87 key registered | 11,055,251 | 23:27:53 / 01:27:53 | [`58D3FCFE…`](https://pocket-drop.vercel.app/check/58D3FCFEED9A1D560B069DB26A622CFD6E26599A6300A4DFEB19DA77BEDF340D) | [explorer](https://explore.qore.network/tx/58D3FCFEED9A1D560B069DB26A622CFD6E26599A6300A4DFEB19DA77BEDF340D) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/58D3FCFEED9A1D560B069DB26A622CFD6E26599A6300A4DFEB19DA77BEDF340D) |
| s21 | | Words match: sender confirms | 11,055,290 | 23:28:50 / 01:28:50 | [`8F80C9FF…`](https://pocket-drop.vercel.app/check/8F80C9FF151FCC0690D25C626BBCF03591DB7FD3CBB397B55FDE8C563384B2E3) | [explorer](https://explore.qore.network/tx/8F80C9FF151FCC0690D25C626BBCF03591DB7FD3CBB397B55FDE8C563384B2E3) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/8F80C9FF151FCC0690D25C626BBCF03591DB7FD3CBB397B55FDE8C563384B2E3) |
| s21 | | Claimed: 2 QOR to `0xC1cdAE3A…7ed4` | 11,055,293 | 23:28:54 / 01:28:54 | [`038933B2…`](https://pocket-drop.vercel.app/check/038933B24E2FD8B9214757CEC3B17ED08642AA6EE4354867D77BE5F8B8D3C596) | [explorer](https://explore.qore.network/tx/038933B24E2FD8B9214757CEC3B17ED08642AA6EE4354867D77BE5F8B8D3C596) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/038933B24E2FD8B9214757CEC3B17ED08642AA6EE4354867D77BE5F8B8D3C596) |

From bind to claim: 1 min 37 s (s20) and 1 min 5 s (s21). The recipients never needed QOR for gas: the sender prepaid the delivery fee (0.38 QOR) and the 0.1 QOR key setup in each link.

**First outside-to-outside Confirmed transfer (s24).** 17 minutes after claiming s21, its recipient deployed their own Pocket and sent 0.5 QOR from it as Confirmed link s24 to a second person outside the project. That person opened it on their own phone and read back MORE LIBERTY CURRENT ZERO; the sender compared the words and confirmed with their own ML-DSA-87 key, not the project's, and the 0.5 QOR was claimed into `0xA45d0A2C…3f52`. The project only relayed: the sender's Pocket paid the 0.38 QOR delivery fee in the link.

| Link | Step | Diana height | Time (UTC / Cairo) | Transaction | Explorer / REST |
|---|---|---|---|---|---|
| s24 | Outside sender's Pocket `0xC1cdAE3A…7ed4` deployed and link created, 0.5 QOR (their intent) | 11,055,995 | 23:45:58 / 01:45:58 | [`9ABB4F59…`](https://pocket-drop.vercel.app/check/9ABB4F592A24C9FC6B444BFB9F79A6E5C843C5AA52AAB438D7B4F4AC8857C5A7) | [explorer](https://explore.qore.network/tx/9ABB4F592A24C9FC6B444BFB9F79A6E5C843C5AA52AAB438D7B4F4AC8857C5A7) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/9ABB4F592A24C9FC6B444BFB9F79A6E5C843C5AA52AAB438D7B4F4AC8857C5A7) |
| s24 | Opened on the second person's phone: bind | 11,056,067 | 23:47:43 / 01:47:43 | [`CACFF78A…`](https://pocket-drop.vercel.app/check/CACFF78AEF95A4FF4E10B6D4760D6D2BC91AA4757C15FE71861E8826B3505B15) | [explorer](https://explore.qore.network/tx/CACFF78AEF95A4FF4E10B6D4760D6D2BC91AA4757C15FE71861E8826B3505B15) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/CACFF78AEF95A4FF4E10B6D4760D6D2BC91AA4757C15FE71861E8826B3505B15) |
| s24 | Recipient's ML-DSA-87 key registered | 11,056,071 | 23:47:48 / 01:47:48 | [`12984EA9…`](https://pocket-drop.vercel.app/check/12984EA9C5AF291149A1263E4DBA0E784393426A1C9AF7F9DC32C97A3C06AD3D) | [explorer](https://explore.qore.network/tx/12984EA9C5AF291149A1263E4DBA0E784393426A1C9AF7F9DC32C97A3C06AD3D) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/12984EA9C5AF291149A1263E4DBA0E784393426A1C9AF7F9DC32C97A3C06AD3D) |
| s24 | Words match: the outside sender confirms with their own key | 11,056,093 | 23:48:20 / 01:48:20 | [`3AADD0AC…`](https://pocket-drop.vercel.app/check/3AADD0AC89B7771E5AD4CA788F11024F349E04DDAE270BC8A7C8BDAB2952B189) | [explorer](https://explore.qore.network/tx/3AADD0AC89B7771E5AD4CA788F11024F349E04DDAE270BC8A7C8BDAB2952B189) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/3AADD0AC89B7771E5AD4CA788F11024F349E04DDAE270BC8A7C8BDAB2952B189) |
| s24 | Claimed: 0.5 QOR | 11,056,095 | 23:48:23 / 01:48:23 | [`CB688F58…`](https://pocket-drop.vercel.app/check/CB688F58D9FDFB740A944B5318EC0108AC6CBC29D74BD13D9D9B9D8DFCEBE121) | [explorer](https://explore.qore.network/tx/CB688F58D9FDFB740A944B5318EC0108AC6CBC29D74BD13D9D9B9D8DFCEBE121) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/CB688F58D9FDFB740A944B5318EC0108AC6CBC29D74BD13D9D9B9D8DFCEBE121) |

**QoreX-app claim (s22).** 2 Dec 2026 14:50 Cairo (12:50 UTC). An outside user opened a project-sent Confirmed link in the official QoreX app's in-app dApp browser on a phone (their report; the chain cannot prove the device) and claimed 2 QOR into a given QoreX wallet, `qor1clkgw7h3z8kyca57k9cy39hkc9jntvkugfxytp` (`0xc7eC877A…B2dc`). They saw a warning that the connected QoreX account was not that address and continued; payout still went to the given wallet because the link carried `?to=`. The bind and claim were signed by an in-page key, not by the wallet's own key. Builder-run sender Pocket and relayer.

| Link | Step | Diana height | Time (UTC / Cairo) | Transaction | Explorer / REST |
|---|---|---|---|---|---|
| s22 | Link created by the project's Pocket, 2 QOR | 11,054,580 | 30 Nov 23:11:36 / 1 Dec 01:11:36 | [`21E9DAD3…`](https://pocket-drop.vercel.app/check/21E9DAD32CBA5CB041A09856F57C1747CB54C5FB0711F4AF8A0C0C5FD71B2B6D) | [explorer](https://explore.qore.network/tx/21E9DAD32CBA5CB041A09856F57C1747CB54C5FB0711F4AF8A0C0C5FD71B2B6D) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/21E9DAD32CBA5CB041A09856F57C1747CB54C5FB0711F4AF8A0C0C5FD71B2B6D) |
| s22 | Opened in the QoreX in-app browser (per the user): bind, payTo the given wallet | 11,147,371 | 12:50:05 / 14:50:05 | [`29055729…`](https://pocket-drop.vercel.app/check/29055729B00BBF2349A9DB50FCC72A93EA7434DC90A322AB1E528CDE080D7951) | [explorer](https://explore.qore.network/tx/29055729B00BBF2349A9DB50FCC72A93EA7434DC90A322AB1E528CDE080D7951) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/29055729B00BBF2349A9DB50FCC72A93EA7434DC90A322AB1E528CDE080D7951) |
| s22 | In-page ML-DSA-87 key registered | 11,147,375 | 12:50:11 / 14:50:11 | [`2E226226…`](https://pocket-drop.vercel.app/check/2E226226C4DDFBEE4C0CD7DC13CD9F5D4FDF0D2AE9AF17DCD8DEE91107137EDF) | [explorer](https://explore.qore.network/tx/2E226226C4DDFBEE4C0CD7DC13CD9F5D4FDF0D2AE9AF17DCD8DEE91107137EDF) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/2E226226C4DDFBEE4C0CD7DC13CD9F5D4FDF0D2AE9AF17DCD8DEE91107137EDF) |
| s22 | Words match (SAVE OCEAN PARENT CRAWL): sender confirms | 11,147,402 | 12:50:50 / 14:50:50 | [`4A0A8B26…`](https://pocket-drop.vercel.app/check/4A0A8B2653448610C7A64052D7C6F3064C675F3CB90D67286B363B2394F1B479) | [explorer](https://explore.qore.network/tx/4A0A8B2653448610C7A64052D7C6F3064C675F3CB90D67286B363B2394F1B479) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/4A0A8B2653448610C7A64052D7C6F3064C675F3CB90D67286B363B2394F1B479) |
| s22 | Claimed: 2 QOR to the QoreX wallet `0xc7eC877A…B2dc` | 11,147,405 | 12:50:54 / 14:50:54 | [`EB899AE3…`](https://pocket-drop.vercel.app/check/EB899AE3C3D8352EBA00BF4F8E62BC7AC89F90B998E5AE7CDF5DC09ABFEB66BE) | [explorer](https://explore.qore.network/tx/EB899AE3C3D8352EBA00BF4F8E62BC7AC89F90B998E5AE7CDF5DC09ABFEB66BE) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EB899AE3C3D8352EBA00BF4F8E62BC7AC89F90B998E5AE7CDF5DC09ABFEB66BE) |

From bind to claim: 49 s. The 2 QOR is a native balance on that wallet (the address is not a deployed Pocket).

### Real test: end to end on the official URL

**BUILDER-RUN**, 1 Dec 2026 21:39-21:45 Cairo (19:39-19:45 UTC), on https://pocket-drop.vercel.app with two fresh browser keys and the live relayer: a pool slot on s7, a Confirmed link (s28) created, bound, confirmed and claimed, and an ask (#6) created and paid. All 8 transactions have code 0 on both Diana nodes (`api-testnet.qore.host` and `api-testnet-2.qore.host`, same height and time). Recorded in [`docs/evidence/e2e-official-url-2026-12-01.json`](docs/evidence/e2e-official-url-2026-12-01.json). From bind to confirm: 32 s. These are builder accounts, listed in [`own-accounts.json`](backend/config/own-accounts.json); they are not counted as outside.

| Flow | Step | Diana height | Time (UTC / Cairo) | Transaction (opens `/check`) |
|---|---|---|---|---|
| s7 | Pool s7: slot claimed by a fresh browser key (2 ML-DSA-87 signatures checked) | 11,105,021 | 19:39:31 / 21:39:31 | [`3494447A…`](https://pocket-drop.vercel.app/check/3494447ACE06393FE8A93E3B171A10758410BB7E5D0C592662F1941F9B0413A8) |
| s28 | Confirmed link created by the first browser's Pocket | 11,105,200 | 19:43:53 / 21:43:53 | [`55243C4A…`](https://pocket-drop.vercel.app/check/55243C4AC1151D55A56E35871CB14EEBD1672BACF59438278A41CD6602083673) |
| s28 | Second browser opens the link: bind | 11,105,206 | 19:44:02 / 21:44:02 | [`FE376739…`](https://pocket-drop.vercel.app/check/FE376739069E0FA9F657A40242A20E144CB67EE32621F9825492FD4DED137185) |
| s28 | Second browser's ML-DSA-87 key registered (not a router call) | 11,105,208 | 19:44:05 / 21:44:05 | [`B170FF0F…`](https://pocket-drop.vercel.app/check/B170FF0F16D05E3425ADB933598467236D4D2C6C8FCBC06EC67121E1D443F057) |
| s28 | 4 words match: the sender confirms | 11,105,229 | 19:44:36 / 21:44:36 | [`F35B8135…`](https://pocket-drop.vercel.app/check/F35B8135FD2894ACEC9FBC799DC53D6302714AB0D4E04267B7E6FA59AC97BF0D) |
| s28 | Claimed into the second browser's Pocket | 11,105,232 | 19:44:40 / 21:44:40 | [`31FC3796…`](https://pocket-drop.vercel.app/check/31FC37964C5B133E958BFD65EB79229E77FD62C27637AFE74FDB98030974BEBF) |
| ask #6 | Second browser's Pocket asks for QOR | 11,105,243 | 19:44:57 / 21:44:57 | [`5564D743…`](https://pocket-drop.vercel.app/check/5564D7439E6E081A2ABCC5028CC6D54E0065F63546D7FD0B001FFB6ADAD77408) |
| ask #6 | First browser's Pocket pays the ask | 11,105,248 | 19:45:04 / 21:45:04 | [`A7801E82…`](https://pocket-drop.vercel.app/check/A7801E82155D368D7915ED00C96AEBA252422195E7B220EFFBE07952533F34F1) |

`/check` re-ran the ML-DSA-87 signatures of the 7 router calls in the browser with keys read from the chain; for the key registration it says, correctly, that it is not a router call.

### Deliver anywhere

One personal link, any channel the sender already uses: Text message (`sms:&body=` on iPhone, `sms:?body=` on Android, no number asked), WhatsApp, Telegram, email, a QR drawn in the browser, the phone's share sheet, or copy. Pocket Drop's servers never receive the link; the channel you pick carries it, which is why Confirmed mode matters: whoever reads the message can bind, but only the key the sender confirms can claim. Headless captures of https://pocket-drop-q.vercel.app on iPhone 13 and Pixel 7 viewports, link key masked.

<table>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/deliver-hub-iphone.webp" width="200" alt="Deliver anywhere on iPhone"><br><sub>Every channel on one card (iPhone)</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/deliver-question-android.webp" width="200" alt="Optional check question"><br><sub>Optional check question, only inside the message (Android)</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/deliver-qr-android.webp" width="200" alt="QR code, blurred here"><br><sub>QR drawn in the browser (blurred here)</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/readme/screens/real-test/still-safe-iphone.webp" width="200" alt="Intercepted? Still safe"><br><sub>Intercepted? Still safe: bind, confirm, claim</sub></td>
</tr>
</table>

## Who has used it

**62** distinct accounts have used the v5.2 production contracts, **20** of them outside the project's own accounts. One total per role, each address counted once per role (totals LIVE from [`/api/stats`](https://pocket-drop-api.vercel.app/api/stats) `v4.prod.distinctAccounts`, read 2 Dec 2026 12:52 UTC / 14:52 Cairo; outside figures from `npx vite-node scripts/list-external.ts` in `backend/`, Diana head 11,147,484):

| Role on v5.2 production | Accounts |
|---|---|
| Pool claimers | 28 (16 outside the project's own accounts) |
| Link recipients (personal links) | 22 (4 outside the project's own accounts) |
| Drop senders | 17 (1 outside the project's own accounts) |
| Pocket owners (deployed Pockets) | 30 (1 outside the project's own accounts) |
| Pool hosts | 4 |

Drop senders was 21 until 2 Dec 2026: the stats reader also counted Ask-by-link requests and payments (the Pocket's `createDrop` aimed at `PocketRequest`, not at `PocketDrop`) as links. Fixed in [`7408272`](https://github.com/mohamedwael201193/pocket-drop/commit/7408272); v5.2 has 28 links, and every other row is unchanged.

The builder's own accounts are listed in [`own-accounts.json`](backend/config/own-accounts.json) and are never counted as outside. The 15 outside claims from the public call are listed below (**RECORDED**). Anyone can re-check a hash on [`/check`](https://pocket-drop.vercel.app/check). The same list is in [`frontend/evidence/outside-testers.json`](frontend/evidence/outside-testers.json) and on [`/proof/testers`](https://pocket-drop.vercel.app/proof/testers). The 16th outside pool claimer took a slot of the current pool s7 on 1 Dec 2026 at 08:34 UTC (10:34 Cairo): account `0x678fe7Cf…670e`, claim [`C7B060AC…D0FA1F`](https://pocket-drop.vercel.app/check/C7B060AC6FA33F5A3C67340A34DF683AD6CACE1E979E9117D604AF419ED0FA1F) (LIVE, found by `list-external.ts`). Live counts, including later claims, are on [`/radar`](https://pocket-drop.vercel.app/radar).

The 4 outside link recipients each claimed a personal Confirmed link after reading their 4 words back to the sender. One of them is also the outside drop sender and Pocket owner, who passed 0.5 QOR on to a third person. A later project-sent link (s22) was opened in the QoreX in-app browser on a phone (per the user; the chain cannot prove the device) and paid 2 QOR to a given QoreX wallet: [Real test: outside Confirmed claims](#real-test-outside-confirmed-claims).

The listed claims are on v5.2 production `DropPool` [`0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9`](https://pocket-drop.vercel.app/check/0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9), pool **s5**: 20 slots of 0.5 QOR, hosted by one of the builder's own Pockets. `getPool(5).taken` on Diana was 15, matching these 15 claims. s5 was closed on 30 Nov 2026 at 16 taken (close tx [`0x2b75f2e3…0399de`](https://pocket-drop.vercel.app/check/0x2b75f2e38550a4516d3cbfb45331a326920b6d080ac92ab5f241377fbd0399de)) because a 0.5 QOR slot was less than a first drop costs (0.58 QOR). The current public pool is **s7**: 20 slots of 1 QOR, same builder-run host (create tx [`0x702a3233…3b7d2d`](https://pocket-drop.vercel.app/check/0x702a3233fa8cdc1639062639f96c6a3803ae0b9618f6aaac9ad0adc49e3b7d2d)), so a claimer can send a first Confirmed link of their own.

Every hash opens [`/check`](https://pocket-drop.vercel.app/check), which reads Diana directly (public explorers open on mainnet and take no testnet parameter).

| # | Claimer | Claim transaction (opens `/check`) |
|---|---|---|
| 1 | `0xEeE1b16A368a8ef289e6a0D6F73b5090113E843d` | [`56C6F79664D49A6D905AB23C2F14EE6B6492FA8445074A801AFA965A4E8AF39F`](https://pocket-drop.vercel.app/check/56C6F79664D49A6D905AB23C2F14EE6B6492FA8445074A801AFA965A4E8AF39F) |
| 2 | `0x55b102e98884De9FEFA44670C83B61E47aA8E72F` | [`0B6F2D7FC1783BA4695E05551D15DC5972D014A78F0C7FBEEBE984C3AB2FCA33`](https://pocket-drop.vercel.app/check/0B6F2D7FC1783BA4695E05551D15DC5972D014A78F0C7FBEEBE984C3AB2FCA33) |
| 3 | `0xeb58f5F5Cc477A06F1B27b2E5328089a0A03Dbb8` | [`8B7258BF8C790A930C9784127CD13946A7E72A065378EB424E55E2C2E72B5446`](https://pocket-drop.vercel.app/check/8B7258BF8C790A930C9784127CD13946A7E72A065378EB424E55E2C2E72B5446) |
| 4 | `0x12F1200595c735d80B0515Aa1A1F9Ea5f4e4D6A7` | [`715692E38DB874FE3F9CBD2C117EB5D96037E25443650CB547EEB0C98541D319`](https://pocket-drop.vercel.app/check/715692E38DB874FE3F9CBD2C117EB5D96037E25443650CB547EEB0C98541D319) |
| 5 | `0x2C71b702349554339e4E3Da29066F26A734280a0` | [`19D71CF00AA9C5D3C93B073C4048A635006778E49C8A553C81A7EDFFB9D87FDA`](https://pocket-drop.vercel.app/check/19D71CF00AA9C5D3C93B073C4048A635006778E49C8A553C81A7EDFFB9D87FDA) |
| 6 | `0x9F0c722BaDC1368749D64684c45a3C8c9E949873` | [`CEE9AC24063FE83A88E76EF29E76ADC73654A2BDFF190EDCA989E0A1530B559A`](https://pocket-drop.vercel.app/check/CEE9AC24063FE83A88E76EF29E76ADC73654A2BDFF190EDCA989E0A1530B559A) |
| 7 | `0x76f32cDDc3Ac446133246f4fcB9BaC96782583F3` | [`90C431FC2EBB08783BB2495D0B56773D0D32BBBE5C8FF76C56507B8FC78750CD`](https://pocket-drop.vercel.app/check/90C431FC2EBB08783BB2495D0B56773D0D32BBBE5C8FF76C56507B8FC78750CD) |
| 8 | `0x2f21056e1A3374A55910261b6E6B6233E5994447` | [`08CF61051F085B4AE53C9848FCF2EA3EBDEBF854826E4C94A116EA74C17A6198`](https://pocket-drop.vercel.app/check/08CF61051F085B4AE53C9848FCF2EA3EBDEBF854826E4C94A116EA74C17A6198) |
| 9 | `0x8675298e8fb385eC4E37CB1c810f99A964aafcf8` | [`2FA047622A2C932264B18ECA3AF5D3D121F697F5634692DD85BDB73DA40DD0C1`](https://pocket-drop.vercel.app/check/2FA047622A2C932264B18ECA3AF5D3D121F697F5634692DD85BDB73DA40DD0C1) |
| 10 | `0x4Ad753b17E90eC66A8279Be439d55caB1e632e39` | [`D80AB736209B4910C9C9D4972FE7D91139DAB0B788B0E4A86E2CFB8DB9F288D7`](https://pocket-drop.vercel.app/check/D80AB736209B4910C9C9D4972FE7D91139DAB0B788B0E4A86E2CFB8DB9F288D7) |
| 11 | `0xEb2358EE43Ec1C2E388D4F456e39761dC2b4299D` | [`3866E6C3971979C1B2D4E0EAC9DCEC1BD14EB9CC730096B166B1D6CC75043EEC`](https://pocket-drop.vercel.app/check/3866E6C3971979C1B2D4E0EAC9DCEC1BD14EB9CC730096B166B1D6CC75043EEC) |
| 12 | `0x3840e630897A37f5C391f89D884abe424f69245c` | [`9508F4162604A8A219DFB98AB2B0E158ECF3A6357296D48E1B1E61E9628E950C`](https://pocket-drop.vercel.app/check/9508F4162604A8A219DFB98AB2B0E158ECF3A6357296D48E1B1E61E9628E950C) |
| 13 | `0x1F2e92BEFc2e3Ae3d3bF05a4eA48002813174270` | [`32FEB15A087C3DB417A6BB074BFB8111155E0467595B54B071953D789EBF00F6`](https://pocket-drop.vercel.app/check/32FEB15A087C3DB417A6BB074BFB8111155E0467595B54B071953D789EBF00F6) |
| 14 | `0x1F220cac5e73798D9aa831fdf2dae5d1824c3815` | [`36E772E69C146116CBAD2707AC0CFE719DD73784319059CCF98E3D8DE82760D8`](https://pocket-drop.vercel.app/check/36E772E69C146116CBAD2707AC0CFE719DD73784319059CCF98E3D8DE82760D8) |
| 15 | `0xd702977249d1e7ff7b442aD7f77Bfa9c0b689a0e` | [`87609288270267148F5ED0495162CFB50BDBC99E9779B4D7981E8D681D3B4E9A`](https://pocket-drop.vercel.app/check/87609288270267148F5ED0495162CFB50BDBC99E9779B4D7981E8D681D3B4E9A) |

### Public calls on X

Account: [@PocketDropq](https://x.com/PocketDropq).

We made a public call asking people to try receiving from the public pool. Valid entries (a claim, a spend from the new Pocket, and a screenshot of the claim transaction sent to the account) are entered into a draw for one random winner of 3,500 QOR on mainnet, announced 1 Dec: [the post](https://x.com/PocketDropq/status/2126385715638321258).

<p align="center">
  <a href="https://x.com/PocketDropq/status/2126385715638321258"><img src="docs/readme/x-tester-call.png" alt="X post: try Pocket Drop and one random winner of 3,500 QOR on mainnet, announced 1 Dec." width="100%"></a>
</p>

A break challenge offered 10,000 QOR on mainnet to anyone who moves QOR out of a bait Pocket without its ML-DSA-87 key, or forges a spend, bind or claim. It ends 1 Dec: [the post](https://x.com/PocketDropq/status/2126719022221713413).

<p align="center">
  <a href="https://x.com/PocketDropq/status/2126719022221713413"><img src="docs/readme/x-challenge.png" alt="X post: break challenge, 10,000 QOR on mainnet, ends 1 Dec." width="100%"></a>
</p>

The result is **LIVE** on [`/qday`](https://pocket-drop.vercel.app/qday) and is also shown on [`/proof/testers`](https://pocket-drop.vercel.app/proof/testers). Independently re-read on Diana for this update (30 Nov 2026): all five bait Pockets are deployed (B5, funded while counterfactual, was deployed through the same router in [`0x79e998ec…`](https://pocket-drop.vercel.app/check/0x79e998ecc8df58af84f5c2d2ad3ecac62cbe2c64d53163b9b3e5e4680b9875a0)), each still holds 0.2 QOR, every registered ML-DSA-87 key is unchanged, no bait EVM window is open, and the alarm is not raised. Successful thefts: **0**. The live `/api/qday` log at that check listed 9 refused attempts (8 from our hourly bot, 1 from a visitor) and 0 successful spends of bait funds. The setup bind that prepared bait B4 is not an attack.

## Screens

All screenshots are of the live app, taken on 26 Nov 2026 (the three marked 1 Dec 2026 on that day) from a fresh browser with no key (how: [docs/readme/ASSETS.md](docs/readme/ASSETS.md)).

<table>
  <tr>
    <td width="50%"><img src="docs/readme/screens/landing.webp" alt="Landing page: Send QOR by link. No wallet on the other end"><br><sub><b>Landing.</b> The hexagon is drawn from the bytes of a real 4,627-byte ML-DSA-87 signature (RECORDED).</sub></td>
    <td width="50%"><img src="docs/readme/screens/send.png" alt="Send page: create a key, pick an amount and a mode"><br><sub><b>Send.</b> Your key is made in this tab. "Someone I know" (Confirmed) is the default.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/readme/screens/pool.png" alt="Claim screen of the public sample pool"><br><sub><b>Receive: the claim screen.</b> The public sample pool (funded by the builder), before a slot is taken. Slots left are LIVE.</sub></td>
    <td><img src="docs/readme/screens/qday-baits.png" alt="Q-Day drill: five bait Pockets with their classical keys published"><br><sub><b>Q-Day drill.</b> Five Pockets, classical keys published, still holding.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/readme/screens/check.png" alt="Check a transaction: a refused Q-Day attack re-verified in the browser"><br><sub><b>Check a transaction.</b> A refused Q-Day attack, decoded and re-verified in the browser.</sub></td>
    <td><img src="docs/readme/screens/judges-req.png" alt="Judges page: a track requirement with code, live transactions and tests"><br><sub><b>Judges.</b> Each requirement: code, live transactions (refused attacks marked) and tests.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/readme/screens/confirmed.webp" alt="Landing, Confirmed mode: the friend's 4 words beside the interceptor's, and the drill's five transactions"><br><sub><b>Landing: Confirmed mode</b> (1 Dec 2026). The friend's 4 words beside the words of the key that really bound the link, from the v5.2 intercepted-text drill; the interceptor's claim is refused on chain. Each hash opens the checker (RECORDED).</sub></td>
    <td><img src="docs/readme/screens/pool-meter-m.webp" alt="Pool card on a phone with one tick per slot" width="60%"><br><sub><b>Pool card</b> (1 Dec 2026). One tick per slot, taken grey and free emerald, read from the chain (LIVE).</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="25%"><img src="docs/readme/screens/send-m.png" alt="Send on a phone"><br><sub>Send (390×844)</sub></td>
    <td width="25%"><img src="docs/readme/screens/receive-m.png" alt="Receive on a phone"><br><sub>Receive</sub></td>
    <td width="25%"><img src="docs/readme/screens/pool-m.png" alt="Claim screen on a phone"><br><sub>Claim screen</sub></td>
    <td width="25%"><img src="docs/readme/screens/landing-m.png" alt="Landing on a phone"><br><sub>Landing</sub></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/readme/screens/confirmed-m.webp" alt="The 4-word check on a phone"><br><sub>4-word check (1 Dec)</sub></td>
  </tr>
</table>

<details>
<summary><b>A full send and claim on v5.2, in the app</b> (RECORDED, BUILDER-RUN, 26 Nov 2026, Playwright on a 390-pixel phone viewport)</summary>
<br>

The Playwright run behind [`chromium-390-a-confirmed.json`](frontend/evidence/v4/e2e/chromium-390-a-confirmed.json) sent link `s7` (0.1 QOR, Confirmed mode) between two of the builder's own test accounts and took these screenshots. Every step is a transaction on Diana; see row 9 of the [proof table](docs/MANUAL.md#proof-every-claim-with-its-transaction).

<table>
  <tr>
    <td width="25%"><img src="frontend/evidence/v4/e2e/chromium-390-a-confirmed-1-sender-link.png" alt="Sender: the link is ready"><br><sub>1. Sender: the link is ready to share</sub></td>
    <td width="25%"><img src="frontend/evidence/v4/e2e/chromium-390-a-confirmed-2-recipient-waiting.png" alt="Recipient: waiting for the sender to confirm, with 4 words"><br><sub>2. Recipient: 4 words to read to the sender</sub></td>
    <td width="25%"><img src="frontend/evidence/v4/e2e/chromium-390-a-confirmed-3-sender-inbox-confirm.png" alt="Sender: the words match, confirm"><br><sub>3. Sender: the words match, one tap</sub></td>
    <td width="25%"><img src="frontend/evidence/v4/e2e/chromium-390-a-confirmed-4-recipient-yours.png" alt="Recipient: it is yours, every step with its transaction"><br><sub>4. Recipient: paid, each step with its tx</sub></td>
  </tr>
</table>

More screens: [Pocket](docs/readme/screens/pocket.png) · [Proof](docs/readme/screens/proof.png) · [Judges](docs/readme/screens/judges.png) · [Measured delta on /judges](docs/readme/screens/judges-delta.png) · [Refused attempts](docs/readme/screens/qday-refused.png) · [Radar](docs/readme/screens/radar.png) · [Overview](docs/readme/screens/app.png) · [Receive](docs/readme/screens/receive.png) · guardian freeze run: [1](frontend/evidence/v4/e2e/chromium-390-d-freeze-lab-1-owner-guardians.png), [2](frontend/evidence/v4/e2e/chromium-390-d-freeze-lab-2-guardian-submit.png), [3](frontend/evidence/v4/e2e/chromium-390-d-freeze-lab-3-owner-frozen.png).

</details>

## The story

**The problem.** Almost every account on every chain today is a secp256k1 key. On Q-Day, a quantum computer can compute that private key from public data, and whoever holds the key can sign as the owner. That does not need a quantum computer to happen once: a leaked seed phrase or a phished key has the same effect today. Money that sits behind one classical key is only as safe as that key.

**The second problem.** Sending money to someone new means they first need a wallet, a seed phrase, and some gas. Most people stop there.

**What a Pocket is.** A Pocket is a smart account (`PocketVault`) whose owner is an ML-DSA-87 key, registered on chain with proof of possession; the key's hash is pinned when the Pocket is created. Every owner action is an intent signed with that key, and the contract checks it with `pqcVerify`. The classical key only pays gas. A Pocket also has a daily spending limit with a timelock above it, guardians who can freeze it, and recovery to a new key.

**What Pocket Drop does.** A sender funds a one-time link. The person who opens it gets a key and a Pocket in their browser, binds the link to that key on chain, and claims into their Pocket. The link's drip pays for their key registration, and the relayer pays EVM gas, so they need no QOR to start. In Confirmed mode, the default, the sender checks 4 words of the recipient's key before any money moves.

**How we show it holds.** We published the classical keys of five bait Pockets on [`/qday`](https://pocket-drop.vercel.app/qday) and attack them every hour. The money is still there. We sent a Confirmed link from a real phone as a real text message and claimed it on v5.2 ([Real test](#real-test-real-phone-real-sms)), let an interceptor bind a texted link and watched the chain refuse its claims ([For judges](#for-judges-in-60-seconds)), and anyone can re-read every recorded transaction from Diana with one command ([Verify it yourself](#verify-it-yourself)).

## Manual

How it works (the send, bind, confirm and claim steps, the Pocket, the relayer), every proof row with its transaction, running it locally and the repository map are in [docs/MANUAL.md](docs/MANUAL.md): [How it works](docs/MANUAL.md#how-it-works) · [Proof](docs/MANUAL.md#proof-every-claim-with-its-transaction) · [Run it yourself](docs/MANUAL.md#run-it-yourself) · [Repository map](docs/MANUAL.md#repository-map).

### Run it locally

Node 20 or later. No key, no `.env` and no QOR needed: the defaults in [`frontend/src/lib/config.ts`](frontend/src/lib/config.ts) point at the public API and the Diana RPC (scripts from [`frontend/package.json`](frontend/package.json)).

```bash
git clone https://github.com/mohamedwael201193/pocket-drop.git && cd pocket-drop
cd frontend && npm ci
npm run dev          # the app on http://localhost:5173
npm test             # vitest unit tests (a few read Diana and the public API)
npm run build        # tsc --noEmit, then vite build
```

Contract tests need [Foundry](https://book.getfoundry.sh/getting-started/installation): `cd contracts-v4 && forge test`. The real-crypto and live-precompile profiles, the backend tests and deploying your own are in [docs/MANUAL.md](docs/MANUAL.md#run-it-yourself).

### Tech stack

| Layer | What it uses | Where |
|---|---|---|
| Contracts | Solidity 0.8.28, EVM `cancun`, optimizer 200 runs, Foundry (unit, fuzz, invariant, real-crypto and live-precompile suites) | [`contracts-v4/`](contracts-v4) |
| App | React 18, Vite 5, TypeScript 5, Tailwind CSS 3, viem 2, TanStack Query 5, framer-motion, zod, Vitest and Playwright | [`frontend/`](frontend) |
| Relayer API | TypeScript on Vercel serverless functions (Node 20 or newer), viem, `@qorechain/evm`, `@qorechain/pqc`, `@qorechain/sdk`, zod | [`backend/`](backend) |
| Shared copy of slow reads | Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) keeps the last complete `/api/stats` and `/api/radar` answers and a rolling log snapshot; without it the API still answers from memory and a bundled snapshot | [`backend/src/statsServe.ts`](backend/src/statsServe.ts) |
| ML-DSA-87 relay signing | An isolated signer, deployed separately from the API | [`signer/`](signer/README.md) |

### Repository layout

```text
contracts-v4/   Solidity 0.8.28, now at v5.2: src/ (PocketVault, PocketFactory, PocketRouter, PocketDrop, DropPool, PqcLib),
                Foundry tests (test/, test-real/ real ML-DSA-87, test-live/ against the Diana precompiles), deploy scripts
frontend/       the app (React, Vite, TypeScript): src/pages, src/lib, unit tests, Playwright specs,
                evidence/ (recorded runs), scripts/reverify.mjs
backend/        relayer API on Vercel: bind, claim, sponsor, stats, radar, health, qday
signer/         the isolated ML-DSA-87 signer for relays (separate deployment)
scripts/        the measured delta: delta-run.mjs (spends QOR), delta-verify.mjs (read-only)
docs/           MANUAL, AUDIT, THREAT_MODEL, DEPLOYMENTS, V5_2, PRECOMPILE_CONFORMANCE, cbom/, audit/ reports
contracts/      legacy v3 PocketDrop
```

Every path with a link: [docs/MANUAL.md, Repository map](docs/MANUAL.md#repository-map).

## Contracts on Diana (v5.2)

The current system is v5.2 production, deployed 26 Nov 2026 (RECORDED in [`contracts-v4/deployments/diana.json`](contracts-v4/deployments/diana.json) under `v5_2`; code and wiring re-checked LIVE by `node frontend/scripts/reverify.mjs`). The app and the API use only these for new Pockets, drops and pools. The contracts are frozen: no owner, admin, pause or upgrade.

Network, as published in the QoreChain docs ([Networks](https://docs.qorechain.io/appendix/networks), [EVM precompiles](https://docs.qorechain.io/developer-guide/evm-precompiles)):

| | Diana testnet |
|---|---|
| EVM chain id | 9800 (`0x2648`) |
| Cosmos chain id | `qorechain-diana` |
| EVM JSON-RPC | `https://evm-testnet.qore.host`; second node `https://evm-testnet-2.qore.host` ([QoreChain FAQ](https://build.qorechain.io/faq)): `reverify.mjs` re-reads every receipt on it, and app reads fail over to it ([`frontend/src/lib/rpc.ts`](frontend/src/lib/rpc.ts)) |
| Cosmos REST | `https://api-testnet.qore.host` |
| PQ precompiles | `pqcVerify` `0x0000000000000000000000000000000000000a01`, `pqcKeyStatus` `0x0000000000000000000000000000000000000a02` |

The address links open [`/check`](https://pocket-drop.vercel.app/check), which shows the account (EVM and native form, kind, live balance) read from Diana. Deploy transactions and blocks are from [`contracts-v4/deployments/diana.json`](contracts-v4/deployments/diana.json), each re-read on chain for this README (receipt status 1, created address matches). The explorer opens on Mainnet: switch its header to Testnet once.

| Contract | Address | Role | Deploy (block) | Explorer |
|---|---|---|---|---|
| PocketRouter | [`0xe0a2679ae760a843880489c8cf8da15c00559a88`](https://pocket-drop.vercel.app/check/0xe0a2679ae760a843880489c8cf8da15c00559a88) | relays every signed intent; deploys a Pocket on first use | [`0x10f37198…`](https://explore.qore.network/tx/0x10f37198698de1a852103feedcf3094e70f062c904101826d1edca332116f655) (10,761,520) | [address](https://explore.qore.network/address/0xe0a2679ae760a843880489c8cf8da15c00559a88) |
| PocketFactory | [`0x8aa57c26fb2ce4389c7732ab7876265dbb9e5278`](https://pocket-drop.vercel.app/check/0x8aa57c26fb2ce4389c7732ab7876265dbb9e5278) | creates Pockets (clones of the vault) | [`0x075fa33c…`](https://explore.qore.network/tx/0x075fa33cf19ed03c8d6725b3de6567b2273d33e055280262f57cd397260e92a8) (10,761,513) | [address](https://explore.qore.network/address/0x8aa57c26fb2ce4389c7732ab7876265dbb9e5278) |
| PocketVault (implementation) | [`0x02375366fc06356e0020c93fbe9d5d8fcbeb4f16`](https://pocket-drop.vercel.app/check/0x02375366fc06356e0020c93fbe9d5d8fcbeb4f16) | the Pocket logic every clone runs | [`0x4124b04f…`](https://explore.qore.network/tx/0x4124b04fd7e7432bedd3ad50a618e6c825382e09f93fe6d4f91c215ce75dbc4a) (10,761,512) | [address](https://explore.qore.network/address/0x02375366fc06356e0020c93fbe9d5d8fcbeb4f16) |
| PocketDrop | [`0xf0103854937897d6d117f947046d53fbc66a2639`](https://pocket-drop.vercel.app/check/0xf0103854937897d6d117f947046d53fbc66a2639) | send by link | [`0x906c1064…`](https://explore.qore.network/tx/0x906c10641b3e1bd502a18cece57e2b56fb6c4d8979b1629549ea141ad12c23aa) (10,761,515) | [address](https://explore.qore.network/address/0xf0103854937897d6d117f947046d53fbc66a2639) |
| DropPool | [`0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9`](https://pocket-drop.vercel.app/check/0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9) | one link, many claimers | [`0x6abe2007…`](https://explore.qore.network/tx/0x6abe2007a34831db698eb4dde1cf2da8df8c76b3a7bccfeede217379a8865dfe) (10,761,519) | [address](https://explore.qore.network/address/0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9) |
| PqGuardedCounter | [`0xa320b876afea6e2c1e20da5f7fd195b9db47d0be`](https://pocket-drop.vercel.app/check/0xa320b876afea6e2c1e20da5f7fd195b9db47d0be) | example dApp that requires a post-quantum approval (PqGuard) | [`0x6e0774b2…`](https://explore.qore.network/tx/0x6e0774b26b03863ba12eea73ae60bad10643cffe00bb78294306e54902ed72d9) (10,761,531) | [address](https://explore.qore.network/address/0xa320b876afea6e2c1e20da5f7fd195b9db47d0be) |
| PocketRequest (Ask by link) | [`0x81e0fad0e0799877a695b3c7df35fe164769a284`](https://pocket-drop.vercel.app/check/0x81e0fad0e0799877a695b3c7df35fe164769a284) | payment requests bound to an ML-DSA-87 key ([Ask by link](#ask-by-link-30-nov-2026)) | [`0x75a2999e…`](https://explore.qore.network/tx/0x75a2999e8e50d9661d61cdf25b12c68450b390ce927ba1e638e572f5d4dda465) (11,051,305) | [address](https://explore.qore.network/address/0x81e0fad0e0799877a695b3c7df35fe164769a284) |

<details>
<summary><b>Lab instance, earlier generations, relayer, and what holds on an older Pocket</b></summary>
<br>

v5.2 is v5.1 with the guarantees behind the Stage 4 review items made explicit: finalizing a recovery needs an ML-DSA-87 authorization signed by the owner, a guardian or the approved new owner (never the old owner on the unanimous path), the vault has its own reentrancy lock, payouts assert the lock, drip bounds and zero addresses are checked explicitly, and every external function has NatSpec. See [docs/V5_2.md](docs/V5_2.md).

| Contract | v5.2 PROD | v5.2 LAB (60 s delays, for demos) |
|---|---|---|
| PocketRouter | `0xe0a2679ae760a843880489c8cf8da15c00559a88` | `0xa52d5c5eeb65e564f5a76cc6cc8f518c735c7bee` |
| PocketFactory | `0x8aa57c26fb2ce4389c7732ab7876265dbb9e5278` | `0x40e163c011197ea2de23bcbffc64e7150a8e2a20` |
| PocketVault (implementation) | `0x02375366fc06356e0020c93fbe9d5d8fcbeb4f16` | `0x5ca64d1ace94fc727856bf1adb1c48963a23a5d0` |
| PocketDrop | `0xf0103854937897d6d117f947046d53fbc66a2639` | `0x87560569b9dd7aaa294d52f0f3fee0a1d5d88db6` |
| DropPool | `0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9` | `0xaf0b4976796085f420dc51481a58e2658298792c` |

**Earlier generations: v5.1, v5, v4.** Their addresses, deploy notes and PqGuard examples are in [docs/DEPLOYMENTS.md](docs/DEPLOYMENTS.md) ([v5.1](docs/DEPLOYMENTS.md#v51), [v5](docs/DEPLOYMENTS.md#v5), [v4](docs/DEPLOYMENTS.md#v4), [legacy v3](docs/DEPLOYMENTS.md#legacy-v3)). The contracts cannot be upgraded, so a Pocket keeps the rules of the generation it was made on.

What holds on a Pocket made on an older generation (from `src/` of each generation, [docs/V5_2.md](docs/V5_2.md), [docs/V5_1.md](docs/V5_1.md), [docs/V5.md](docs/V5.md)):

| Guarantee | v4 | v5 | v5.1 | v5.2 (current) |
|---|---|---|---|---|
| Every spend and owner action needs an ML-DSA-87 signature checked by `pqcVerify`; the key's hash is pinned at creation | yes | yes | yes | yes |
| Daily limit, timelock and veto above it, guardian freeze and recovery | yes | yes | yes | yes |
| Exact ML-DSA-87 key and signature sizes checked before the precompile call; exact key-status layout | no (sizes not checked exactly) | yes | yes | yes |
| The bind signs `feeTo`, so a copied bind cannot take the delivery fee | no | no | yes | yes |
| ERC-1271 and PqGuard approvals carry their own tag and are bound to one account and chain | no | no | yes | yes |
| Finalizing a recovery needs a signed authorization (owner, guardian or approved new owner; never the old owner on the unanimous path) | no: anyone may submit it after the delay, to the guardian-approved target only | no (same) | no (same) | yes |
| Pocket has its own reentrancy lock; payouts revert outside the lock | no: drop and pool are locked, the vault relies on checks-effects-interactions | no (same) | no (same) | yes |

The five Q-Day bait Pockets on `/qday` are v4 Pockets on purpose: they show that the oldest generation already refuses a classical-key spend.

**Moving to v5.2.** A v5.1 Pocket can be moved now: when this browser's key has a v5.1 Pocket with a balance, `/pocket` shows "You have QOR on the previous contracts" and moves it to the v5.2 Pocket with one ML-DSA-87-signed spend, up to today's allowance (`frontend/src/components/previousPocket.tsx`, test `frontend/test/v5-migration.test.ts`). The app does not offer this for v5 or v4 Pockets. Those funds stay safe and spendable on their own contracts, but there is no one-tap move. We did not add one for this build: a move through the v5 and v4 routers from this app has not been exercised live, and we do not ship an untested button that moves funds.

- Legacy v3 PocketDrop (still readable, used by old links): `0x29f53b4b8031e7ba1785dc8c7a1c0be413a4bd97`
- Relayer: `0xF6e6fb2d33Bef3043682658E2b69F3a2F8616cCD` / `qor17mn0ktfnhmesgd5zvk8zk60n5tuxzmxdc8ymnl`
- Explorer: `https://pocket-drop.vercel.app/check/<hash>`

</details>

## Numbers

| Number | Label | Source |
|---|---|---|
| v5.2 contracts on Diana: the runtime code at the 10 prod and lab addresses equals both the repo build and the build of the audited flattened file (SHA-256 `ec71d762…1b7d`, 2,168 lines), with immutables masked | LIVE | `node contracts-v4/script/flatten-v52.mjs --check` (no keys); `node frontend/scripts/reverify.mjs` also checks each contract's code hash |
| 910 checks passed, 0 failed: 423 EVM and 233 Cosmos transactions re-checked against Diana (status, contract, decoded error, `pqc_hybrid_verify` for hybrid relays, window scope), plus the code hash of every v5.2, v5.1, v5 and v4 contract and the state of all five bait Pockets. The Q-Day section also checks the attempts in the live `/api/qday` log that are not in the committed snapshot, so the total moves between runs (793 on 26 Nov, 787 on 27 Nov, 781 on 30 Nov). From 30 Nov the run also re-reads every receipt and the v5.2 code hashes on the second Diana node (+12 checks) and the v5.2 intercepted-text drill (+25 checks) and the real phone, real SMS test (+6 checks), hence 824; from 1 Dec Cairo also the outside Confirmed claims (+24 checks for s20, s21 and s24, +8 for s22), and from 2 Dec the key-rotation run (+17 checks) | RECORDED, re-run 2 Dec 2026 16:24 UTC (18:24 Cairo) | `node frontend/scripts/reverify.mjs` |
| <a id="tests"></a>Tests: 295 Foundry (261 unit, 30 fuzz, 4 invariant suites with 18 invariants; v5.1 and v5.2 regressions, QCAI Stage 4, 5 and 6 evidence, Ask by link), 100% line and branch coverage on `src/`; 30 real ML-DSA-87 (an accept-all verifier fails 22 of them, as it must), 37 against the live precompiles and a fork of Diana; 343 frontend and 246 backend unit tests (9 more run only against a deployed API) | RECORDED, 2 Dec 2026 | [`contracts-v4/COVERAGE.md`](contracts-v4/COVERAGE.md), [`frontend/src/data/tests.json`](frontend/src/data/tests.json), CI |
| <a id="mutants"></a>Mutation check: 20 of 20 hand-written mutants of the post-quantum and access checks in `src/` (pqcVerify result or size checks removed, a failed precompile call treated as valid, key without proof of possession, rotated or non ML-DSA-87 key, chain id dropped, claim, bind or spend without the ML-DSA-87 signature, confirm skipped, replayed nonce, daily limit ignored, router open to any target) each make the default Foundry suite fail. The run found one survivor (a reverted pqcVerify call whose revert data looks like `true`); a test now kills it | RECORDED, 2 Dec 2026 | [`docs/evidence/mutants-v52.json`](docs/evidence/mutants-v52.json), `cd contracts-v4 && python3 script/mutants.py` (restores `src/` after each mutant) |
| Measured delta: 5 of 5 fresh test accounts (0 QOR, no key) that opened a 0.1 QOR link made a first post-quantum signed spend, median 17 s; 0 of 5 fresh test accounts sent the same 0.1 QOR directly could spend it | RECORDED, BUILDER-RUN, 26 Nov 2026 | [`docs/DELTA_RUN.md`](docs/DELTA_RUN.md), `node scripts/delta-verify.mjs` |
| QCAI audits: Stage 5 on the deployed v5.2 code 78 / MEDIUM, 0 critical, 7 findings (5 false positives, 1 bounded at 5 guardians, 1 informational); earlier runs 82, 78, 85, 82 | RECORDED | [Audit](#audit) |
| Bait Pocket balances, published-key status, attacker log, alarm | LIVE | [`/qday`](https://pocket-drop.vercel.app/qday), [`/api/qday`](https://pocket-drop-api.vercel.app/api/qday) |
| Relay lane (`hybrid`), ECDSA-only path (closed), relayer, sponsor and refill balances, last warm-up run | LIVE | [`/judges`](https://pocket-drop.vercel.app/judges), [`/api/health`](https://pocket-drop-api.vercel.app/api/health) |
| Drop counts and volume, and the accounts per role on every contract generation (addresses, not people) | LIVE | [`/radar`](https://pocket-drop.vercel.app/radar), [`/api/stats`](https://pocket-drop-api.vercel.app/api/stats) |
| ML-DSA-87 sizes: public key 2,592 bytes, signature 4,627 bytes | Constant (FIPS 204) | `contracts-v4/src/PqcLib.sol` |

<details>
<summary><b>More numbers and history (v4, earlier audits)</b></summary>
<br>

| Number | Label | Source |
|---|---|---|
| v5.2 finalize needs a signed authorization from the owner, a guardian or the approved new owner (proof table row 3) | BUILDER-RUN, 26 Nov 2026 | [`docs/V5_2.md`](docs/V5_2.md), `node contracts-v4/script/smoke-v52.mjs` |
| v5.1 fixes the open review items: a copied bind cannot take the delivery fee, ERC-1271 and PqGuard approvals are tagged and bound to one account and chain, the router holds no value | BUILDER-RUN, 26 Nov 2026 | [`docs/V5_1.md`](docs/V5_1.md), `node contracts-v4/script/smoke-v51.mjs` |
| 22 real-crypto Foundry tests (25 Nov): every signature is a real ML-DSA-87 signature, checked by two independent implementations through `vm.ffi`; with an accept-all verifier 18 of them failed | RECORDED, 25 Nov 2026 | `contracts-v4/test-real/`, CI job `contracts-realcrypto`, [docs/AUDIT.md section 7](docs/AUDIT.md#7-testing-beyond-mocks-added-25-nov-2026) |
| 27 live-precompile tests (25 Nov): the real-crypto suite rerun against the Diana `pqcVerify` precompile by `eth_call`, plus live key-status and fork checks | RECORDED, 25 Nov 2026 | `contracts-v4/test-live/`, CI job `contracts-live` |
| Precompile conformance: 43 `eth_call` cases on 0x0A01 / 0x0A02, 0 anomalies against FIPS 204 | RECORDED, 25 Nov 2026 | [`docs/PRECOMPILE_CONFORMANCE.md`](docs/PRECOMPILE_CONFORMANCE.md) |
| 115 recorded live rows: 103 on the v4 contracts (31 of them attacks that reverted on chain or were refused by the chain) and 12 from the v5 deploy smoke (one drop sent and claimed, one pool) | RECORDED | [`contracts-v4/LIVE_RESULTS.md`](contracts-v4/LIVE_RESULTS.md), synced into `frontend/src/data/v4.json` |
| Every attempt against the five bait Pockets that the chain refused (EVM reverts and failed hybrid relays) | LIVE | `/qday` "Refused attempts" |

</details>

## Tests, mutation and re-checks

| Suite | Result | How to run | Evidence |
|---|---|---|---|
| Foundry, default profile | **295 passed, 0 failed** (unit, fuzz and invariant suites; v5.1, v5.2 and QCAI regressions; Ask by link) | `cd contracts-v4 && forge test` | [CI](https://github.com/mohamedwael201193/pocket-drop/actions/workflows/ci.yml), job `contracts` |
| Foundry, real ML-DSA-87 signatures | **30 passed** (an accept-all verifier fails 22 of them) | `FOUNDRY_PROFILE=realcrypto forge test` | CI job `contracts-realcrypto` |
| Foundry, against the live Diana precompiles and a fork | **37 passed** | `FOUNDRY_PROFILE=live forge test` | CI job `contracts-live` |
| Precompile conformance | 43 `eth_call` cases on 0x0A01 and 0x0A02, 0 anomalies against FIPS 204 | see the doc | [`docs/PRECOMPILE_CONFORMANCE.md`](docs/PRECOMPILE_CONFORMANCE.md), [`docs/precompile-conformance.json`](docs/precompile-conformance.json) |
| Mutation check | **20 of 20** hand-written mutants of the post-quantum and access checks killed | `cd contracts-v4 && python3 script/mutants.py` | [`docs/evidence/mutants-v52.json`](docs/evidence/mutants-v52.json) |
| Hostile calls on the live contracts | 1,000 calls, 639 hostile, **0 accepted**, 1,000 of 1,000 as predicted | `node script/campaign/hostile-campaign.mjs --n 1000 --seed 20261202` (in `contracts-v4/`) | [`docs/evidence/campaign/2026-12-02.json`](docs/evidence/campaign/2026-12-02.json), [hourly runs](https://github.com/mohamedwael201193/pocket-drop/actions/workflows/hostile-campaign.yml) |
| Unit tests | frontend 343, backend 246 (9 more need live keys and are skipped in CI) | `npm test` in `frontend/` and `backend/` | [CI](https://github.com/mohamedwael201193/pocket-drop/actions/workflows/ci.yml) |
| Re-read every recorded transaction on Diana | **910 passed, 0 failed** (423 EVM, 233 Cosmos transactions) | `node frontend/scripts/reverify.mjs` (no keys, no install) | [Verify it yourself](#verify-it-yourself), [`frontend/src/data/numbers.json`](frontend/src/data/numbers.json) |

Re-run for this README on 2 Dec 2026: the three Foundry profiles gave 295, 30 and 37 passed with 0 failed, and `reverify.mjs` ended `910 passed, 0 failed.` The unit-test counts are from the CI run on commit `f4b4c61`.

## Audit

Six QCAI runs (QoreChain's AI audit): five on four generations of the core contracts, and Stage 6 on the new Ask by link contract `PocketRequest`. None of the runs found a real vulnerability. The last three runs, on v5, v5.1 and v5.2, scored 85, 82 and 78 while the code got stricter: the same finding titles return after the checks they ask for exist (for example `_pay` now reverts `PayoutOutsideLock` outside the lock, and the old owner is refused on the unanimous finalize path). Every finding is mapped to a verdict, a code line and named Foundry tests that run against the deployed source.

| Run | Code | Date (UTC) | Score / risk | Findings (H/M/L/I) | Report |
|---|---|---|---|---|---|
| Stage 1 | v4 | 19 Nov 23:28 | 82 / MEDIUM | 5 (1/2/1/1) | [PDF](docs/audit/stage1/QCAI-stage1-2026-11-19.pdf) |
| Stage 2 | v4 (after Stage 1 answers) | 20 Nov 01:32 | 78 / MEDIUM | 5 (1/2/1/1) | [PDF](docs/audit/stage2/QCAI-stage2-2026-11-20.pdf) |
| Stage 3 | v5 (exact ML-DSA sizes in `PqcLib`) | 25 Nov 22:26 | 85 / MEDIUM | 5 (1/2/1/1) | [PDF](docs/audit/stage3/QCAI-stage3-v5.pdf) |
| Stage 4 | v5.1 (open review items fixed) | 26 Nov 01:09 | 82 / HIGH | 5 (1/2/1/1) | [public report](https://dashboard.qorechain.io/audits/QCAIA-1795655356279-BA1C1020), [PDF](docs/audit/stage4/QCAI-stage4-v5.1.pdf), [triage](docs/audit/stage4/QCAI_V5_1_TRIAGE.md) |
| Stage 5 | **v5.2, the deployed code** | 26 Nov 03:38 | 78 / MEDIUM | 7 (1/3/2/1) | [public report](https://dashboard.qorechain.io/audits/QCAIA-1795664336974-576A1865), [PDF](docs/audit/stage5/QCAI-stage5-v5.2.pdf), [triage](docs/audit/stage5/QCAI_V5_2_TRIAGE.md) |
| Stage 6 | **`PocketRequest`** (Ask by link, additive to v5.2; the deployed code) | 30 Nov 22:28 | 72 / MEDIUM | 6 (1/3/2/0): 4 false positives, 1 by design, 1 informational, 0 valid | [PDF](docs/audit/stage6/QCAI-stage6-PocketRequest.pdf), [triage](docs/audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md) (no public report id was shown) |

<details>
<summary><b>The seven finding classes across the five runs, and their status on v5.2</b></summary>
<br>

| Class (raised in) | What the report claims | Status on v5.2 | Tests |
|---|---|---|---|
| Recovery finalize access control (S1 to S5) | Anyone, or the old owner, can finalize a recovery | False positive on v4 to v5.1 (finalize only applies a guardian-approved proposal after the delay). Hardened in v5.2: finalize needs an ML-DSA-87 signature from the owner, a guardian or the approved new owner; the unanimous path never accepts the old owner. Live: proof table row 3 | `test_qcai52_f2_*` |
| Reentrancy in payouts (S1, S2, S4, S5) | `_pay` or an external call can be re-entered | False positive (state changes before the call, `nonReentrant` callers). Hardened in v5.2: `_pay` reverts `PayoutOutsideLock` unless the lock is held | `test_qcai51_m3_*`, `test_qcai52_f1_*` |
| Daily drip overflow (S1 to S5) | Adding drips to the daily total can overflow | False positive (Solidity 0.8.28 checked math, no `unchecked` in `src/`). Hardened: headroom by subtraction before the sum; constructor caps at `uint128` | `test_daily_drip_cap`, `test_qcai52_f3_*` |
| Guardian loop gas (S1 to S5) | `_checkGuardianSigs` loops without a bound | Not exploitable: `MAX_GUARDIANS = 5`, fail-fast above 5 signers, bitmap duplicate check | `test_max_five_guardians_accepted` |
| Guardian freeze race or front-run (S3, S5) | A predictable `freezeNonce` lets someone front-run a freeze | False positive: a freeze needs guardian ML-DSA-87 signatures bound to the nonce and the Pocket, so a front-runner can only deliver the freeze the guardians signed | `test_qcai52_f5_*` |
| Unchecked call results (S5) | Low-level calls without a success check | False positive: the vault has one low-level call and it is checked | `test_qcai52_f4_*` |
| ERC-1271 (S1 to S5, INFO) | Informational | ERC-1271 is implemented and bound to the owner's tagged approval | `test_erc1271`, `test_qcai52_f7_*` |

Code lines for each class, every finding ID with its resolution, and the audited flattened sources with their SHA-256: [docs/AUDIT.md](docs/AUDIT.md) (section 0 is the one-screen version). The Stage 5 flattened source is [`docs/audit/stage5/PocketDrop-v5.2-flattened.sol`](docs/audit/stage5/PocketDrop-v5.2-flattened.sol) (2,168 lines, SHA-256 `ec71d762edfc5343d867a7c674a05ff06b5796ec85c4576f79067f8d2fa81b7d`). The Stage 5 report page title shows "Unknown contract"; the PDF names it "PocketDrop v5.2".

Stage 6 audited [`docs/audit/stage6/PocketRequest-flattened.sol`](docs/audit/stage6/PocketRequest-flattened.sol) (576 lines, SHA-256 `048af319aafce1046b4717349b448d8a9877c0b7882e8aecfde01cd2886334c6`, equal to `forge flatten` of the deployed source). Its six findings and verdicts: reentrancy in `_pay` (false positive: the lock is held during the transfer and the request is already Paid), cancel/pay access (false positive: cancel is payee-only and the payee Pocket acts only on its owner's ML-DSA-87 intent; anyone may pay, by design), `uint96` amount bounds (false positive), unchecked call (false positive: it reverts `SendFailed`), state changes between ask and pay (by design: the re-check against the ask-time snapshot is the feature, and it can only refuse), storage growth (informational). 14 regression tests in [`QcaiPocketRequestRegression.t.sol`](contracts-v4/test/request/QcaiPocketRequestRegression.t.sol); `PocketRequest` was not changed or redeployed.

</details>

## Verify it yourself

Three scripts re-check what this README claims, with plain Node and no install. All only read from Diana.

```bash
node frontend/scripts/reverify.mjs          # about 1 to 2 minutes
node scripts/delta-verify.mjs               # a few seconds
node scripts/verify-release.mjs releases/release-manifest-2026-12-02.json   # a few seconds
```

| Script | What it checks | Expected last line |
|---|---|---|
| [`frontend/scripts/reverify.mjs`](frontend/scripts/reverify.mjs) | The chain id is 9800. For v5.2, v5.1, v5 and v4 (prod and lab): every contract has code whose keccak256 equals the recorded build, the router points at the recorded factory, drop and pool, and the vault's delays read back as recorded. Then every recorded EVM transaction (status, and the decoded error for attacks) and every Cosmos transaction (code, height, `pqc_hybrid_verify` on hybrid relays, EVM window scope), the five Q-Day baits (balances, key status, every attempt reverted) and the intercept and self-relay runs | `910 passed, 0 failed. 423 EVM transactions and 233 Cosmos transactions checked against the chain.` (run of 30 Nov 2026; the total moves when runs are added or the live `/api/qday` log grows) |
| [`scripts/delta-verify.mjs`](scripts/delta-verify.mjs) | The measured delta in [`docs/DELTA_RUN.md`](docs/DELTA_RUN.md). Path A, 5 accounts: the link create, bind, key registration, claim and first spend are on chain and succeeded, the recipient's Pocket has code, and its key is registered with proof of possession. Path B, 5 accounts: the direct transfer is on chain, no spend was accepted, the account still holds the 0.1 QOR, and it still has no registered ML-DSA-87 key (LIVE) | `5 of 5 fresh accounts made a first PQ-signed spend; 0 of 5 could spend the direct transfer.` then `45 passed, 0 failed.` |
| [`scripts/verify-release.mjs`](scripts/verify-release.mjs) | The signed release of 2 Dec 2026: [`releases/release-manifest-2026-12-02.json`](releases/release-manifest-2026-12-02.json) lists the SHA-256 of all 1,688 files at commit `e97eec3`; the script re-hashes each file from git, recomputes the manifest hash (`8967a5ac…e2e19b`) and reads the Diana anchor tx [`003899C9…CDBA`](https://explore.qore.network/tx/003899C96BC153851DAD0BB95D589BBC4689D3F474351390CAA05471E242CDBA) (block 11,149,209): code 0, the memo carries the manifest hash, and the chain's own `pqc_hybrid_verify` event says `verified`, so the release was signed with secp256k1 and ML-DSA-87 together | `6 passed, 0 failed.` |

One more checks the deployed site rather than the chain: `node frontend/scripts/live-drift.mjs` follows the production bundle's chunks and compares the Foundry total it ships with [`frontend/src/data/v4.json`](frontend/src/data/v4.json) (exit 1 on drift; [`.github/workflows/live-drift.yml`](.github/workflows/live-drift.yml) runs it daily).

Another read-only check, which needs Foundry: `node contracts-v4/script/flatten-v52.mjs --check` confirms that the audited flattened file is exactly `src/` concatenated, that it compiles alone to the same bytecode as the repo build, and that the runtime code at the 10 v5.2 prod and lab addresses equals that build (17 `ok` lines). (`deploy-v52.mjs --check` does the same against your local build but reads the deployer file first, so it only runs for whoever deployed.) In the browser, [`/check`](https://pocket-drop.vercel.app/check) fetches any transaction from Diana and re-verifies its ML-DSA-87 signatures with `@qorechain/qoresign`, and `/check/<Pocket address>` shows who can do what with a Pocket.

### Hostile calls on the live contracts

`node contracts-v4/script/campaign/hostile-campaign.mjs` (run it from `contracts-v4/`) takes the accepted relayed router calls recorded in this README and `docs/` (54 of them on 2 Dec 2026: binds, confirms, claims, pool claims and Pocket intents, each a hybrid `MsgCrossVMCall` with code 0), finds every ML-DSA-87 signature inside the calldata, and replays the call with one hostile change as a free `eth_call` at the height just before the original landed. The hostile change is the only difference from a call the chain accepted.

| Run (2 Dec 2026, seed 20261202) | Result |
|---|---|
| Calls | 1,000 |
| Hostile: one bit flipped in a signature, random bytes of the right length, a valid signature lifted from another accepted call | 473, **0 accepted**; every one refused with the signature error of the contract it reached (`BadSignature`, `BadLinkSignature`, `BadRecipientSignature`) |
| Hostile: the recorded call replayed today | 166, **0 accepted**; refused by state (`Expired`, `InvalidState`, `AlreadyClaimed`, `PoolClosedError`) |
| Controls: the recorded call unchanged, and the same call sent by a random stranger | 361, all accepted |

The controls show that the live `pqcVerify` precompile is doing the checking and that who relays does not matter, only the post-quantum signature. Evidence: [`docs/evidence/campaign/2026-12-02.json`](docs/evidence/campaign/2026-12-02.json). Reproduce: `cd contracts-v4 && npm ci && node script/campaign/hostile-campaign.mjs --n 1000 --seed 20261202`. GitHub Actions runs 200 more with a fresh seed every hour ([`hostile-campaign.yml`](.github/workflows/hostile-campaign.yml), keyless).

## Proofs and evidence

Each headline claim, the file that records it, where to see it on Diana, and the check that re-reads it. Every hash in this README is also re-read by `node frontend/scripts/reverify.mjs`.

| Claim | Recorded in | See it on Diana | Re-check |
|---|---|---|---|
| People outside the project claimed personal Confirmed links from their own phones (s20, s21), and one sent a link on to a third person (s24) | [`docs/evidence/outside-confirmed-v52.json`](docs/evidence/outside-confirmed-v52.json) | [`40A0FDFF…`](https://pocket-drop.vercel.app/check/40A0FDFFABB5306E6953F41F113AFF4D95BDD760507B3653067619C35F60AD04), [`038933B2…`](https://pocket-drop.vercel.app/check/038933B24E2FD8B9214757CEC3B17ED08642AA6EE4354867D77BE5F8B8D3C596), [`CB688F58…`](https://pocket-drop.vercel.app/check/CB688F58D9FDFB740A944B5318EC0108AC6CBC29D74BD13D9D9B9D8DFCEBE121) | `reverify.mjs` |
| A claim paid into a QoreX wallet, opened in the QoreX in-app browser (s22) | [`docs/evidence/outside-confirmed-v52.json`](docs/evidence/outside-confirmed-v52.json) | [`EB899AE3…`](https://pocket-drop.vercel.app/check/EB899AE3C3D8352EBA00BF4F8E62BC7AC89F90B998E5AE7CDF5DC09ABFEB66BE) | `reverify.mjs` |
| An interceptor who binds a texted link cannot claim it | [`frontend/evidence/v4/e2e/intercept-sms-v52.json`](frontend/evidence/v4/e2e/intercept-sms-v52.json) | refused [before](https://pocket-drop.vercel.app/check/0x795372fb2e01fa2511752dc8faeae1b2d4fd9a03327eab347a1fa8c23db59f3d) and [after the cancel](https://pocket-drop.vercel.app/check/0x35fc992be0b1985dca10d26e1c7421f3ef92135732e99c80a7521b0f9833631f) | `reverify.mjs` |
| A key rotation on chain cannot move a Pocket: new and retired keys are both refused | [`docs/evidence/rotation-pin-v52.json`](docs/evidence/rotation-pin-v52.json) | rotation [`ADA97754…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/ADA977548DE0FB0FB9BBDC2DC2431F3F25E7236B5292F9D86AF802E57016AD47), refused [`0xdccf3c81…`](https://explore.qore.network/tx/0xdccf3c811fae86cf0e540dfaa5c6ff66f20f40e44eeeac0a454ee95329112f55) and [`0x030fc7c1…`](https://explore.qore.network/tx/0x030fc7c1b27ca4937f61ab5253619da45b4f4d4cf349de2fbd61e3019e1b35ec) | `reverify.mjs` (replays both at the block before) |
| Five bait Pockets with published classical keys still hold their QOR; 0 thefts | LIVE | [`/qday`](https://pocket-drop.vercel.app/qday), [`/api/qday`](https://pocket-drop-api.vercel.app/api/qday) | `reverify.mjs` section 5 |
| The live end-to-end run on the official URL, code 0 on both Diana nodes | [`docs/evidence/e2e-official-url-2026-12-01.json`](docs/evidence/e2e-official-url-2026-12-01.json) | [Real test: end to end on the official URL](#real-test-end-to-end-on-the-official-url) | `reverify.mjs` |
| The release is signed on chain: manifest hash in a hybrid-signed memo | [`releases/release-manifest-2026-12-02.json`](releases/release-manifest-2026-12-02.json) | [`003899C9…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/003899C96BC153851DAD0BB95D589BBC4689D3F474351390CAA05471E242CDBA) (`pqc_hybrid_verify` = verified) | [Verify it yourself](#verify-it-yourself) |
| 62 accounts on v5.2, 20 outside the project's own accounts | [`frontend/src/data/numbers.json`](frontend/src/data/numbers.json) | [`/api/stats`](https://pocket-drop-api.vercel.app/api/stats) | [Who has used it](#who-has-used-it) |
| 0 of 639 hostile calls accepted on the live contracts | [`docs/evidence/campaign/2026-12-02.json`](docs/evidence/campaign/2026-12-02.json) | [hourly runs](https://github.com/mohamedwael201193/pocket-drop/actions/workflows/hostile-campaign.yml) | `hostile-campaign.mjs` |
| 20 of 20 mutants of the post-quantum checks fail the tests | [`docs/evidence/mutants-v52.json`](docs/evidence/mutants-v52.json) | | `python3 script/mutants.py` |
| The deployed v5.2 code equals the audited source | [`contracts-v4/deployments/diana.json`](contracts-v4/deployments/diana.json) | [Contracts on Diana (v5.2)](#contracts-on-diana-v52) | `node contracts-v4/script/flatten-v52.mjs --check` |
| Every QCAI finding is triaged | [`docs/AUDIT.md`](docs/AUDIT.md) | [Stage 5 report](https://dashboard.qorechain.io/audits/QCAIA-1795664336974-576A1865) | [Audit](#audit) |

## Threats at a glance

The full model (26 threats, adversaries, trust assumptions, residual risk) is [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md); the IDs below point into its section 4.

| Attack | What stops it | Shown by |
|---|---|---|
| A quantum computer, a leak or phishing gives the attacker a classical key (T1, T2) | Every owner action is an ML-DSA-87 intent checked by `pqcVerify`; the key hash is pinned at creation | Five bait Pockets with **published** classical keys, attacked every hour: [`/qday`](https://pocket-drop.vercel.app/qday) |
| Someone intercepts the link, then answers the sender from the same channel (T4, T20) | Confirmed mode: the interceptor can bind, but the sender confirms only the 4 words of the right key, checked by a call, in person or another app; `claim` checks that key's signature | The intercepted-text drill on v5.2 in [For judges](#for-judges-in-60-seconds) |
| An intent is replayed (T5) | Per-Pocket nonce, chain id and contract address in every signed digest | Replay reverted on chain ([THREAT_MODEL T5](docs/THREAT_MODEL.md#4-threats-and-mitigations)) |
| The relayer forges, redirects or is compromised (T6, T14) | It only submits user-signed intents; the digest binds target and `payTo`; its two keys live in separate deployments | [Trust model](#trust-model-and-custody), `/api/health` `relay.pqSigner: isolated` |
| The relayer is down or censors (T19) | "Relay it yourself": the user's own scoped EVM window to the router | Proof row 4 in [docs/MANUAL.md](docs/MANUAL.md#proof-every-claim-with-its-transaction) |
| An RPC node is down or lies (T24) | App reads and API simulations fail over to the second Diana node; `/check` and `reverify.mjs` re-read from the chain | [`frontend/src/lib/rpc.ts`](frontend/src/lib/rpc.ts) |
| A link is never claimed | `refund()` after expiry returns the unpaid escrow to the sender; anyone may call it | [`PocketDrop.sol`](contracts-v4/src/PocketDrop.sol) |
| A copied bind takes the delivery fee | Fixed in v5.1: the bind signs `feeTo` | [docs/V5_1.md](docs/V5_1.md) |

## Trust model and custody

- **Users** hold their own keys. A browser user's ML-DSA-87 seed is generated independently of the secp256k1 key and stays in that browser. Users should back it up and add guardians. A QoreX wallet user signs with QoreX.
- **The relayer** has two keys, and neither can move user funds. Its secp256k1 key is held by the API deployment and its ML-DSA-87 seed by a separate signer deployment (`signer/`) that signs only policy-checked relays, so one compromised environment does not give both keys; `/api/health` shows `relay.pqSigner: isolated`. Both are also GitHub Actions secrets for the manual `renew-window` workflow, and an unused seed copy in the API environment awaits removal. Its EVM window is closed, so it has no ECDSA-only path. Whoever holds both relayer keys can spend the relayer's gas float or delay and refuse service. They cannot forge an intent, a bind or a claim, and cannot move escrow or Pocket funds ([docs/THREAT_MODEL.md](docs/THREAT_MODEL.md), T14).
- **Precompiles.** `pqcVerify` (0x0A01) and `pqcKeyStatus` (0x0A02) are assumed correct. `PqcLib` fails closed on any failed call or malformed data, but it cannot detect a precompile that lies.
- **Links** are bearer secrets until bound: whoever holds an unbound link can choose the recipient. Confirmed mode, the default, adds a sender check of the recipient key fingerprint, so an interceptor can bind but not claim; it keeps the drip.

## Security and cryptographic inventory

- **Crypto inventory (CBOM).** [`docs/cbom/cbom.json`](docs/cbom/cbom.json) is a CycloneDX 1.6 CBOM written by QoreScan Community (`@qorechain/qorescan`) on 30 Nov 2026 over the v5.2 sources and live Diana state: ML-DSA-87 for every Pocket action, bind and claim; secp256k1 only on the gas-paying classical half; X25519MLKEM768 already in the TLS key exchange. Reading per algorithm and the migration plan: [docs/cbom/README.md](docs/cbom/README.md), [docs/cbom/agility.md](docs/cbom/agility.md). A test ([`frontend/test/cbom-meta.test.ts`](frontend/test/cbom-meta.test.ts)) fails CI when a scanned contract source changes without a new CBOM.
- **Contracts.** Per-contract guarantees and what each test covers: [`contracts-v4/SECURITY.md`](contracts-v4/SECURITY.md); what the design does not protect against: [`contracts-v4/KNOWN_ISSUES.md`](contracts-v4/KNOWN_ISSUES.md).
- **App.** A strict Content-Security-Policy (`script-src 'self' 'wasm-unsafe-eval'`, `object-src 'none'`, `frame-ancestors 'none'`) is set in [`frontend/vercel.json`](frontend/vercel.json); the browser's key root is sealed at rest ([THREAT_MODEL T12](docs/THREAT_MODEL.md#4-threats-and-mitigations)).

## Known issues

The full list is [`contracts-v4/KNOWN_ISSUES.md`](contracts-v4/KNOWN_ISSUES.md). The ones that matter most:

- **Testnet only.** The PQ precompiles are not active on mainnet (`qorechain-vladi` has an empty `active_static_precompiles` list; Diana lists `0x…0A01` and `0x…0A02`, per the [QoreChain EVM precompiles docs](https://docs.qorechain.io/developer-guide/evm-precompiles), mainnet re-read there on 29 Nov 2026), and no mainnet claim is made. The contracts have had five automated QCAI audits and no human audit. They cannot be patched in place; a fix means a new generation.
- **The relayer can censor or delay**, not steal. Relay it yourself (proof row 4) is the way around it.
- **A copied first bind on v4 and v5 links can take the delivery fee.** Fixed in v5.1 (the bind signs `feeTo`).
- **Open-mode links are bearer links** until bound, and an interceptor of a Confirmed link keeps the drip.
- **Browser keys live in the browser.** Clearing site data without a backup loses the key; guardians can recover the Pocket.
- **No one-tap move** from v5 or v4 Pockets to v5.2 (see Contracts).
- **Phones.** Recorded on a real Android phone (Chrome) on 30 Nov 2026: the whole v5.2 flow, from a pool slot to a Confirmed link sent as a real text message, bound, confirmed and claimed, 5 transactions re-checked by `reverify.mjs` ([Real test](#real-test-real-phone-real-sms)). The full app on a real iPhone has no recorded hashes yet. Also recorded: a full send and claim in Playwright on a 390×844 mobile viewport (BUILDER-RUN, proof row 9), and the mobile clip in the demo film, recorded at the same viewport. On 19 Nov 2026 a BUILDER-RUN of the spike page (not the full app) recorded register, window, an ML-DSA-87 claim and a wrong-signature refusal on a real Android Chrome (twice) and on a BrowserStack iPhone 16 Safari (twice; real device not confirmed), plus a macOS Safari run that is not iOS: [`frontend/evidence/mobile/spike-2026-11-19.json`](frontend/evidence/mobile/spike-2026-11-19.json), e.g. Android claim [`0xf18e1554…`](https://pocket-drop.vercel.app/check/0xf18e1554a9a5a316d381b891075be548276c6f1a91ec0d664509d24de4dcd569) and iPhone claim [`0x87446374…`](https://pocket-drop.vercel.app/check/0x87446374c0ddff9cb354e44fa54db8163e51959c5db707b1f6dbe1ba5e6abf78). The builder has also used the full app on a real Android phone (Chrome) and an iPhone (Safari); before 30 Nov those app runs had no recorded hashes, except v3 link #17, which was bound from the owner's phone after it was opened from WhatsApp (bind `0x5fff8605040e5e04d012d82035d29e10bc8b46e37111d943c766903c5f27527e`, block 10,357,718, 19 Nov 2026; the sender confirm was not finished, so that link was not claimed). On 1 Dec 2026 two people outside the project opened, checked and claimed personal Confirmed links on their own phones, and one of them sent a Confirmed link from their own Pocket to a third person, who claimed it; 15 transactions re-checked by `reverify.mjs` ([Real test: outside Confirmed claims](#real-test-outside-confirmed-claims)). On 2 Dec 2026 an outside user opened a Confirmed link in the official QoreX app's in-app dApp browser on a phone (their report; the chain cannot prove the device) and claimed 2 QOR into a given QoreX wallet; 5 transactions re-checked by `reverify.mjs` ([Real test: outside Confirmed claims](#real-test-outside-confirmed-claims), s22). 

## FAQ

**Does the recipient need a wallet or QOR?** No. Their browser makes the ML-DSA-87 key and the Pocket. The setup fee in the link pays the key registration and the relayer pays the gas ([What a link costs](#what-a-link-costs)). A QoreX wallet works too.

**Can Pocket Drop's servers take the money?** No. The relayer only submits intents that users signed with ML-DSA-87; it can delay or refuse, not forge or redirect ([Trust model](#trust-model-and-custody)). If it is down, "Relay it yourself" sends the same signed call from the user's own account.

**What if someone else opens my link first?** In Confirmed mode they can bind, but their 4 words will not match what your recipient reads you, so you cancel and send a new link. Only the key you confirm can claim ([How a Confirmed link works](#how-a-confirmed-link-works)).

**What if nobody claims it?** After expiry (7 days by default), `refund()` returns the unpaid escrow to the sender. Anyone may call it, so it does not depend on our servers.

**What if I clear my browser?** The key lives in that browser. Save the backup card and add guardians: guardians can freeze the Pocket and, together, recover it to a new key ([Known issues](#known-issues)).

**Why does a stolen classical key not matter?** Every Pocket action needs an ML-DSA-87 signature that the chain checks with `pqcVerify`; the classical key only pays gas. The [`/qday`](https://pocket-drop.vercel.app/qday) page publishes the classical keys of five funded Pockets to show it.

**How do I check the numbers myself?** `node frontend/scripts/reverify.mjs` re-reads every recorded transaction from Diana with no keys and no install ([Verify it yourself](#verify-it-yourself)).

## Milestones

| Date (2026) | What shipped |
|---|---|
| 19 Nov | First commit with Confirmed mode in the contracts ([`a08689e`](https://github.com/mohamedwael201193/pocket-drop/commit/a08689e)); v4 Pockets (vault, factory, router, drop, pool) on Diana; QCAI Stage 1 |
| 20 Nov | QCAI Stage 2; the `/qday` drill: five bait Pockets with published classical keys |
| 22 Nov | The relayer moves to hybrid `MsgCrossVMCall` relays (secp256k1 + ML-DSA-87) and its EVM window is closed |
| 25 Nov | v5: exact ML-DSA-87 key and signature sizes in `PqcLib`; real-crypto and live-precompile Foundry suites; 43-case precompile conformance; QCAI Stage 3 |
| 26 Nov | v5.1 and v5.2 deployed (no owner, admin, pause or upgrade); QCAI Stages 4 and 5; the measured delta (5 of 5 link recipients made a first PQ-signed spend, 0 of 5 direct transfers could) |
| 30 Nov | Intercepted-text drill on v5.2; the real-phone, real-SMS run; QoreScan CBOM re-run with a CI gate |
| 1 Dec | Two people outside the project claimed personal Confirmed links on v5.2 from their own phones (s20, s21); the first outside-to-outside Confirmed transfer (s24) |
| 2 Dec | QoreX-app claim (s22): 2 QOR paid to a given QoreX wallet, per the user from the in-app browser (the chain cannot prove the device); escrow-from-state check (the PocketDrop balance equals what its links still owe); `reverify.mjs` 883 passed, 0 failed |
| 2 Dec | Key rotation vs the Pocket pin: after `MsgRotatePQCKey` both the new and the retired key are refused, guardians propose recovery (48 h); `reverify.mjs` 900 passed, 0 failed |
| 2 Dec | The five open builder-run test links (ids 4, 15, 17, 18, 19) re-read live: still Open, refundable by anyone after expiry ([record](docs/evidence/open-test-links-2026-12-02.json)); `reverify.mjs` 910 passed, 0 failed |

Every step is in the commit history; the per-generation details are in [docs/DEPLOYMENTS.md](docs/DEPLOYMENTS.md).

## Credits

<details>
<summary><b>Packages, services and fonts</b></summary>
<br>

| Used for | Package or service | License |
|---|---|---|
| QoreChain kit: accounts, transactions, PQC key registration | `@qorechain/sdk` | Apache-2.0 |
| QoreChain kit: ML-DSA-87 keys, signing, proof of possession | `@qorechain/pqc` | Apache-2.0 |
| QoreChain kit: EVM helpers | `@qorechain/evm` | Apache-2.0 |
| QoreChain kit: QoreX message format and ML-DSA-87 verification in the browser (`/check`) | `@qorechain/qoresign` | Apache-2.0 |
| Cryptographic bill of materials ([docs/cbom](docs/cbom/README.md)) | QoreScan Community | QoreChain tool |
| Wallet connection and signing | QoreX wallet | QoreChain product |
| QoreX provider types, testnet ids, capability and chain-error checks (`frontend/src/lib/qorex.ts`) | `@qorechain/qorex-types` | Apache-2.0 |
| Network and precompiles | QoreChain Diana testnet, `pqcVerify` / `pqcKeyStatus`, hybrid `MsgCrossVMCall`, scoped EVM windows (per user and router-only for relay it yourself; the relayer's fallback window is closed) | QoreChain network |
| Contract audit | QCAI (QoreChain AI audit) | QoreChain service |
| Cosmos transactions | `@cosmjs/stargate`, `cosmjs-types` | Apache-2.0 |
| EVM client, ABI encoding | `viem` | MIT |
| Contract tests | Foundry, `forge-std` | MIT or Apache-2.0 |
| UI | `react`, `react-dom`, `react-router-dom`, `@tanstack/react-query`, `framer-motion`, `three`, `tailwindcss`, `@phosphor-icons/core` | MIT |
| Data validation | `zod` | MIT |
| Encoding, QR codes | `@scure/base`, `qrcode` | MIT |
| Build and test | `vite`, `vitest`, `esbuild`, `eslint` (MIT); `typescript`, `@playwright/test` (Apache-2.0) | as listed |
| Hosting | Vercel (`@vercel/node`) | Apache-2.0 |
| Fonts | Funnel Sans, Funnel Display, Instrument Serif, DM Mono (Google Fonts) | SIL OFL 1.1 |
| Word list for key fingerprints | BIP-39 English list, as shipped in `viem/accounts` | MIT |

</details>

## License

MIT, see [LICENSE](LICENSE).
