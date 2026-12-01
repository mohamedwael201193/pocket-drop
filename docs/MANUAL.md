# Pocket Drop manual

The long-form part of the [README](../README.md): how it works, every proof row, running it yourself, and the repository map. Diana testnet only (EVM chain id 9800). The labels LIVE, RECORDED, BUILDER-RUN and ILLUSTRATION mean the same as in the README.

## How it works

```mermaid
flowchart TB
  subgraph Browser["Browser (or the QoreX wallet)"]
    K["ML-DSA-87 key<br/>made in this tab"]
    APP["Pocket Drop app<br/>React + Vite"]
  end
  subgraph Vercel["Relayer (Vercel)"]
    API["Relayer API<br/>secp256k1 key<br/>pays gas only"]
    SIG["Isolated signer<br/>relayer ML-DSA-87 seed"]
  end
  subgraph Diana["QoreChain Diana testnet"]
    NATIVE["Cosmos layer<br/>checks both relay signatures<br/>pqc_hybrid_verify"]
    subgraph EVM["EVM 9800"]
      R["PocketRouter"]
      F["PocketFactory"]
      V["PocketVault clones<br/>(Pockets)"]
      D["PocketDrop / DropPool"]
      P["Precompiles<br/>pqcVerify 0x0A01<br/>pqcKeyStatus 0x0A02"]
    end
  end
  K -- signs intents --> APP
  APP -- signed intent --> API
  API -- policy-checked relay --> SIG
  API -- "hybrid MsgCrossVMCall<br/>(secp256k1 + ML-DSA-87)" --> NATIVE
  APP -. "relay it yourself:<br/>own EVM window, router only" .-> R
  NATIVE --> R
  R --> F --> V
  R --> D
  V -- every owner action --> P
  D -- bind and claim --> P
```

```mermaid
sequenceDiagram
  autonumber
  actor S as Sender
  participant SP as Sender's Pocket
  participant PD as PocketDrop
  participant C as Diana precompiles
  actor Rc as Recipient (new, no wallet)
  participant RP as Recipient's Pocket
  S->>SP: intent "create link", signed with ML-DSA-87 (relayed)
  SP->>C: pqcVerify(owner key, intent)
  SP->>PD: createDrop: escrow, drip, link public key
  S-->>Rc: link in any chat (the link key is after the #, never sent to a server)
  Rc->>Rc: browser makes an ML-DSA-87 key
  Rc->>PD: bind: the link key signs (recipient, payout Pocket, feeTo)
  PD->>C: pqcVerify(link key)
  PD-->>Rc: drip pays the key registration
  Rc->>C: register the key with proof of possession (MsgRegisterPQCKeyV2)
  Rc-->>S: 4 words of the key, read aloud or in chat
  S->>PD: confirm (Confirmed mode, the default)
  Rc->>PD: claim, signed with the recipient's registered key
  PD->>C: pqcKeyStatus (registered and proven) + pqcVerify
  PD->>RP: pays into the Pocket (deployed on first use)
  Rc->>RP: first spend: intent signed with ML-DSA-87
  RP->>C: pqcVerify, then daily limit, timelock above it
```

<details>
<summary><b>The parts, in more detail</b></summary>
<br>

- **Pocket** (`PocketVault`, cloned by `PocketFactory`). The owner is an address whose ML-DSA-87 key is registered with proof of possession; the key's hash is pinned at creation. Every owner action is an intent signed with that key over a QoreX-format message (`qorechain-msg-v1|qorechain-diana|0x<digest>`) that binds the chain, the Pocket, the action, the nonce and the deadline.
  - Spends are free up to a daily limit. Anything above it is queued behind a timelock and can be vetoed by the owner.
  - Guardians (up to 5) can freeze the Pocket, recover it by threshold (the owner can veto), or recover it unanimously (the old key cannot veto). On v5.2, finishing a recovery needs an ML-DSA-87 authorization from the owner, a guardian or the approved new owner, and never the old owner on the unanimous path.
  - ERC-1271 `isValidSignature` exposes the same check to other contracts. `PqGuard` lets any dApp require a post-quantum approval (example: `PqGuardedCounter`).
- **PocketRouter** relays signed intents and can deploy a Pocket on first use. Funds sent to a Pocket's address before it exists are kept.
- **PocketDrop** (send by link) and **DropPool** (one link, many claimers). The link key binds one recipient (`pqcVerify`). The claim needs the recipient's registered, proven key (`pqcKeyStatus`) and a signature from it (`pqcVerify`).
- **Relayer** (`backend/`, Vercel functions) pays gas and forwards intents as hybrid-signed `MsgCrossVMCall`s (secp256k1 + ML-DSA-87, both checked by the chain before the EVM runs). It cannot forge any intent. Its ML-DSA-87 half is signed by a separate deployment (`signer/`) that signs only policy-checked relays.
- **Confirmed by default.** A new link is Confirmed (Someone I know): the sender compares 4 words of the recipient's key before any money moves. Open (first to open it) is for small gifts and works like cash; above 0.5 QOR the app asks for an explicit OK before it makes one.
- **Relay it yourself.** `PocketRouter.relay` has no caller check, so the relayer is optional. When it is down or slow (or always, with the Advanced setting on `/pocket`), the user's own account opens a hybrid-signed EVM window scoped to the one router (about 9 minutes, 3 transactions) and submits the call it signed. Inside that window the classical key can only call the router, and the router only forwards calls whose authority is an ML-DSA-87 signature. The account pays its own fees (a link's drip covers it). The native window transaction goes through the app's key-less `/rpc` proxy because Diana's public REST and RPC send no CORS headers. Code: [`frontend/src/lib/selfRelay.ts`](../frontend/src/lib/selfRelay.ts).
- **Open in QoreX.** The claim and receive pages link to the same page in the QoreX app's dApp browser, using the `browse` link from the [QoreX dApp integration guide](https://docs.qorechain.io/qorex/dapp-integration). A claim link carries its link key in the `#` fragment, so it only gets the on-device `qorex://browse` form, never the `https://link.qore.network/browse` form, which would send the key to a web server. The QoreX hand-off has not yet been tried on a real phone.

Every `pqcVerify` and `pqcKeyStatus` call site, what it protects and its tests: [docs/AUDIT.md, section 5](AUDIT.md#5-post-quantum-design-every-pqcverify-and-pqckeystatus-call-site).

</details>

<details>
<summary><b>How Pocket Drop differs from a payment request or a bearer claim link</b></summary>
<br>

- **From a wallet-to-wallet payment request.** A payment request is signed by someone who already has a wallet and asks another wallet holder to pay. Pocket Drop goes the other way: the sender pushes money to someone who has no wallet, no key and no QOR yet. Opening the link creates their key and their Pocket, and the link's drip pays for the key registration.
- **From a bearer claim link.** Whoever holds a bearer link can take the money. A Pocket Drop link binds exactly one recipient key on chain. In Confirmed mode, the default, the money moves only after the sender has checked 4 words of that key, so someone who intercepts the link can bind it but cannot claim it (row 1 below). Open mode is the bearer case, and the app says so.
- **Where the money lands.** It lands in a Pocket, a smart account that only an ML-DSA-87 key can move, with a daily limit, a timelock above it, guardians and recovery, all enforced by the contract rather than by an app.

</details>

## Proof: every claim with its transaction

Rows 1 to 8 are the parts specific to this design: a link bound to one key, post-quantum authorized recovery, relaying without our server, and published classical keys. Rows 9 to 16 are the basic flows and refusals. Every hash below was re-read from Diana on 26 Nov 2026 (EVM receipts from `https://evm-testnet.qore.host`, Cosmos transactions from `https://api-testnet.qore.host`); every expected revert was replayed with `eth_call` and the custom error decoded. Hashes starting `0x` are EVM transactions; the others are Cosmos transactions, mostly hybrid-signed `MsgCrossVMCall` relays. Each router call opens on [`/check`](https://pocket-drop.vercel.app/check), which reads the transaction from the chain, decodes the call and re-runs each ML-DSA-87 check in your browser. The six plain Cosmos transactions (a bank transfer, key registrations, opening and closing an EVM window) are not router calls, so they link to the chain's REST record instead. (The public explorer at `explore.qore.network` opens on Mainnet and does not resolve EVM `0x` hashes; to look up a Cosmos hash there, pick **Testnet** in its header first.) All accounts are the builder's own test accounts. Gen = the contract generation the transaction ran on.

| # | Claim | Transactions on Diana | Result | Gen | Test |
|---|---|---|---|---|---|
| 1 | **Someone who intercepts a Confirmed link cannot take the money.** | create [`0x7ccd72da…`](https://pocket-drop.vercel.app/check/0x7ccd72da14ca3d974ae26b86b624823402c729b15548e5f05926923102a38e15) · interceptor binds its own key [`0x344f3f7e…`](https://pocket-drop.vercel.app/check/0x344f3f7e1ec5c78e120dd0e1ac60a9392a9423ca774b45b8bfd5c7e91c7a14be) · its claim [`0x2cfa0b93…`](https://pocket-drop.vercel.app/check/0x2cfa0b93ffbf082f4318c19a108e8a003cf329f33db4ef7002686c6880d6a235) · sender sees unknown words and cancels [`0xe643d8a5…`](https://pocket-drop.vercel.app/check/0xe643d8a584de98b670cce862153ed217d8fef8b26983d3393f3e9aa272b85410) · claim again [`0x4831b588…`](https://pocket-drop.vercel.app/check/0x4831b588679a73069059f1eb02dd2ba6e08a7d459d5a4403a32a89bf8cccb60c) | both claims reverted `InvalidState` (Bound, then Cancelled); the escrow went back to the sender | v5.2 | `test_confirmed_mode_cannot_claim_before_confirm` |
| 2 | **A copied bind cannot redirect the delivery fee.** | the signed bind resubmitted with `feeTo` changed [`0xf32d8ba7…`](https://pocket-drop.vercel.app/check/0xf32d8ba7bbbd0615f29a834a813717abadca7d591ecdbc3ce451bb8fa6535c57) | reverted `BadLinkSignature`, nothing paid | v5.2 | `test_v51_F1_frontrunner_cannot_take_the_relayer_fee` |
| 3 | **A recovery cannot be finished early, by an outsider, with a forged signature, or by the old owner.** | guardians propose [`0x7e6db471…`](https://pocket-drop.vercel.app/check/0x7e6db471fbd00387f0f95f1bffd219e0d212191382f94f01f1780c77bba60d43) · too early [`0x679e36b3…`](https://pocket-drop.vercel.app/check/0x679e36b3cb1990dfa503b1545f51fcb67b3ed5e5b88ad83dbde5458c6ae7974f) · outsider [`0xe44212b3…`](https://pocket-drop.vercel.app/check/0xe44212b3c8b5358323702b8b1a883227be5b365191ed091317b5c8dfa7e4cc93) · forged [`0x743e98ad…`](https://pocket-drop.vercel.app/check/0x743e98ad0171a74c9f896f1c2602259d55218d595c07b17ae4dd4544085a370e) · new owner finishes [`0x6c1e0a00…`](https://pocket-drop.vercel.app/check/0x6c1e0a0039e96b0911b8d884cb2c452297cfa0a00cf7287373802e571b1ec2a7) · unanimous proposal [`0xdfe5da62…`](https://pocket-drop.vercel.app/check/0xdfe5da6260c277e3a29d8d70fa4caa3531cc53f78a4b6756e7c590bd2b03fc2f) · old owner [`0x8eeb97cd…`](https://pocket-drop.vercel.app/check/0x8eeb97cd6d3a572f0b0508fb63c6d4fd72ae068b9243f5f2b77682b91ab26c72) · guardian finishes [`0x186e007b…`](https://pocket-drop.vercel.app/check/0x186e007b9fd53b434752910af85478e8a1bf83adf072591af43ea20838fdc46c) | refused with `TooEarly`, `NotAuthorized`, `BadSignature`, `NotAuthorized`; the new owner and a guardian finished it | v5.2 (lab) | `test_qcai52_f2_*` |
| 4 | **The relayer is optional: a user's own scoped EVM window can claim and spend.** | window to the router only [`858D6C83…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/858D6C836B683DF28DCA3694481888C2B9FD432BC1A8B8FB62301437D889C395) · own claim [`0xeb1c8529…`](https://pocket-drop.vercel.app/check/0xeb1c8529d6b8bd21a757a1a42b43ee692f17c14d2c7a84040ebac0d495e90190) · own first spend [`0xabcb6e92…`](https://pocket-drop.vercel.app/check/0xabcb6e924d5eebe5f7f38aa3e39cfbc23e40fb4b0e1c05f8d094d3cf806606c4) · window closed [`EF7A97BC…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EF7A97BCB4D48FFDDEC5A0A4DF3F41372318063DA505584FC6AE134107DA6168) | all succeeded; no Pocket Drop server involved ([evidence](../frontend/evidence/v4/e2e/self-relay-v52.json)) | v5.2 | `frontend/test/selfRelay.test.ts` |
| 5 | **Every relay carries a post-quantum signature that the chain checks.** | API relay of a lazy deploy + spend [`05EC11A2…`](https://pocket-drop.vercel.app/check/05EC11A2E777AA25D5AB156A467C1FEA288BFBDD3641612702DCF4AAABCE1379) ([check](https://pocket-drop.vercel.app/check/05EC11A2E777AA25D5AB156A467C1FEA288BFBDD3641612702DCF4AAABCE1379)) | `MsgCrossVMCall`, code 0, `pqc_hybrid_verify` verified; LIVE: [`/api/health`](https://pocket-drop-api.vercel.app/api/health) shows `relay.mode: hybrid`, `classicalPathOpen: false` | v5.2 | `backend/test/hybrid.test.ts` |
| 6 | **A published classical key cannot move a Pocket.** | attacker bot's spend on bait B1 [`FB826A14…`](https://pocket-drop.vercel.app/check/FB826A14E7E1A8A6271E9489E2BA12BF17075CC793479720F981594F758F00D3) ([check](https://pocket-drop.vercel.app/check/FB826A14E7E1A8A6271E9489E2BA12BF17075CC793479720F981594F758F00D3)) | refused (code 14, EVM revert); LIVE: [`/qday`](https://pocket-drop.vercel.app/qday) lists every refused attempt and the balances | v4 (on purpose) | `reverify.mjs` section 6 |
| 7 | **Guardians can freeze a Pocket whose key was stolen, and the thief's spend fails.** | freeze [`0xa0042ee4…`](https://pocket-drop.vercel.app/check/0xa0042ee4b44a67f65342c8f99aa117229af5d24ca38301dd03b32261b49956cf) · thief's spend [`0xd4ca2455…`](https://pocket-drop.vercel.app/check/0xd4ca2455271a6a0a2f16862632dda34da026789985089753ecab209fdd86f416) · on v5.2 lab, from the app: 2 of 3 guardians freeze [`C86E7C5B…`](https://pocket-drop.vercel.app/check/C86E7C5BC739DBEE0193609ED56334E314A7511C272F3A0ABE4C9B23C1EAAA8C) | freeze succeeded; the spend reverted `Frozen` | v4, v5.2 | `test_stolen_key_scenario_end_to_end` |
| 8 | **A link gets a new account to its first post-quantum spend; a direct transfer does not.** | path A, first account: claim [`8A734F26…`](https://pocket-drop.vercel.app/check/8A734F26BD4EAC2CDE6FF79C4508F15FD682FB460AF301C64C67DAED05AD6BA9), first spend [`E8B929D0…`](https://pocket-drop.vercel.app/check/E8B929D0C565AF970EAD9E3EB97DDE583BA8EA39B056D6788003EB5C4F2138F9) · path B, first account: direct transfer [`06D1D079…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/06D1D079323B6C42A59E770A9CAF45A92752F3D6F793E4EC6E70B25941590880) | 5 of 5 link accounts spent (median 17 s); 0 of 5 direct-transfer accounts could (refused before broadcast: no registered post-quantum key, classical fallback off). All 10 rows: [docs/DELTA_RUN.md](DELTA_RUN.md) | v5 | `node scripts/delta-verify.mjs` |
| 9 | **The full send and claim works in the app.** | create [`9B1FC3F6…`](https://pocket-drop.vercel.app/check/9B1FC3F69B392D5609F9E035028A49DCDB82590C18AED68086D83A48AEB6616D) · bind [`1FF809EA…`](https://pocket-drop.vercel.app/check/1FF809EA05C6E1B8348B88AD4B52668056818640111A493EE3137D27BBE2C93A) · key registration [`BDA996B8…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/BDA996B859FC2DB6316AA18CB61B90BD58413B655265509FBB5F5752F8BA7E26) · confirm [`E1A4ED9B…`](https://pocket-drop.vercel.app/check/E1A4ED9B80640E19A36DADF6DEEF93F8A3BCFEB3D383AAE3F87ED544E0654C30) · claim [`C2C4D1B9…`](https://pocket-drop.vercel.app/check/C2C4D1B9CC05D969E3AB3AAC77FA807FE97FD2827753F4189BE23E3EDF194124) | all succeeded; link `s7` Claimed, 0.1 QOR in the recipient's Pocket ([evidence](../frontend/evidence/v4/e2e/chromium-390-a-confirmed.json), screenshots above) | v5.2 | `frontend/e2e/recipient.spec.ts` |
| 10 | **Send and claim from a script, with the recipient's own key.** | deploy a Pocket + create a link [`0x94ffb825…`](https://pocket-drop.vercel.app/check/0x94ffb825b164747f4c8f7e055b167d5d25bb9da87f238b19a7ae652adab85878) · bind [`0xbb47f306…`](https://pocket-drop.vercel.app/check/0xbb47f306576e12c1d5d60d7a5cc2a8440b7f9151f66b96a799d056f82e209333) · key registration [`7221227E…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/7221227E920C982CA3828C388BE036369FA3BF01822EDA432023D8498B1EA75F) · claim [`0x689a5e37…`](https://pocket-drop.vercel.app/check/0x689a5e37c5121650d517a99f1e9376139675a690b6ca311ca4d36648328acff4) | all succeeded | v5.2 | `node contracts-v4/script/smoke-v52.mjs` |
| 11 | **One link, many claimers.** | host a pool [`0xa6c056ac…`](https://pocket-drop.vercel.app/check/0xa6c056acce11f4f198762033d40d7b9bab4a62f69f64c1cfc082cd468e43d1b0) · take a slot [`0x6bbe38fb…`](https://pocket-drop.vercel.app/check/0x6bbe38fbec3afbb52f74a88afffbf97ce4075fdb596a49d4ceacc71bcd1e052c) · close and refund [`0x2c73c3cf…`](https://pocket-drop.vercel.app/check/0x2c73c3cfee7202ec0ac60daf4857deb1df29b23ce9aee7f8baefc4143a520cad) | all succeeded | v5.2 | `test_pool_*` |
| 12 | **A wrong post-quantum key cannot spend a Pocket.** | [`0x312c0fe1…`](https://pocket-drop.vercel.app/check/0x312c0fe1ecfe1a0159618152ade48639139671adbda5336b4132d06f2a830dcb) | reverted `BadSignature` | v4 | `test_wrong_key_wrong_prefix_raw_digest_are_rejected` |
| 13 | **A replayed intent fails.** | [`0x54d99c1e…`](https://pocket-drop.vercel.app/check/0x54d99c1e8b04744df5a0360a5dd7b0a02b3066d7f39794a5af97f90ba6957fec) | reverted `BadSignature` (the nonce moved, so the signature no longer matches) | v4 | `test_replayed_intent_reverts` |
| 14 | **A claim needs a registered key with proof of possession.** | [`0x4664a69a…`](https://pocket-drop.vercel.app/check/0x4664a69a207575641d38bcf3af724d9f81753c275dd8312c2a66fb3b18be5b5b) | reverted `PossessionNotProven` | v4 | `test_claim_key_requirements` |
| 15 | **A mempool thief cannot swap the recipient.** | [`0xf72a9a09…`](https://pocket-drop.vercel.app/check/0xf72a9a098d5ea3708302968a6caa712b04e3982870d2c7e34e37c28381996318) | reverted `BadLinkSignature` | v4 | `test_bind_rejects` |
| 16 | **A QoreX wallet signature can spend a Pocket.** | [`0xf98daf5e…`](https://pocket-drop.vercel.app/check/0xf98daf5ec7aecb3b82666c25ce10704f251e54460e066a6bc3733a6635286d1a) | succeeded ([evidence](../frontend/evidence/v4/e2e/qorex-wallet-intent-2026-11-20.json)) | v4 | `frontend/test/qorex.test.ts` |

<details>
<summary><b>Older rows (v5, v5.1) and where every other hash lives</b></summary>
<br>

| Claim | Transactions | Result | Gen |
|---|---|---|---|
| Interceptor on a Confirmed link, run through the public API | interceptor binds [`D509C601…`](https://pocket-drop.vercel.app/check/D509C6017E5D05405F5DE55295A15F3DA59A6E598317C5743305A6858CCC1A37) · its own claim [`0xe83979b1…`](https://pocket-drop.vercel.app/check/0xe83979b1c34beac28df888c20bb732b9f58b897d448c46d0dd091f318bf439a9) · cancel [`B4CA6735…`](https://pocket-drop.vercel.app/check/B4CA6735A5ABFEA17804B0CD1A7EB2285E59F26D7AEFFD16E8336B7009CA128F) · claim again [`0xd06dc5d4…`](https://pocket-drop.vercel.app/check/0xd06dc5d49bab8e5d508783a6703af5cd12486513ca1889b4391ac4852198de53) | the API refused to relay the claim (422, nothing sent); both on-chain claims reverted `InvalidState` | v5 |
| Relay it yourself | window [`A6C998D7…`](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/A6C998D75F07A78F260EB64CC6AB597D30A842599265D5D8627F514E5ED663FD) · claim [`0xb7941d40…`](https://pocket-drop.vercel.app/check/0xb7941d40569f7e45217980137a3120c7690bdb0c4aa17e9d2df150c718fd2663) · spend [`0x3abed0a3…`](https://pocket-drop.vercel.app/check/0x3abed0a3672504bf026a2e104e03ce917c4c2ddcfe2735430096d92ea88403b6) | all succeeded | v5 |
| A copied bind cannot take the delivery fee | [`0x6700c859…`](https://pocket-drop.vercel.app/check/0x6700c859853889b3d060aa3833df7f03b7b7334eef86d8ff182502fab17feae8) | reverted `BadLinkSignature` | v5.1 |
| Hybrid relay (earlier) | [`04AA1783…`](https://pocket-drop.vercel.app/check/04AA17839F57179DA8EC58454F1CD1CEBDDA4D883C86376B4CD92720AF56D445) | `MsgCrossVMCall`, code 0 | v4 |

The rest of the recorded hashes (402 EVM and 202 Cosmos transactions) are in [`contracts-v4/LIVE_RESULTS.md`](../contracts-v4/LIVE_RESULTS.md), [`contracts-v4/deployments/diana.json`](../contracts-v4/deployments/diana.json), [`docs/V5_2.md`](V5_2.md), [`docs/DELTA_RUN.md`](DELTA_RUN.md) and [`frontend/evidence/`](../frontend/evidence/), and `node frontend/scripts/reverify.mjs` re-checks all of them.

</details>

## Run it yourself

You need Node 20 or later, git and [Foundry](https://book.getfoundry.sh/getting-started/installation). Nothing in this section spends QOR or needs a key.

```bash
git clone https://github.com/mohamedwael201193/pocket-drop.git
cd pocket-drop
```

**Contracts** (`contracts-v4/`, Solidity 0.8.28, `forge-std` is vendored in `lib/`):

```bash
cd contracts-v4
forge test                                  # 241 tests: unit, fuzz, invariant, regressions
npm ci                                      # the two ML-DSA-87 implementations used through vm.ffi
FOUNDRY_PROFILE=realcrypto forge test       # 26 tests with real ML-DSA-87 signatures
./script/ffi/mutation-check.sh              # swaps in an accept-all verifier: 19 of the 26 must fail
FOUNDRY_PROFILE=live forge test             # 31 tests against the Diana precompiles (eth_call and a fork, read-only)
node script/export-abi.mjs --check          # the committed ABIs match the build
cd ..
```

**Relayer API** (`backend/`) and **app** (`frontend/`) unit tests:

```bash
(cd backend && npm ci && npm run typecheck && npm test)     # 224 passed, 9 skipped (they need a deployed API)
(cd frontend && npm ci && npm run typecheck && npm run lint && npm test)   # 273 passed
```

A few of the 273 frontend tests and the `live` Foundry profile read Diana and the public API, so they need a network connection; behind a flaky connection they fail with a fetch or TLS error, not an assertion about the code. CI runs all of them on every push.

**Run the app locally** against the public API and Diana. No `.env` is needed: the defaults in [`frontend/src/lib/config.ts`](../frontend/src/lib/config.ts) point at the live API and RPC. To override them, copy [`frontend/.env.example`](../frontend/.env.example) to `frontend/.env.local`.

```bash
cd frontend && npm run dev                  # http://localhost:5173
npm run build && npm run preview            # production build on http://localhost:4173
```

<details>
<summary><b>Deploy your own (spends testnet QOR)</b></summary>
<br>

We did not re-run these for this README, because they spend testnet QOR.

- **Contracts.** `node contracts-v4/script/deploy-v52.mjs --estimate` prints the gas and QOR estimate without sending anything; `node contracts-v4/script/deploy-v52.mjs` deploys what is missing and records it in `contracts-v4/deployments/diana.json`; `--check` compares the on-chain code with your build. All three read the deployer file first. The deployer is a Diana account with QOR and a registered ML-DSA-87 key. The script reads it from the JSON file named by `QORE_SECRET_FILE`, under `deployer` (`secp256k1PrivateKey` as 0x hex, `pqcSecret` as hex), and never prints it. Diana needs a hybrid-signed EVM window before an account can send EVM transactions; the script opens one (40 transactions) when fewer than 20 are left, for a fixed 0.1 QOR Cosmos fee.
- **Relayer API.** `backend/` deploys to Vercel as-is (`backend/vercel.json`). It needs at least `RELAYER_SECP_KEY`, the signer variables `PQ_SIGNER_URL` and `PQ_SIGNER_HMAC`, and `RELAY_MODE=hybrid`; the full list is in [`backend/README.md`](../backend/README.md#environment-variables). The isolated ML-DSA-87 signer is [`signer/`](../signer/README.md).
- **App.** `frontend/` deploys to Vercel as a static Vite build. Set `VITE_API_BASE` to your API.

</details>

## Repository map

| Path | What |
|---|---|
| [`contracts-v4/`](../contracts-v4/) | The contracts (v4 layout, now at v5.2): `src/`, Foundry tests (`test/`, `test-real/`, `test-live/`), deploy and smoke scripts, [LIVE_RESULTS.md](../contracts-v4/LIVE_RESULTS.md), [KNOWN_ISSUES.md](../contracts-v4/KNOWN_ISSUES.md), [SECURITY.md](../contracts-v4/SECURITY.md), [COVERAGE.md](../contracts-v4/COVERAGE.md) |
| [`backend/`](../backend/) | Relayer API on Vercel: bind, claim, route, sponsor, stats, health, qday, key-less RPC and REST proxies |
| [`signer/`](../signer/) | The isolated ML-DSA-87 signer for relays |
| [`frontend/`](../frontend/) | The app (React, Vite, TypeScript), unit tests, Playwright specs, evidence, `scripts/reverify.mjs` |
| [`scripts/`](../scripts/) | The measured delta: `delta-run.mjs` (spends QOR) and `delta-verify.mjs` (read-only) |
| [`docs/`]() | [AUDIT.md](AUDIT.md), [THREAT_MODEL.md](THREAT_MODEL.md), [DEPLOYMENTS.md](DEPLOYMENTS.md), [V5_2.md](V5_2.md), [DELTA_RUN.md](DELTA_RUN.md), [PRECOMPILE_CONFORMANCE.md](PRECOMPILE_CONFORMANCE.md), [qday/FEASIBILITY.md](qday/FEASIBILITY.md), [cbom/](cbom/README.md), [audit/](audit/), [readme/](readme/ASSETS.md) |
| [`contracts/`](../contracts/) | Legacy v3 PocketDrop contract and its results |
| [`tools/`](../tools/) | QoreSeal key helper |
| [`SPEC.md`](../SPEC.md), [`AI_USAGE.md`](../AI_USAGE.md), [`llms.txt`](../llms.txt) | The product spec; how AI assistance was used; a plain-text map of the repo |

