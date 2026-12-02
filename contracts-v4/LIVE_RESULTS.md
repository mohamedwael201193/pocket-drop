# Live results (QoreChain Diana testnet, EVM chain id 9800)

Redeployed vault (guardian freeze + unanimous recovery). PROD (24 h timelock / 48 h recovery / 72 h freeze / 72 h unanimous recovery): router `0xb0d8fd2379e06ed5d48371b41baa6dd0a31cf209`, factory `0x74b604e8f1bb729a6e43dcd893f01747688e3e8f`, vault implementation `0x899b289ef60444ac74d82dea5cacc6637a2a29c3`, drop `0xbc13b9ee91f31ed56932abdb796693515c351f00`, pool `0xaa981588e5430e3db9a789a3754e108cc01e3d00`. LAB (60 s timelock and recovery, 120 s freeze, 180 s unanimous recovery): router `0x0b4ee3c8a7a63716c5700b2711ad57a461b7ac2d`, factory `0x864cf0278a24c1b27d1ac66c883c3e74ff8d5a0c`, vault implementation `0xd017f09992c4c0f27f2d504ba42fe7d3bf578d96`, drop `0x42da108a4e8bf5d152600b470f1abd28debdee59`, pool `0x1858193617bc2f2e2570a137320e1a1cb3a7ce5b`. The earlier vault / factory / router are listed under `superseded` in deployments/diana.json; the results of that first deployment are in git history.

Every row with a hash is a mined transaction. "reverted" rows are attacks: each was decoded with eth_call first, then mined with an explicit gas limit so the revert is on chain. Rows marked "refused" are transactions the chain refuses to BROADCAST (the relayer EVM window lists only the two routers and PocketDrop v3), so they have no hash by design.

## Part 1. Money flows on the redeployed vault (PROD instance): counterfactual Pocket, spend, 24 h timelock, drops, pool, attacks
This is test/live/run.mjs. It was run twice against the new deployment; both stopped at a gas-money limit of the test harness (the deployer, then the relayer, ran out of testnet QOR; both were topped up), not at a contract failure. The table is the first attempt, which ran every prod step (sections 1 to 6) successfully; the lab sections of that script (queued spend + veto, threshold recovery + owner veto) are re-run in Part 2, sections C/D. The second attempt (32 txs, a repeat of the first steps) and the superseded deployment's complete run are kept in deployments/diana.json under priorRuns. The end-of-run refunds of short-expiry attack links and the PqGuard counter example were not repeated (they do not touch the changed vault code).

| step | status | outcome / custom error | tx |
|---|---|---|---|
| fund sender-owner 0.12 QOR (for its PQ registration fee) | success | funded | [0x26a7fd1585...](https://pocket-drop.vercel.app/check/0x26a7fd1585bd4d990da79d6bce7233d15d850d13209078e1afde1f678f0d0a06) |
| sender-owner S registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [D206279A16F2...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/D206279A16F260F52EE960D7BFC5A3E98E6B78B0A4CBCD2196792DEAAFD3C754) |
| fund attacker-B (second person, own proven key) 0.12 QOR (for its PQ registration fee) | success | funded | [0xa547db1c83...](https://pocket-drop.vercel.app/check/0xa547db1c833ceedfce24d7625aa2954166879fff3e2b7e6225e82da47b9371eb) |
| attacker B registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [181B124ED317...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/181B124ED3175EE03CBEC964AB6A546A7454D2D0298E1F38E66F67900CF9C995) |
| fund pool-claimer-1 0.12 QOR (for its PQ registration fee) | success | funded | [0xdc6db2891a...](https://pocket-drop.vercel.app/check/0xdc6db2891ad24c2ca217c340c7f699e3ff462da460aad7a62737fb8a03cd3444) |
| pool claimer C1 registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [BCD7C063A2B7...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/BCD7C063A2B72311FB2A20C0E6ACA416032319E5F4356C4F5FE6A1E9BE0A766B) |
| fund pool-claimer-2 0.12 QOR (for its PQ registration fee) | success | funded | [0x31906d1ac5...](https://pocket-drop.vercel.app/check/0x31906d1ac558bb613f2fecb39e8ae7cf0f7c2604964b5b90d8ffc1ff0f673a67) |
| pool claimer C2 registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [399FE88AD713...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/399FE88AD71372D0051C892EE655A56046D4B1B142D38A5A869E2CE4802BB5CE) |
| S1 plain QOR send to the Pocket address BEFORE it exists (counterfactual funding) | success | address 0xe7eBB8dBD9fea7a84160dFd41688a4C5dD42E8e8 has no code, balance 1.5 QOR | [0x235d054a1d...](https://pocket-drop.vercel.app/check/0x235d054a1dbc2941feaaa9d594e2ee0b888717b1be900537c7bd09105e04df91) |
| S2 lazy deploy + first intent through PocketRouter(prod): deploys the Pocket, then spends 0.05 QOR (ML-DSA signature checked by pqcVerify) | success | Pocket deployed and spent | [0x9c21d3cae7...](https://pocket-drop.vercel.app/check/0x9c21d3cae77ef1ae9af98e0d560036982e50a8e2b9d7ff9c0ec762d84e229cf4) |
| check: JS intent digest == PocketVault.intentDigest (on-chain view) | info | 0x3f2249e77549a989645126667584eee6564c5ad7f15dea48e494613e678b9697 | none (not mined) |
| ATTACK replayed intent (same signed spend submitted again) | reverted | BadSignature | [0x54d99c1e8b...](https://pocket-drop.vercel.app/check/0x54d99c1e8b04744df5a0360a5dd7b0a02b3066d7f39794a5af97f90ba6957fec) |
| ATTACK vault spend signed by a wrong (but PoP-proven) key | reverted | BadSignature | [0x312c0fe1ec...](https://pocket-drop.vercel.app/check/0x312c0fe1ecfe1a0159618152ade48639139671adbda5336b4132d06f2a830dcb) |
| ATTACK router targeting a non-Pocket address | reverted | NotAllowed | [0x27e7f6f5ef...](https://pocket-drop.vercel.app/check/0x27e7f6f5ef8d752b9b90fc7faa38328bc274636ef63a71d5ef77ba3341a5a06a) |
| ATTACK relayer sends a tx to an off-list target (PocketDrop v4 (prod)): refused by the CHAIN at broadcast (never mined, no hash) | refused | failed to broadcast transaction: the EVM authorisation window for qor17mn0ktfnhmesgd5zvk8zk60n5tuxzmxdc8ymnl does not admit this transaction: the window does not list 0xbc13b9EE91f31eD56932abDb796693515C351f00 as an allowed recipient: EVM authorisation window exhausted: EVM authorisation window exhausted [cosmossdk.io/errors@v1.0.2/errors.go:77] | none (not mined) |
| ATTACK relayer sends a tx to an off-list target (a Pocket directly): refused by the CHAIN at broadcast (never mined, no hash) | refused | failed to broadcast transaction: the EVM authorisation window for qor17mn0ktfnhmesgd5zvk8zk60n5tuxzmxdc8ymnl does not admit this transaction: the window does not list 0xe7eBB8dBD9fea7a84160dFd41688a4C5dD42E8e8 as an allowed recipient: EVM authorisation window exhausted: EVM authorisation window exhausted [cosmossdk.io/errors@v1.0.2/errors.go:77] | none (not mined) |
| T1 spend of 2.5 QOR (> 2 QOR daily limit): queued, NOT paid, 24 h timelock | success | queued id 1 | [0x93c9d74349...](https://pocket-drop.vercel.app/check/0x93c9d7434943adf2993be31a87bc6fac1ad11b123f87a9fe226fc6998930b1fc) |
| check: queued entry | info | to=0x392f50b1955a827458A320205e19acf7C664f116 amount=2.5 unlockAt=1795202851 (now+86398s) | none (not mined) |
| ATTACK above-limit spend executed before the 24 h timelock ends | reverted | TooEarly | [0x48ab50d894...](https://pocket-drop.vercel.app/check/0x48ab50d8946248abd715a727727e90b266a6534931f0216b1d3a8c2305288e68) |
| T2 owner vetoes the queued spend (ML-DSA intent) | success | vetoed | [0xf40199c3ae...](https://pocket-drop.vercel.app/check/0xf40199c3ae67bfd2b4503a390bd4225a1356c09fbd7065d0ce5ab3a7800e2b20) |
| D1 sender Pocket creates a Confirmed drop (0.3 QOR + 0.1 drip + 0.02 relayer fee) by intent | success | link created | [0x0a53e7d969...](https://pocket-drop.vercel.app/check/0x0a53e7d9694a3e26f4c59ff5bcad14dd3d2069c8ce6b895c21808d693821ba09) |
| ATTACK 1 mempool thief swaps recipient/payTo in a signed bind (v3 attack 1) | reverted | BadLinkSignature | [0xf72a9a098d...](https://pocket-drop.vercel.app/check/0xf72a9a098d5ea3708302968a6caa712b04e3982870d2c7e34e37c28381996318) |
| D2 relayer binds R (recipient account R, payout Pocket PR). Drip lands in R, relayerFee reaches the relayer through the router sweep | success | bound | [0x4537c7ea3f...](https://pocket-drop.vercel.app/check/0x4537c7ea3f667cbedb3b6a84ceb172d0f93b406e74874f498ab68317c090f5b3) |
| newcomer R (fee paid from the drip, R started with 0 QOR) registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [D98528C61DAC...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/D98528C61DACD8A81B7EBE87450A603F2979819A84C3877647F5B8DA232A3D2D) |
| ATTACK sender confirms a recipient key it never checked (RecipientChanged) | reverted | RecipientChanged | [0xafa21c667d...](https://pocket-drop.vercel.app/check/0xafa21c667dcbe7d7d03efb5d157d049658053ab7d05b86e64142f80d80f64d57) |
| D3 sender confirms the recipient key fingerprint in ONE intent (no second device) | success | confirmed | [0x13a2b59a1b...](https://pocket-drop.vercel.app/check/0x13a2b59a1bc71b37a93b112423efbd89b78ee2e681e72f92d4043454f58e8822) |
| ATTACK 5 a second person (B, own proven key) claims the Confirmed link | reverted | BadRecipientSignature | [0x716a2b6108...](https://pocket-drop.vercel.app/check/0x716a2b61088a1c1a84100c9e3c686122f8da6192b5feebd8f2eebfb6b5300054) |
| ATTACK 2 claim signed by a key other than the registered one | reverted | BadRecipientSignature | [0x8e009ab9e9...](https://pocket-drop.vercel.app/check/0x8e009ab9e9d858f8bf8904ba55e12434246232d2a56b33392e2db9074cdd8a73) |
| ATTACK 6 sender cancels after confirming (v3 attack 6) | reverted | InvalidState | [0x91292d57a6...](https://pocket-drop.vercel.app/check/0x91292d57a67be38e79afec1cf23c21b0282a757a7116d64402ab70bfbfb25edc) |
| D4 relayer claims with the recipient signature: 0.3 QOR lands in the recipient POCKET | success | amount paid to the Pocket | [0x94d872a4b9...](https://pocket-drop.vercel.app/check/0x94d872a4b94ed9307bd29933161027891ca48e5b6d81602b0028a6b9c038a275) |
| check: recipient Pocket got the money while still undeployed | info | 0x10B0ac40a1f6Ae5dE5DDd4393086504e91A0b2cB balance 0.3 QOR, code none, link state Claimed | none (not mined) |
| D5 claim of an already claimed link | reverted | InvalidState | [0x0b9f7899ec...](https://pocket-drop.vercel.app/check/0x0b9f7899ec28520268bef6f0e86b2ebb737feea1936fedd12fde525498b443bb) |
| D6 recipient first action: lazy-deploys its own Pocket through the router and spends 0.05 QOR from it | success | Pocket deployed, spend ok | [0xefeca9d922...](https://pocket-drop.vercel.app/check/0xefeca9d922a1acbb37a41d286e996ce85e9b7e3ee31fcb38973003e04394431c) |
| A3a create Open link (0.1 QOR, expiry +240 s) | success | link created | [0x2fc043a6c7...](https://pocket-drop.vercel.app/check/0x2fc043a6c7f35390dadc71a19caf22ad0047747be6cc7b691223b1e494441757) |
| A3b bind to the main test wallet (legacy key, possessionProven=false) with payout Pocket PS | success | bound | [0xdf871411da...](https://pocket-drop.vercel.app/check/0xdf871411daf88c4605cc497c53b155ad5e0207f13b72fe1edcfcbefda5cf29f9) |
| check: main wallet key status | info | registered=true possessionProven=false | none (not mined) |
| ATTACK 3 claim into an account whose key has possessionProven=false (v3 attack 3) | reverted | PossessionNotProven | [0x4664a69a20...](https://pocket-drop.vercel.app/check/0x4664a69a207575641d38bcf3af724d9f81753c275dd8312c2a66fb3b18be5b5b) |
| A4a create Open link (0.1 QOR, expiry +240 s) | success | link created | [0xcc007068cb...](https://pocket-drop.vercel.app/check/0xcc007068cb2cc6f0b0bfb1a2ae9c4cac194acb03267c7973e7a710450dd38c51) |
| A4b bind to an account that has no PQ key | success | bound | [0x47dac26cfd...](https://pocket-drop.vercel.app/check/0x47dac26cfde89c5dda83f11610881535ad60b4360e23fe07a458086c34a2a36c) |
| ATTACK 4 claim into an account with no PQ key (v3 attack 4) | reverted | NotRegistered | [0x634daabad6...](https://pocket-drop.vercel.app/check/0x634daabad61a5506cee38d3d7e262a9fd83d901e39445fd1eb07ce87a2073e26) |
| P1 sender Pocket hosts a Drop Pool (3 slots x 0.05 QOR) by intent | success | pool created | [0xa6a039a650...](https://pocket-drop.vercel.app/check/0xa6a039a6509db78cb0aa5cabc090a64478943bcef3bdaf070ae3e6024177fd80) |
| P2 claimer C1 claims slot 1 (distinct PoP account; link-key sig + own sig); 0.05 QOR into C1's counterfactual Pocket | success | slot paid | [0x449b567f89...](https://pocket-drop.vercel.app/check/0x449b567f89574d48846c427858a79449d9c00c3da3adcea0ff59753b0cc8fe95) |
| P3 claimer C2 claims slot 2 | success | slot paid | [0x5d26d1a20c...](https://pocket-drop.vercel.app/check/0x5d26d1a20cf1fcc5d15bcdf4ce1616010f071a804a0ba841e47884155c8af9ba) |
| ATTACK pool slot claimed twice by one account (C1 again) | reverted | AlreadyClaimed | [0xbd41b8f683...](https://pocket-drop.vercel.app/check/0xbd41b8f68324eea98b5b3eff0de604037641c1a71c6ec2764991d2025833716c) |
| check: pool claimers are accounts, not people | info | taken=2 of 3; main wallet possessionProven=false cannot claim | none (not mined) |
| P4 host Pocket closes the pool: the unclaimed slot returns to the Pocket | success | refunded | [0x84b270879a...](https://pocket-drop.vercel.app/check/0x84b270879a65a9a587b778e765545bb3af01e0f886a4365c0408483f4b03cdfb) |
| LEGACY RESCUE main test wallet (possessionProven=false) sends 0.05 QOR into a Pocket | success | Pocket 0xe7eBB8dBD9fea7a84160dFd41688a4C5dD42E8e8 (qor1ul4m3k7el6n6sstqml2pdz9ychw5968gv2j6r2) balance +0.05 QOR; the Pocket's owner is PoP-proven, the sender is not | [58057D726F5D...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/58057D726F5D1C72982005E3471F6E3F8439F9ED61B9B5BFEA335E958841DAFA) |
| fund lab-owner 0.12 QOR (for its PQ registration fee) | success | funded | [0x3158a31d99...](https://pocket-drop.vercel.app/check/0x3158a31d99fc1b1dce95aff7fa9370a7778e40be15607fdb9a94965bb486e5f4) |
| lab owner registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [1D2DF5219442...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/1D2DF52194423963A998ABFE8331860AA2DEBEDAFC3F6039E605CA189B9BBED6) |
| fund guardian-1 0.12 QOR (for its PQ registration fee) | success | funded | [0x14dd6a54a1...](https://pocket-drop.vercel.app/check/0x14dd6a54a1e798ff99f506902d33b628aa62202e0f54f45f761fdf0e4bc54238) |
| guardian G1 registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [B3F18DC0BFC9...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/B3F18DC0BFC962CEADF04DDCD626D415B42DA78F92D9A14A36C82B80A98A84A2) |
| fund guardian-2 0.12 QOR (for its PQ registration fee) | success | funded | [0x891909913b...](https://pocket-drop.vercel.app/check/0x891909913b52818a514b4932a1484b74251d193a1e387be19b86544dd874d77a) |
| guardian G2 registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [A90ED3D2F544...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/A90ED3D2F544B1FE12EB328CA2D422A3B4465E43D0B6F9DA17546DA46C604941) |
| fund guardian-3 0.12 QOR (for its PQ registration fee) | success | funded | [0x3aa257a424...](https://pocket-drop.vercel.app/check/0x3aa257a424873bafa81bdcfb5ce06974619de3d810f6440d0706eb4822d660d0) |
| guardian G3 registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [391A57F12019...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/391A57F120190FA4909364A4829591ECD1C872112567D9CEE8A4413BF1B887C4) |
| fund new-owner-after-recovery 0.12 QOR (for its PQ registration fee) | success | funded | [0x2eb974d51f...](https://pocket-drop.vercel.app/check/0x2eb974d51f694204b78ae3fa35bd540cc4b25bf5959cbd52b893e21f641c86dd) |
| new owner N registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [ACF869C30A16...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/ACF869C30A1623A33F3F06CD994548BC37C85DAA3CA74A56D9038C5091B8818A) |

## Guardian freeze and unanimous recovery (stolen-key scenarios, LAB)

Lab instance of the redeployed vault (freeze 120 s, unanimous recovery 180 s, timelock 60 s), router `0x0b4ee3c8a7a63716c5700b2711ad57a461b7ac2d`, factory `0x864cf0278a24c1b27d1ac66c883c3e74ff8d5a0c`, vault implementation `0xd017f09992c4c0f27f2d504ba42fe7d3bf578d96`. A = stolen key (thief holds the owner key; guardians freeze, then replace the owner unanimously, the thief cannot veto). B = a freeze that expires on its own, plus the cap on repeated freezes. C/D = queued spend + veto and threshold recovery + owner veto on the new vault. Spend, drop create -> claim and the pool flows on the new deployment are in the table above. All txs below were mined on Diana testnet; "reverted" rows were decoded with eth_call first, then mined with an explicit gas limit.

| step | status | outcome / custom error | tx |
|---|---|---|---|
| fund freeze-demo-thief (holds the stolen owner key) 0.12 QOR (for its PQ registration fee) | success | funded | [0xa5dbfbb7f2...](https://pocket-drop.vercel.app/check/0xa5dbfbb7f24ea76ff58f4d61cc3f4a9c5bfcd68431652ac55069dc56d26a74f9) |
| freeze-demo-thief (holds the stolen owner key) registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [7F2938B17D6F...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/7F2938B17D6F5FF16DFFC998FECC1C81D96F23C07C2C40509B5BD05F70EC24BD) |
| fund freeze-demo-new-owner 0.12 QOR (for its PQ registration fee) | success | funded | [0x6707f7c310...](https://pocket-drop.vercel.app/check/0x6707f7c31036edb0dac887a3d26c1a3579622cef71f2062fbb71267dcdc72f29) |
| freeze-demo-new-owner registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [8E2CF1E6D1B0...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/8E2CF1E6D1B091FD49941A2AA39593B5429B906B285427CD9CECF293E4E9EBAE) |
| fund freeze-demo-expiry-owner 0.12 QOR (for its PQ registration fee) | success | funded | [0x479b48455c...](https://pocket-drop.vercel.app/check/0x479b48455cf147faae86d3043a1c8b6b702ba21112bb77827e6973946deaffe2) |
| freeze-demo-expiry-owner registers its ML-DSA-87 key with proof of possession | success | possessionProven=true | [64BD34135878...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/64BD34135878C1804AFD8565C8043B92E70C160E3D4622E895A9D0AA35805F97) |
| check: lab FREEZE_PERIOD / UNANIMOUS_RECOVERY_DELAY read from the deployed implementation | info | FREEZE_PERIOD=120s UNANIMOUS_RECOVERY_DELAY=180s | none (not mined) |
| A0 fund the counterfactual Pocket 0.7 QOR (owner key = the key the thief will steal) | success | 0x945c44207bfe05dc7e3f63FF7e77ddA590351643 | [0xa642e0cbe3...](https://pocket-drop.vercel.app/check/0xa642e0cbe33923ff52157988c6f2c57223c95bb20a8ce9b2f64bd4beaa2f6e7e) |
| A1 THIEF (holds the owner key) spends 0.15 QOR of the 0.2 QOR daily limit BEFORE any freeze: the residual risk | success | paid (within daily limit) | [0x71acb1e4a9...](https://pocket-drop.vercel.app/check/0x71acb1e4a98dd482061d544ad480b4f4274b9fdb0e655b56ed7f0a1fe00487ec) |
| A2 THIEF queues a 0.5 QOR spend (above the remaining allowance, 60 s timelock) | success | queued id 1 | [0xee2583d423...](https://pocket-drop.vercel.app/check/0xee2583d4230fb6a0d46b6eaf9c1df32a4ec11c91b89cb4ac822360a53335d4e5) |
| A3 GUARDIAN FREEZE: guardians G1 + G2 sign (threshold 2 of 3), the Pocket is frozen for FREEZE_PERIOD | success | frozen | [0xa0042ee4b4...](https://pocket-drop.vercel.app/check/0xa0042ee4b44a67f65342c8f99aa117229af5d24ca38301dd03b32261b49956cf) |
| check: frozen() / frozenUntil after the freeze | info | frozen=true frozenUntil=1795117063 (now+120s) | none (not mined) |
| A4 ATTACK thief spend 0.01 QOR (genuine owner signature, inside the allowance) while frozen | reverted | Frozen | [0xd4ca245527...](https://pocket-drop.vercel.app/check/0xd4ca2455271a6a0a2f16862632dda34da026789985089753ecab209fdd86f416) |
| A5 ATTACK thief raises the daily limit while frozen | reverted | Frozen | [0x0e0d590190...](https://pocket-drop.vercel.app/check/0x0e0d5901900818a2fef7333fdacbe6bad91e164d10320f019cef9b8e6cf2f5c1) |
| A6 ATTACK unanimous recovery proposed with only 2 of 3 guardians | reverted | NotEnoughSigners | [0x4c99d703c0...](https://pocket-drop.vercel.app/check/0x4c99d703c08b310b8a378a824ea975a0afc4e2deeb6801b55fdee11df0331718) |
| A7 UNANIMOUS RECOVERY proposed by ALL 3 guardians (G1 + G2 + G3), delay UNANIMOUS_RECOVERY_DELAY, new owner N | success | pending | [0xa6a62dcca4...](https://pocket-drop.vercel.app/check/0xa6a62dcca41826f487b9682166687e2769248a0e430381c985afe33eb3680a41) |
| A8 ATTACK thief vetoes the unanimous recovery with the old owner key | reverted | NoRecoveryPending | [0x0ea55e94ba...](https://pocket-drop.vercel.app/check/0x0ea55e94baeeb07b079b4e10014b5adab4eb906e0bb76f47f2ec48e17038284a) |
| A9 ATTACK finalize before the unanimous delay | reverted | TooEarly | [0x7a941d2b20...](https://pocket-drop.vercel.app/check/0x7a941d2b20e524eb99b121d6860edd856403995daecdf6342dd496322560d364) |
| A10 ATTACK execute the thief's ripe queued spend (timelock over) while frozen | reverted | Frozen | [0x6510b6fe1e...](https://pocket-drop.vercel.app/check/0x6510b6fe1e0d599018a34f8c317e922c07198002aa899eba8a262a5899c7b2c8) |
| check: the freeze clock has run out but the pending unanimous recovery keeps the Pocket frozen | info | now>frozenUntil=true frozen()=true uRecoveryAt=1795117140 | none (not mined) |
| A11 ATTACK thief spend after the freeze clock ended, while the unanimous recovery is pending | reverted | Frozen | [0x7d7db6b818...](https://pocket-drop.vercel.app/check/0x7d7db6b818bc59e19cfc7bb8dbb0d7541135809835af58873472e0f06b3ecf2a) |
| A12 finalize the unanimous recovery after its delay: owner is now N (the thief key was never able to veto) | success | owner replaced | [0x97aa69e559...](https://pocket-drop.vercel.app/check/0x97aa69e5597e70fcccd49ad012f85b4ab8bf29ff010317186c5c99135ee05494) |
| A13 ATTACK execute the thief's queued spend after recovery (epoch bumped) | reverted | StaleEpoch | [0x7ba6bc941d...](https://pocket-drop.vercel.app/check/0x7ba6bc941d709beeb71419bf1b306a77d0d2697d3390b177f9e636561c856296) |
| A14 ATTACK the stolen (old) owner key spends after recovery | reverted | BadSignature | [0x3aee0b0293...](https://pocket-drop.vercel.app/check/0x3aee0b0293126ddb74e2698b733ee83edbb2f9f5881327275fc8837f3af54f4c) |
| A15 the NEW owner spends 0.02 QOR from the recovered Pocket | success | new key works | [0xda65673c93...](https://pocket-drop.vercel.app/check/0xda65673c93b80662f73a4410adcb8c283ada254697c53a29dd5e7dc2e3b04b58) |
| check: Pocket balance (0.7 QOR - 0.15 thief drain - 0.02 new owner spend; the 0.5 queued spend never left) | info | before=0.55 after=0.53 QOR | none (not mined) |
| B0 fund the counterfactual Pocket 0.3 QOR | success | 0xb5bfDdd7C4E8559Ab0f64ceDfB9f6a2EE519755C | [0xde752dfb02...](https://pocket-drop.vercel.app/check/0xde752dfb02135082ba46cf3bf7a840b4475d768f94388445b8a818e25669b35b) |
| B1 lazy deploy + owner spends 0.02 QOR (not frozen) | success | paid | [0x5783a38123...](https://pocket-drop.vercel.app/check/0x5783a381234f5c72febee9b9193ad5d9c2804e80def8dd31b7edce50b3e5c848) |
| B2 ATTACK freeze with only 1 guardian | reverted | NotEnoughSigners | [0x79cc7c258f...](https://pocket-drop.vercel.app/check/0x79cc7c258fb3d42d7577e9d793a07474a4d1bbcfb801eec48a5ac638e25477c9) |
| B3 ATTACK freeze signed by a non-guardian account | reverted | NotGuardian | [0x41a1adcfe0...](https://pocket-drop.vercel.app/check/0x41a1adcfe0f57d765a682a07bb3d7868e891aa3751241e6c8c49ab199294f535) |
| B4 guardian freeze #1 (G2 + G3) | success | frozen | [0xe48a4798e5...](https://pocket-drop.vercel.app/check/0xe48a4798e54d4fbf04f34d6e044092af13eee5ac8af6bbe6cb532207087a88ac) |
| B5 owner spend while frozen (the owner key cannot lift a freeze) | reverted | Frozen | [0x9461c2a883...](https://pocket-drop.vercel.app/check/0x9461c2a88385beea4ddbc68dea865df3a25201675674a0a955f45e11d25fbe42) |
| B6 ATTACK a second freeze while one is running (no extension) | reverted | AlreadyFrozen | [0x2963df19f8...](https://pocket-drop.vercel.app/check/0x2963df19f84b23ac493ed46f10ded97306b01db6387b25d13bc46647c1e498af) |
| check: freeze expired by itself | info | frozen()=false streak=1 | none (not mined) |
| B7 owner spends 0.02 QOR after the freeze expired (nobody lifted it; the period ran out) | success | paid after expiry | [0x41dfde3a84...](https://pocket-drop.vercel.app/check/0x41dfde3a84f3ab5729f8f4c1f3ad6f215ede3581b34a513aae5022c915adbd2c) |
| B8 guardian freeze #2 back-to-back by the same guardians (streak 2, the allowed renewal) | success | frozen (streak 2) | [0x93b0e3854f...](https://pocket-drop.vercel.app/check/0x93b0e3854f842468b2d12829ff7443061864a5a4eb3667b6fed57e79f8e4221f) |
| B9 ATTACK a THIRD freeze in a row by the same guardian set is refused (collusion cap) | reverted | FreezeCapped | [0x3c3ef55bf5...](https://pocket-drop.vercel.app/check/0x3c3ef55bf5a48bedf4202ef739d5cb65d8fb24d4b01d56a49ca8dda7a8945732) |
| B10 owner window after the cap: spend works again | success | paid | [0x612108ee6d...](https://pocket-drop.vercel.app/check/0x612108ee6df13f0502f2fd0dd9b1f80107a908d99dae5fe966bc78ac37d35a58) |
| C0 fund the counterfactual Pocket 0.4 QOR | success | 0x5d8c8FB64330C60e3b7592BcDFde0D88242f0790 | [0x38cf1dc694...](https://pocket-drop.vercel.app/check/0x38cf1dc69493c49f756002d056a5af959492cfc2d9dc48d6fbf781104469242c) |
| C1 lazy deploy + owner spend 0.05 QOR within the daily limit (paid now) | success | paid | [0x9ef6d76a0d...](https://pocket-drop.vercel.app/check/0x9ef6d76a0de19c3336539ba26f9669b67d2ce8f9ce1da812bdf7a610df1f1b3c) |
| C2 spend 0.3 QOR (above the remaining allowance): queued with the timelock, not paid | success | queued id 1 | [0x4c9d636342...](https://pocket-drop.vercel.app/check/0x4c9d636342b9fa60ca5c00dd05da43dd536bd2d530a11bbc09ae64cb72391d35) |
| C3 owner vetoes the queued spend | success | vetoed | [0x284f156dda...](https://pocket-drop.vercel.app/check/0x284f156dda5a1446e7cdeab5b92cfdb737b6e6a1efd4c89bf0ce2f9d0c5a96db) |
| C4 the vetoed spend can not be executed | reverted | NotQueued | [0x64a49f1439...](https://pocket-drop.vercel.app/check/0x64a49f1439ac3b6cad7dafa892c84f49247b2a84cf1322c7e0d4b4c5e7c4858f) |
| D1 threshold recovery proposed by 2 of 3 guardians (G1 + G2), 60 s delay (vetoable by the owner) | success | pending | [0xd7bb62ed96...](https://pocket-drop.vercel.app/check/0xd7bb62ed9602bf4fb6a47ef7e0666d268000f03ce081504d222bc64f28c41925) |
| D2 the OWNER key vetoes the threshold recovery (still possible: covers colluding guardians) | success | recovery vetoed | [0x2f7996759d...](https://pocket-drop.vercel.app/check/0x2f7996759dcf7e16f84ced7cc02a3f050bf53d7168bf85a60890791659809662) |
| D3 finalize a vetoed recovery | reverted | NoRecoveryPending | [0xaa7e5a3015...](https://pocket-drop.vercel.app/check/0xaa7e5a3015ce3ab7e563eafe1bb480e9f85ece801f75c58a1706e924a4545b68) |

Summary: {
  "ranAt": "2026-11-19T19:44:48.116Z",
  "lab": {
    "router": "0x0b4ee3c8a7a63716c5700b2711ad57a461b7ac2d",
    "factory": "0x864cf0278a24c1b27d1ac66c883c3e74ff8d5a0c",
    "vaultImpl": "0xd017f09992c4c0f27f2d504ba42fe7d3bf578d96"
  },
  "pockets": {
    "stolenKeyScenario": "0x945c44207bfe05dc7e3f63FF7e77ddA590351643",
    "expiryScenario": "0xb5bfDdd7C4E8559Ab0f64ceDfB9f6a2EE519755C"
  },
  "deployerNetQor": "1.4984275",
  "relayerNetQor": "1.81292655375"
}

## Q-Day drill: "Steal this Pocket" baits (PROD instance, 20 Nov 2026, run with our own accounts)
Five bait Pockets whose classical secp256k1 keys are published on `/qday` (owner-approved, testnet). Each ML-DSA-87 secret is independent random entropy. Record: `deployments/qday-baits.json`; attack script: `script/qday/attack.mjs`; page: https://pocket-drop.vercel.app/qday.

| Bait | Setup | Key account | Pocket |
|---|---|---|---|
| B1 | Plain: no guardians, daily limit 0.05 QOR | `0xf2a37748aFf0Dc12E0C5abC1C3566A0c6D12121f` | `0xCE272e8c261202C4c4e38479763c8892C64C2B1F` |
| B2 | Guarded: 2 builder guardians, threshold 2, daily limit 0.05 QOR | `0x17d3D6A9ddb1Da525D4A3a1a26ED9Fb369EBc754` | `0x31368D55a0fD1983397ffc5D85dB3bdd482a11cE` |
| B3 | Queued: the owner queued a 0.1 QOR spend to a builder address (24 h timelock); nobody else can veto, redirect or add one | `0xbDfE6C1030712554Ce0f466BD4A3f377e966bE34` | `0x5e08A3308f60b512d6958A46629E1EE3FEC8Bd06` |
| B4 | Recipient: bound and confirmed recipient of a 0.1 QOR Confirmed drop; only its ML-DSA key can claim it | `0x1991ab25891f7B1c475bA8e85Ccd685f0FC6d045` | `0xb5056dC92734cdA2162D76E74Aaba3D338E6C28F` |
| B5 | Counterfactual: not deployed yet, 0.2 QOR waits at the predicted address; deploying it pins the real registered key | `0xaD127D5b5e7013038428ccdB4c5Dc1C6eDeB8464` | `0xa5BFb1edE77C41d91450a0a918D3d5775a178f24` |

| Step | Tx | Result |
|---|---|---|
| fund 5 bait key accounts 0.09 QOR each + submitter X 1.4 QOR (main, one hybrid tx) | `EF24E9E0409C131C1BC0910635AE43B1ECCB6238F66072EA268A43B8AE995430` | cosmos code 0 |
| B1 registers its ML-DSA-87 key with PoP (classical, one-time) | `24EF8BEFFA5AF6682973A1F05102F69EFD2B7DFCDD73D038F0804E4CC4AA30D5` | cosmos code 0 |
| B2 registers its ML-DSA-87 key with PoP (classical, one-time) | `8B1336FAEC8276827BBF1EF3A6EF314C392AC0580301BDD4D529854A595C15AE` | cosmos code 0 |
| B3 registers its ML-DSA-87 key with PoP (classical, one-time) | `32E53A20E18045EE1AED762DB98E900DF47B1E792B6246968D60AEAFD9C28FF1` | cosmos code 0 |
| B4 registers its ML-DSA-87 key with PoP (classical, one-time) | `2A50DD5D2A03CFE0D8A7A835FC18E2C1E20B81E2BE610B638A334F1DC68E58C8` | cosmos code 0 |
| B5 registers its ML-DSA-87 key with PoP (classical, one-time) | `3C6BF59195D2DF08F825EFAFE5985E6FE7428776F433573CB1DEDC5F0F33AE24` | cosmos code 0 |
| B1 Pocket deployed through the prod router (submitter X) | `0x81dfba87bf9cc1403ba845cfe857f1fb831f472a3718896dc84a908e71187016` | success |
| B1 Pocket funded 0.2 QOR | `0x32dbb7207328c8c7e7633f7507e0b644328d53abd7fcf0df584fcf56ab737df9` | success |
| B2 Pocket deployed through the prod router (submitter X) | `0xecd3e8aed1f1e49a24847cf1aca70e4880f55924d1d5d1eb8d6613c3686df61d` | success |
| B2 Pocket funded 0.2 QOR | `0x24673ec6a930d8d6ae82e438867ecbb78c09c35b3bbebf8b2b4e4be382ba3d52` | success |
| B3 Pocket deployed through the prod router (submitter X) | `0x90a6d0fd004381dd3595456f197dbde78f00669d457ea86927426658a41d104d` | success |
| B3 Pocket funded 0.2 QOR | `0xe064409b3e2dcc7f965982810bfb90da18730f4c90c7a94c490f567ececa6670` | success |
| B4 Pocket deployed through the prod router (submitter X) | `0x8fd1ff57a5e0ffb1d52d5515504ad9d06c8bd54ff56690cd51bd6a5152c0e149` | success |
| B4 Pocket funded 0.2 QOR | `0xb890602970d339a9d21af42e1b5f05f6fdf568d4ae87533b8495c843fbeccaf9` | success |
| B5 Pocket funded 0.2 QOR | `0x18f96df60cd530922d45875376d04586aaf77c776887b685be8f295914368a03` | success |
| B3 owner queues a 0.1 QOR spend to builder address X (ML-DSA intent; 24 h timelock) | `0x7bb07d1ea414e4e42088821fb5fa0c37f9bd0db43b889bb4313bd1cc0c525169` | success |
| builder sender S key account funded 0.08 QOR (registration fee) | `0x2683af1402425fc4a371e07ca789e228fccbee409f79a8d752d879f35ba2c549` | success |
| builder sender S registers its ML-DSA-87 key with PoP | `F43D60090BB7C5C2F19F062DD7DC58AEB06A7D84E13064C1BCBF5F647A9D35A3` | cosmos code 0 |
| builder sender Pocket S deployed (limit 1 QOR) | `0x39456e7629dfb4bc31f625d89b4bad74e4b0515d9753bd23d17f66078c5231bb` | success |
| builder sender Pocket S funded 0.12 QOR | `0xf050f576455a19d4d79cbc2d7b4eb356f4a091e9c07f3043d76d4f5dbfa5f5bd` | success |
| B4 setup: builder sender Pocket S creates a 0.1 QOR Confirmed drop (ML-DSA intent) | `0x4b3b4439dd48a6b95a75ea44ed887b1e2e48b7643eedbb499d2d288577fc22ad` | success |
| B4 setup: link key binds B4 as recipient of drop p23 (payTo = B4 Pocket) | `0xe5f5586b8d75cdd4cef27e99b26cf97605e5dcabb30d4bd16769523f3f1fdec6` | success |
| B4 setup: sender Pocket S confirms B4's key for drop p23 | `0x78be4db118a0b0bb6eed9c31a3cc50f159a4bcaaabd9929320cf3b0847f11671` | success |

First builder-bot run after publishing (https://github.com/mohamedwael201193/pocket-drop/actions/runs/44680831601, every path against all five baits, read-only): 98 attempts, 0 succeeded (Cosmos paths refused with codes 20/21/234, Pocket paths revert BadSignature, NoGuardians or BadRecipientSignature; B4's drop claim BadRecipientSignature). In-browser paths (eth_call) for every bait: all refused (`frontend/test/qday.live.test.ts`).

First attempt mined through the relayer (Try-it marker `QDAYTRY1`, B1 spend signed with an attacker ML-DSA key): `0xd0aede1a9056a76ea3b1ea477984646f59c94e8a6ce04dac509a9bc1e5fb7a0a`, status 0 (reverted), gasUsed 254,140, B1 still holds 0.2 QOR.


## Depth round, 20 Nov 2026 (run with our own accounts, Diana testnet)

### Old-key builder Pockets emptied to main (prod, 10:13 Cairo)
Six prod Pockets deployed before the v2 key release block (10412597) still held QOR, all builder-owned. Each was emptied by its owner's ML-DSA-87 spend intent, relayed by `POST /api/route` to main `0x8ab5CE4fcd45cC69FEe31Ea6E9e6222C1e18bBDd`. Evidence: `frontend/evidence/v4/oldkey-drain-2026-11-20.json`.

| Pocket | Amount | Tx | Result |
|---|---|---|---|
| `0xe7eBB8dBD9fea7a84160dFd41688a4C5dD42E8e8` | 0.78 | `0x0101ae7cf9e5850287565b6f748d968c97252fa9ea5cde10d19fd469332413ab` | paid, balance 0 |
| `0x10B0ac40a1f6Ae5dE5DDd4393086504e91A0b2cB` | 0.25 | `0xa23b76db687edd23c812ad4737105fba9f55f68fc746fc1eb44478f1884ffaf5` | paid, balance 0 |
| `0x801EB77057e60eED9AA348ed7E309f8495811Ef7` | 1.03 | `0x529b7ec32c6a9ce28e59afee65bce4e77f9e8b4e9c23148a996bada836092a44` | paid, balance 0 |
| `0xD6b6Fd3D68aD53E8FD6018099A32c01BaB4aa58b` (V, /qday "after") | 0.05 | `0xf8e5bd455c7276a8006e507363729b62b410668836bdab5c90ed970694998262` | paid (daily limit 0.05) |
| same | 0.15 | `0xf111ffec09a91064950bfd56e490a29e316f42b18e6ed6de977f5007aa1620d3` | queued #1, unlocks 2026-11-21 08:13 UTC; anyone may executeQueued |
| `0x803B3ACEf3e7C7c54580663d1BFa05adA8cB6B17` (W, the robbed twin) | 0.01 | `0x1a91a8cfb93610b0ea79df6a2f9886aaad826a8f304a2c44c634181ffd2303d5` | paid, balance 0 |
| `0xa5DeeE50ff5B11cdc65F15999BFEFC169827B9F8` (P20) | 0.04 | none | stays: its browser key was not retained |

Relayer gas 0.266 QOR. Funded v1-era prod Pockets: 6 before, 2 after (V until its queued spend executes, and P20).

### LAB flow d rerun: full pass, now including unanimous recovery (10:14 to 10:26 Cairo)
Playwright on the live app (`chromium-1440` project; owner chromium 1440, new owners webkit 390 and chromium 390, guardians chromium/webkit): 1 passed in 11.9 min, 0 issues. All 23 txs were mined (receipts checked in the run and by `frontend/scripts/reverify.mjs`). New in this run: during the freeze, all three guardians moved the Pocket to a fresh key by unanimous recovery, and that key finished it after the 180 s LAB delay. Evidence: `frontend/evidence/v4/e2e/flow-d-lab-rerun-2026-11-20.json`, screenshots `QORE/qa/shots-d-rerun/`.

| Step | Tx | Result |
|---|---|---|
| fund owner key 0.075 | `0xc981fba1e5362e916560c439eb652f8d232ee534b078a31d68d3314e50cbd71c` | success |
| fund owner Pocket 0.6 | `0x2a3a1db62e8162da00ccb577a1af3455082ee47a5d77777ea1b1bf0dfb122e4a` | success |
| owner spend 0.01 (lazy deploy) | `0x7eee5bf2231e1a710432f1aa7f89ce665cc6b662c7bd1398f4204fb1adab89ee` | success |
| owner lowers limit to 0.05 | `0xdf2f2ff70f60ac6c3440a22084019424ddcdfceb6b3ec0e63329d48021d57481` | success |
| owner queues spend 0.08 | `0x71bd55ed59f5c95ea209f6952a7cb07c7aec8dbd7952e5fb31e6ad5653354486` | success |
| owner vetoes queued #1 | `0x8a20362fb2c4b70838bb921d7a25b951c043a3a24e0bd1346383e3ef6c1584bf` | success |
| owner queues spend 0.06 | `0xa2e577601ebbb52d6e5738cc00bb3fabc50b885ffa19b8e33650156bc408029b` | success |
| anyone executes queued #2 | `0x41e19e75a37fcd4902541ca82849933b4f32a846dda60f523f71a192dd1d2ae4` | success |
| owner queues limit raise to 1 | `0x834a38b75d5d29d0f363ed8317aecbe81049bf6b4c2e97fab2b84054509894ad` | success |
| anyone applies the limit raise | `0x287359114ba6ca69770691686796cf8bac812fed54749ffcb61e3d5839fc0373` | success |
| owner queues guardians 2-of-3 | `0xc54edcecc81cb5ac98cfe7da30c79108cd54909cc7607e8b3dcccb0844686f1e` | success |
| anyone applies guardians | `0x0bbb61ff71b25f323e11feaf5b5692e059701dcf29369987937cde8a52c72141` | success |
| Q-Day rescue: legacy main wallet sends 0.05 into the LAB Pocket (cosmos) | `578EFC0A681698ACB0FE688A2968731B21ED2751373BE9DDE9603F09754BEF94` | cosmos code 0 |
| fund new owner key | `0x99e68fdb8d9e3b3b83b3ddedfd5aa6acb721c960739e98849e2ba206aa76bf17` | success |
| guardians 2-of-3 propose threshold recovery #1 | `0xaabc1770fe7e544e41d81b54504d25275389eca19388e6370448bd14d8f15b8e` | success |
| owner vetoes recovery #1 | `0x913dd2c3605bc8936efba50f7624e49c5b8df3ea189411fb2d8b1cdf5a9a9c35` | success |
| guardians 2-of-3 propose threshold recovery #2 | `0x71bacdd2c3e6061e837188a07dd88e93505e347850ee3501979fe4f528d901c8` | success |
| new owner finishes recovery #2 | `0x781ad702aaed1c5e78ad18bfc9ffadaf6fb99895d2770d849d2ee421f58cfcf3` | success |
| sweep recovered LAB Pocket Pocket to deployer | `0xa7cb8a647f4e68b7076ce8e0287f61e59faa29df1ad6caa0281c762203273010` | success |
| guardians 2-of-3 freeze | `0xc271b106f7570f81528117027fa901015e77047a8139b0912a6a622e969884fb` | success |
| fund unanimous new owner key | `0x45345a0405b0b45f8045d8ee5d61b761563a8b01f7921bad713cb4fb6e361ec6` | success |
| guardians 3-of-3 propose unanimous recovery (while frozen) | `0x687da019fcfe23f5acbdc4c80a15cb4a1e0ad4fa180f43d0623f6b25bc7f8ec9` | success |
| new owner finishes unanimous recovery | `0x2b2fabf145d60fa25fc07f391818959e4671544d34612c1a94c83f0a1f3cdc2d` | success |

### QoreX-format signed intent through the prod router (10:20 Cairo)
Account Q is a fresh mnemonic. Its ML-DSA-87 key is `deriveCanonicalPqKey` from `@qorechain/qoresign` (the QoreX canonical derivation), registered with proof of possession. The spend intent digest was signed with `qoresign.signMessage`, which is the exact `signArbitrary` response format, and relayed with lazy deploy. Evidence: `frontend/evidence/v4/e2e/qorex-format-intent-2026-11-20.json`.

| Step | Tx | Result |
|---|---|---|
| main funds Q key account 0.09 and Q's counterfactual Pocket 0.05 | `C83C5D588DDAC593AE42471557D794865EBF958878F7DE57A2A09E0FB64A4510` | cosmos code 0 |
| Q registers its canonical ML-DSA-87 key with PoP | `9EDC000FD332D062F3AAD8A65C9BE4FBD8056415D645850A46ABDC882553F385` | cosmos code 0 |
| QoreX-format intent: deploy Pocket `0xcb1b21f0Ef016829e235F806FD4D6EE45ceB972D` + spend 0.02 to main | `0x36909c05a300789652254abcaad394d36ab1be2e37cd7c64090818eda61cd04d` | success (503,646 gas) |

This is not yet the QoreX app signing. The QoreX extension (0.4.3) was installed and run headlessly with a test wallet on testnet (`qor1ppxmr9ek5yex76uy4x4j726029he0zg5kcfe2e`, funded by `1B270665EF435A0CA51EFC01A98D0F4C2FA3B939ADBAED06BE88A6008CD7597F`). Its key registration needs a send from the wallet, which is waiting for the owner's approval.

### Real QoreX wallet signature through the prod router (11:10 Cairo)
This step used the QoreX extension 0.4.3 itself, running headless with a builder test wallet on testnet; the earlier intent was QoreX format made by a script. On its first send the wallet registered its own ML-DSA-87 key with proof of possession. A dApp page then called `window.qorex.native.signArbitrary("qorechain-diana", wallet, digest)`. The QoreX approval window showed the digest, the request was approved, and its `pq.signature` went unchanged into the Pocket spend. Evidence: `frontend/evidence/v4/e2e/qorex-wallet-intent-2026-11-20.json`.

| Step | Tx | Result |
|---|---|---|
| QoreX registers its ML-DSA-87 key (MsgRegisterPQCKeyV2, sent by the wallet) | `D409DE041B4EFEA3B9E6A58586D66937147036F13C2E7FCBE758EB72DCD98426` | cosmos code 0 |
| QoreX hybrid send 0.001 QOR to main | `22AD39137B19A8D541AD30160E3A4A9A491955190239D7855DF3A33F012C2BF4` | cosmos code 0 |
| main funds the counterfactual Pocket `0x088e8f3240523d73E5d6b14C48B3996685e5eD22` 0.05 | `809127BDA39D9CEC9B2BE698EA0F64D56C7E8AD4742B69DB65A93D4F753AB8F2` | cosmos code 0 |
| QoreX-signed intent: deploy Pocket + spend 0.02 to main | `0xf98daf5ec7aecb3b82666c25ce10704f251e54460e066a6bc3733a6635286d1a` | success (503,790 gas) |

## Hybrid relay lane, 22 Nov 2026 (run with our own accounts, Diana testnet, prod instance)
The relayer stopped sending ECDSA-only EVM transactions. Each relay is now a native `MsgCrossVMCall` (`@qorechain/sdk` `crossvm.crossVmCall`) to the PocketRouter, signed with secp256k1 + ML-DSA-87. The chain checks both signatures and records `pqc_hybrid_verify status=verified` in the transaction. The deployed contracts did not change. A cross-VM call leaves no EVM log: `/api/xvm` rebuilds the drop and pool events from the native lane, and `/api/stats` adds them in. Evidence: `frontend/evidence/v4/e2e/hybrid-relay-2026-11-22.json` (local build, 11 relays) and `hybrid-relay-live-2026-11-22.json` (deployed app, 11 relays). `reverify.mjs` section 9 re-checks every row and the closed window.

First probe (04:08 Cairo): `router.relay(V, executeQueued(1))` as a hybrid cross-VM call, `93FC5B4B3704CF84F6C587FB4B543294793A0FDC4CC95F8D4EA0843C5345C192`, code 0, height 10527710; V's queued spend #1 went from Pending to Executed. A probe that reverts inside the EVM (`B05749E6C1CAED0CB2605B420D959B6D9984581F804F15A7BD077E7019B16B70`) fails with code 14 and still pays its fee, so the API always runs a dry run first.

Deployed app, flow a (confirmed drop) and flow c (pool), Chromium and WebKit at 390 and 1440:

| Step | Native tx | Height | Result |
|---|---|---|---|
| sender createDrop (lazy-deploys the Pocket) | `04AA17839F57179DA8EC58454F1CD1CEBDDA4D883C86376B4CD92720AF56D445` | 10529216 | code 0, pqc_hybrid_verify verified |
| recipient bind (link-key signature) | `F2550467C360F9E040640A8241E1636F1C1C87848AAE6E5F96329DD2358BF745` | 10529222 | code 0, verified |
| sender confirmDrop | `3ABD34F23BDCA59D0A7818AFB92F61578B6495E3008B203595297B97ADC8CC2B` | 10529237 | code 0, verified |
| recipient claim | `32FB6769EB94FEB411CC9482EA90782603ABC1C846DC750F71519DC0FC45B682` | 10529241 | code 0, verified |
| relayer window replaced by a 10-block, 1-tx window (hybrid MsgOpenEVMWindow) | `0373ACC4860EB877DEE1AE45B2EF0B7F9E7A9B683EA843623FC41A0FB1F4C3A6` | 10529369 | code 0; window expired at 10529379 |
| ECDSA-only relay from the relayer to the prod router, after expiry | attempted `0xf2dbd9f5d6bc42c68f3546ad127b463677e8024af30d705580c53315f41ad540` | none | **refused at broadcast**: "EVM authorisation window exhausted" |
| host createPool 3 x 0.02 (window closed) | `AEA2C44E337A9EBE5FEB9898D8192891AD0E609F07EFED67AD3C996DBC84CDD5` | 10529456 | code 0, verified |
| claimer 1 takes a slot | `9B191BEC461B751FE562E15CD91D0ED149B688F700AA0041C4D503DBD18E4445` | 10529469 | code 0, verified |
| claimer 2 takes a slot | `A12839ABEA58FBE03E99C59D0FF0576A5B2D6761A157AF55645EDEE49A343390` | 10529481 | code 0, verified |
| host closePool | `71C3E330A808205FE1C9698978DE2CAEE6C4425E4CB3AD586E31E048D579F835` | 10529543 | code 0, verified |

Cost: a hybrid relay used 0.099 to 0.169 QOR of native gas in these runs (gas = dry run + 15%), against about 0.08 QOR for an EVM relay. The relayer was topped up with 2 QOR from the main wallet (`D1A2C4CDA911F75C2A2BF37D25167CF522CA5AFEE0354801A3F6ED2E3F376AA5`).

### Later runs on the hybrid lane (22 Nov 2026, window closed)

LAB flow d on the deployed app (Chromium 1440 owner, WebKit 390 new owners and guardians; LAB delays: 60 s timelock and recovery, 120 s freeze, 180 s unanimous recovery). Evidence: `frontend/evidence/v4/e2e/hybrid-relay-d-lab-live-2026-11-22.json`.

| Step | Native tx | Height | Result |
|---|---|---|---|
| owner spend 0.01 (lazy deploy) | `276C21B5578B39194F684123F3BADDDA7CD31AA836076F5FD756EDAEE703B4DA` | 10531510 | code 0, verified |
| owner lowers limit to 0.05 | `F4B841B1C6A9FADC3278799F79202B06365849A6F5B75E70DCF8FF10F5289F3C` | 10531513 | code 0, verified |
| owner queues spend 0.08 | `6F3E42A231EAE4CB7F757F2AE8749FAC09C48FEEEDBE79E91C47CBFBCAFE1445` | 10531516 | code 0, verified |
| owner vetoes queued #1 | `609203DC61318E1EEC496FC0DE77BD13325744D257F75A178C7382A51493CB28` | 10531519 | code 0, verified |
| owner queues spend 0.06 | `3CD05753628AA6ED0509839D01460FB8B10DEAB3C3B4105477E14FEBE9C09816` | 10531521 | code 0, verified |
| anyone executes queued #2 | `14F8BD0A4F9DEC16F97B6504EE7A639B0FB6E258DFF855C9319C508EACF9615E` | 10531567 | code 0, verified |
| owner queues limit raise to 1 | `D4972AE0A1EE01DC1E1342D829B66FB0399D283217C307BEE36C088D9AED340A` | 10531569 | code 0, verified |
| anyone applies the limit raise | `E8B81A8EFCDD734A5964938F965910C5152937BBA15584B0791599C991026B39` | 10531613 | code 0, verified |
| owner queues guardians 2-of-3 | `493BA213EBC98499814071DE0C42D962A2C3EDE65334D7F2D60478D8F9260F43` | 10531616 | code 0, verified |
| anyone applies guardians | `146BE1F9F67F6760D3061BFF739E73570708E249694402C0ABED58B72794B075` | 10531662 | code 0, verified |
| guardians 2-of-3 propose threshold recovery #1 | `1BF648F9610EEC2ADC8E413C1A92981764CEAE1E7CEB44B4133DACA7BFA8FF8A` | 10531729 | code 0, verified |
| owner vetoes recovery #1 | `ED5DE1ADB224CFB2D7DE84BD1DDE38F31FACF8435CF69C3E3445E9875B73CF04` | 10531732 | code 0, verified |
| guardians 2-of-3 propose threshold recovery #2 | `A765898021670961F2E9A3EDCBD8BB7AAF5BA05AC4677060429B55F194D32F98` | 10531737 | code 0, verified |
| new owner finishes recovery #2 | `90716CB4B111435066D8BC8B852C57582AFD7838302A94AE1DA94C82EE7EE440` | 10531788 | code 0, verified |
| sweep recovered LAB Pocket Pocket to deployer | `F8F788C341068D47B7F284D1BF07E87CDAD85F2A83803940966E2B0407C5A4CC` | 10531815 | code 0, verified |
| guardians 2-of-3 freeze | `699F4AB495102067FAA77BC7F55B65025EE6C936E72D2D19B036D8C54FB97015` | 10531820 | code 0, verified |
| guardians 3-of-3 propose unanimous recovery (while frozen) | `1E4AA3329FCF415419C5C4675B1398C4DE55C048418F03E4331691C5603C61C6` | 10531837 | code 0, verified |
| new owner finishes unanimous recovery | `495C47E6292F595487232C3E457077793C64AF5087E1CA97C6CBC7A0C0864390` | 10532010 | code 0, verified |

18 relays, 1.800 QOR of relayer gas in total. The Q-Day rescue step is a plain hybrid MsgSend from the main wallet (`E4654677085D62526A12188E81B06F741D7EFC43A93C35D69253DFA2308C7DD1`).

v3 link #29 (Giveaway, created by the builder deployer with `0x811fc5e09b7ef4d1e85a9f205fbe6332b31f8dfd7a5854eb121522211a29d5a7`), claimed in WebKit 390 on the deployed app; bind and claim are relayed into the v3 PocketDrop as cross-VM calls. Evidence: `hybrid-relay-v3-live-2026-11-22.json`.

| Step | Native tx | Height | Result |
|---|---|---|---|
| recipient bind | `1806B21CC3DC90474BCF634880797598611122606695E012214A0259413E6F24` | 10532170 | code 0, verified |
| recipient claim | `CAFECB9ABD82E5715DAE1EB721D8332E10631370F62A15F26384825EAB98F71C` | 10532177 | code 0, verified |
| recipient registers its ML-DSA-87 key (own hybrid tx, paid from the drip) | `44CF7B7CC0812FC87B9580E89E43500DA0BB1F3E31710264FD8E788181D39E09` | 10532173 | code 0 |

Q-Day drill attempts through `POST /api/qday` (the Try it button). Each is a hybrid cross-VM call that the bait Pocket reverts, so it is mined with code 14 and leaves no EVM tx; `/api/qday` finds them by fee payer and `/qday` lists them under Refused attempts. Evidence: `hybrid-relay-qday-2026-11-22.json`.

| Attempt | Native tx | Height | Result |
|---|---|---|---|
| pd qday try B2 spend (Expired (replay of a recorded bot attempt with its old deadline)) | `BC011B9E894932C8BCDF97D7AA1DCCAD87EB4D4FD72568741C5E19F3953E2621` | 10531305 | code 14 (reverted on purpose), relayer signature verified |
| pd qday try B1 spend (BadSignature (in-tab attack E1: spend signed with the attacker's own ML-DSA key)) | `BB29C5D702311A1666613C66F52F68F3C54DAA454BCDEC5B2D46C92E0340BFED` | 10531318 | code 14 (reverted on purpose), relayer signature verified |
| pd qday try B1 spend (BadSignature (in-tab attack E1: spend signed with the attacker's own ML-DSA key)) | `FB826A14E7E1A8A6271E9489E2BA12BF17075CC793479720F981594F758F00D3` | 10531327 | code 14 (reverted on purpose), relayer signature verified |

The relayer was topped up again with 2.5 QOR from the main wallet (`8478BC95B90616353FE4E2B635D6F4CFD74BE2C046CC6EAAEDC0920302F5ABA3`), and the deployer with 1 QOR (`5570A3AF3DEF4C97AB38BB8CF852EFB04A8950F7DFF092D0B46F13A00533FB7B`); both move builder QOR and are not spending.

Anyone can re-check any of these in the app: Proof > Check a transaction fetches the transaction from the chain and re-verifies each ML-DSA-87 signature in the browser, with the keys read from the chain.

### Isolated ML-DSA-87 signer, 22 Nov 2026 (run with our own accounts, Diana testnet, prod instance)

The relayer's ML-DSA-87 seed moved to a separate Vercel project (`signer/`, `https://pocketdrop-pqsigner.vercel.app/api/pq-sign`). The API keeps the secp256k1 key, builds the relay, asks the signer for the ML-DSA half over HMAC, and broadcasts. The signer signs only a policy-checked relay (one `MsgCrossVMCall` from the relayer, allowlisted target and selector, no funds, memo `pd `, fee at most 0.6 QOR, gas at most 4,000,000, 600 an hour). `/api/health` reports `relay.pqSigner: isolated`; `reverify.mjs` checks that the signer and the API name the same PQ key.

Flow a (Confirmed drop) on the deployed app, WebKit 390, `e2e/v4.spec.ts`. Evidence: `frontend/evidence/v4/e2e/hybrid-relay-isolated-signer.json`, `webkit-390-a-confirmed.json`.

| Step | Native tx | Height | Result |
|---|---|---|---|
| sender Pocket createDrop (intent, lazy-deploys the Pocket) | `38257E288ECC14DA4E5A360A90087B34B23090295F7E39FE31A05B3C918CBA3E` | 10537160 | code 0, pqc_hybrid_verify verified, fee 0.169 QOR |
| recipient bind (link-key signature, relayed) | `C3A70D8453724E4F0A72A52B79C2D7E8E84CC40FE141F234F9074B8100379862` | 10537165 | code 0, pqc_hybrid_verify verified, fee 0.125 QOR |
| sender Pocket confirmDrop (one-tap intent) | `6B0E1224511795221E81B00B4DA824886FA061F57581C021BF6494979A5850DA` | 10537180 | code 0, pqc_hybrid_verify verified, fee 0.100 QOR |
| recipient claim (ML-DSA signature, relayed) | `16AA55F18251363D4CC0CFFA9BA64A491DA51EC65DF7AF82E1BD15DA45A30CC6` | 10537183 | code 0, pqc_hybrid_verify verified, fee 0.099 QOR |
| sweep sender Pocket back to the deployer | `5C0BD1D9543B1E22C2AADEDD39433F180BA855605A1A4611B4FB6C7489ECF2EE` | 10537189 | code 0, pqc_hybrid_verify verified, fee 0.105 QOR |

The link's `relayerFee` read back from the chain was 0.38 QOR (the new delivery fee for a Confirmed link); its three relays after creation cost 0.324 QOR. Wallet balances before and after: deployer 1.4782204725 relayer 4.29370440875 2026-11-22T05:51:21.867Z / deployer 0.8170779725 relayer 4.07570540875 2026-11-22T05:54:43.236Z (deployer funds 0.1 QOR went to the builder QA recipient Pocket; 0.22 QOR swept back).

## QoreSeal key, relayer refill and relay smoke test (23 Nov 2026, LIVE, Diana testnet)

| Step | Tx | Result |
|---|---|---|
| relay smoke: own Pocket `0xc9e3…472D` spends 0.01 QOR through `/api/route` | `2F9E84FC9D5AC13F4CAE91132B4485FAFB5EBFC45F7DEA2D22D1C81A16D52424` | code 0, hybrid MsgCrossVMCall, pqc_hybrid_verify verified, crossvm_response executed, fee 0.106 QOR |
| deployer registers its ML-KEM-1024 key (MsgRegisterKEMKey) | `D53D4B3B3568AEF0437295333A9E88F8EC50AEF608FE2EBF358FBAE5BD76191B` | code 0, height 10625147, pqc_kem_key_registered, fee 0.105 QOR |
| burner funds the refill wallet `qor17ur48…fg2r` with 3 QOR | `7982974FFCE83475CF1660BC71A5AB3C4D9D48E403A0782020364C18A6FC367D` | code 0 |
| refill wallet registers its ML-DSA-87 key (PoP) | `6539F50705728FA08FC07D644E2A037D666875FD5D8FD11E2D300864BB1B5195` | code 0 |
| first relayer refill, 0.8 QOR | `2C3D0A59D299C953A94EC68280CA6C6FCC11424A8580765C5C4905D0DFED87C8` | code 0, relayer 3.227 → 4.027 QOR |

## v5 deploy and live smoke (25 Nov 2026, our own accounts, Diana testnet, v5 prod instance)

v5 = v4 with a stricter PqcLib (exact 2592-byte ML-DSA-87 keys and 4627-byte signatures before the precompile is called, exact key-status layout); see docs/V5.md. v5 PROD: router `0x13b8e379e50da657b943781d2816fc17473ae376`, factory `0x87b0caf7e9b6ecb28debe1cec223d6e3d7f6b19f`, vault implementation `0x8603937464a48c18ebede4de1149e8e7dc4e91b4`, PocketDrop `0xcd52c8d2e812ca386fa2f864ba69c1cf63d5d798`, DropPool `0xdb67b9881b37c0e9a4988a56089c05c221c0a26f`. Run: `node script/smoke-v5.mjs` (2026-11-25T20:17:39.013Z). Submitter: the deployer EVM account (any account may submit router calls; it holds no user authority). Sender Pocket owner: the deployer key. Recipient: a fresh account that started with 0 QOR; the drip paid its key registration. These relays went through the EVM lane from the box, not through the app API; the app moves to v5 with the next API and frontend deploy. Deployer spend for the whole smoke: 0.8124 QOR (fees plus the 0.45 QOR Pocket funding, of which 0.25 QOR went to the recipient and 0.2 QOR stays in the Pocket).

| step | status | outcome / custom error | tx |
|---|---|---|---|
| recipient account (fresh, empty) | info | 0xA91a05730f75c5B9170E5414374ec532ee38c8EA balance 0 QOR, key registered: false | none (not mined) |
| S1 fund the sender Pocket address before it exists (0.45 QOR) | success | gas 21000, fee 0.00307 QOR | [0xfe443c8444...](https://pocket-drop.vercel.app/check/0xfe443c84440ecce06a8fb6cd58501a881afeadaef108a3dc19217de7298fc605) |
| D1 router.deployAndRelay: deploys the v5 Pocket and creates an Open drop link by ML-DSA-87 intent | success | gas 627361, fee 0.09175 QOR | [0xd098f67aee...](https://pocket-drop.vercel.app/check/0xd098f67aeebce5e013c65639a3d492343181ea72ac6905c700746689c96980ea) |
| link created | info | v5 prod link id 1 (app link id q1), sender 0xa1FAdF60970353bDf497D943C51bBE01a8b1c6d6 | none (not mined) |
| D2 bind: the link key signs the recipient; the 0.1 QOR drip lands in the empty recipient account | success | gas 388746, fee 0.05685 QOR | [0x6500b810ec...](https://pocket-drop.vercel.app/check/0x6500b810ec99b2f4fd6d8340586b9aafa683662a4817789a7f7c3b64df80d092) |
| D3 recipient registers its ML-DSA-87 key with proof of possession (native tx, fee paid from the drip) | success | possessionProven=true | [B46BC6955AC6...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/B46BC6955AC6EE94A8456D0EF463AFCDEACFFE3074C461797077218D6E197F42) |
| D4 claim: the recipient signs with its registered ML-DSA-87 key; 0.1 QOR paid | success | gas 264198, fee 0.03864 QOR | [0x08438baf17...](https://pocket-drop.vercel.app/check/0x08438baf17ecdb80692eb8ed8a393e222ef1cadd67727c91b82ec18263a87a1a) |
| check: claim paid | info | recipient +0.1 QOR, link state 4 (4 = Claimed) | none (not mined) |
| P1 the sender Pocket hosts a Drop Pool (2 slots x 0.05 QOR) by intent | success | gas 378354, fee 0.05533 QOR | [0x6d81af0a87...](https://pocket-drop.vercel.app/check/0x6d81af0a87d03ebeb03e286b3524c9bb7cdc2df0df5bf003ea5363fb0bf10e30) |
| P2 the recipient claims a slot of pool q1 (link-key signature + its own signature) | success | gas 518181, fee 0.07578 QOR | [0x0c260ee46f...](https://pocket-drop.vercel.app/check/0x0c260ee46f71ab773de52868e6cb22ed8c90a91e10bc6e11be357a19064537ef) |
| P3 the host Pocket closes the pool; the unclaimed slot returns to the Pocket | success | gas 280350, fee 0.04100 QOR | [0xc9dcbf655d...](https://pocket-drop.vercel.app/check/0xc9dcbf655d1772f96c68d92347b3e64c7f17cee198881ddf4eaa3f9abe073923) |
| check: pool refund | info | Pocket +0.05 QOR | none (not mined) |

## v5.1 deploy and live smoke (26 Nov 2026, our own accounts, Diana testnet, v5.1 prod instance)

v5.1 = v5 + F1 (the bind signs feeTo), F2/F4 (ERC-1271 and PqGuard approvals tagged and bound to the account and chain), F3 (the router holds no value), the Stage 4 cleanups and NatSpec; see docs/V5_1.md. v5.1 PROD: router `0x99711daaa39f2f03901950486c70641eca5261cb`, factory `0x2783b00467e98498eb1ca2f980670d11f241c9f2`, vault implementation `0x4d16e0effbf21764520de3dfafeaefbcec9915c5`, PocketDrop `0xf85e1d470b9e23ed632d8036adc37d66233e20ed`, DropPool `0xeaf7b161c1d82615d96a01c3e32602be4b1c92e7`. Run: `node script/smoke-v51.mjs` (2026-11-26T00:33:38.967Z). Submitter: the deployer EVM account. Every account is a builder test account; the recipient and the interceptor started with 0 QOR. feeTo = the relayer 0xF6e6fb2d33Bef3043682658E2b69F3a2F8616cCD (what the app signs). F1, I3 and I5 are mined transactions sent with a fixed gas limit so the refusal is on chain. E1 to E3 are eth_calls against the live Pocket. Deployer spend: 1.4656 QOR (fees plus the 0.75 QOR Pocket funding). A second run, `node script/self-relay-v51.mjs`, did the same journey with no relayer: each test account opened its own router-only window and submitted its own txs (frontend/evidence/v4/e2e/self-relay-v51.json, checked by reverify).

| step | status | outcome / custom error | tx |
|---|---|---|---|
| builder test accounts (fresh, empty) | info | recipient 0x5C649c5EAb0acCb5e8a2d30696ae2D4A8d64Daf4, interceptor 0x71bf03a6c17892C2d81FAFfF5A731382Dd6A0B46; balances 0 / 0 QOR | none (not mined) |
| S1 fund the sender Pocket address before it exists (0.75 QOR) | success | gas 21000, fee 0.00307 QOR | [0xcb68bb0863...](https://pocket-drop.vercel.app/check/0xcb68bb08639aeb09fbe5ff77826f43766c47b568a404f41e2adaf877f1628c98) |
| D1 router.deployAndRelay: deploys the v5.1 Pocket and creates an Open drop link (0.1 QOR, 0.1 drip, 0.05 delivery fee) by ML-DSA-87 intent | success | gas 647429, fee 0.09469 QOR | [0xcab8371364...](https://pocket-drop.vercel.app/check/0xcab837136432220af8711b54bee445a981bebe88ee8d9dc5ffa852eaaf991a0d) |
| link created | info | v5.1 prod link id 1 (app link id r1), sender Pocket 0xF495671492FCF3ad57bf9E54F6EDf70aff41B7d8 | none (not mined) |
| F1 front-run attempt: the signed bind copied with feeTo changed to the copier; refused on chain (BadLinkSignature), nothing paid | reverted | gas 450000, fee 0.06581 QOR | [0x6700c85985...](https://pocket-drop.vercel.app/check/0x6700c859853889b3d060aa3833df7f03b7b7334eef86d8ff182502fab17feae8) |
| D2 bind: the link key signs recipient, payout address and feeTo; the 0.1 QOR drip lands in the empty recipient account, the 0.05 QOR fee goes to the signed feeTo | success | gas 382199, fee 0.05590 QOR | [0x6504c3bdd5...](https://pocket-drop.vercel.app/check/0x6504c3bdd58a1679801a0f9dc45c7f40182e1ef7263f6ba95c9739590e3d2038) |
| check: fee went to the signed feeTo, not to the submitter | info | feeTo 0xF6e6fb2d33Bef3043682658E2b69F3a2F8616cCD +0.05 QOR; submitter 0x392f50b1955a827458A320205e19acf7C664f116 is not feeTo | none (not mined) |
| D3 recipient registers its ML-DSA-87 key with proof of possession (native tx, fee paid from the drip) | success | possessionProven=true | [59EFA5BAF136...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/59EFA5BAF1368F7335E0940B5E6395707C609CE48D3F8B8FC0C9FD5DD961D391) |
| D4 claim: the recipient signs with its registered ML-DSA-87 key; 0.1 QOR paid | success | gas 264003, fee 0.03861 QOR | [0xc5221e8243...](https://pocket-drop.vercel.app/check/0xc5221e8243c484f42e765d562ce6110edd0c34b5bf85f2e206e840891fce249a) |
| check: claim paid | info | recipient +0.1 QOR, link state 4 (4 = Claimed) | none (not mined) |
| I1 the sender Pocket creates a Confirmed link ("Someone I know") by intent | success | gas 389443, fee 0.05696 QOR | [0x53eaa375e3...](https://pocket-drop.vercel.app/check/0x53eaa375e3fe8b27052dc2f8d4aca3cbc1aa00f507640c09b0724aa0c5061712) |
| I2 an interceptor who got the link (r2) binds it to its own key | success | gas 382187, fee 0.05589 QOR | [0xe155b3fd9a...](https://pocket-drop.vercel.app/check/0xe155b3fd9acc0f87b9879d1eca9cc05ddf1fa47fc1d092db232504c65e15e0b0) |
| I3 the interceptor tries to claim before the sender checked the key; refused on chain (InvalidState Bound) | reverted | gas 450000, fee 0.06581 QOR | [0xd5ce51ca9d...](https://pocket-drop.vercel.app/check/0xd5ce51ca9d9bd6023930c08d98049ba3ec6c97289a551f308b7d6a6251115354) |
| I4 the sender sees a key it does not know and cancels; the escrow returns to its Pocket | success | gas 280171, fee 0.04098 QOR | [0x62c09f0072...](https://pocket-drop.vercel.app/check/0x62c09f007223d7b98c5ebe8eace27cf9160092ee8d112286a96862c3d57caae8) |
| check: cancel refund | info | Pocket +0.1 QOR (0.1 escrow; drip and fee were paid at the first bind) | none (not mined) |
| I5 the interceptor tries again after the cancel; refused on chain (InvalidState Cancelled) | reverted | gas 450000, fee 0.06581 QOR | [0x33cb09e7ca...](https://pocket-drop.vercel.app/check/0x33cb09e7ca71ed89ac62e7340d19e02e13ec0203d471ec9c6c70ddd88e1e9bfb) |
| P1 the sender Pocket hosts a Drop Pool (2 slots x 0.05 QOR) by intent | success | gas 378301, fee 0.05533 QOR | [0xbcf7bb794a...](https://pocket-drop.vercel.app/check/0xbcf7bb794a15d72ceb0d8b1be5755037172f9a421a2570c2cea57dbf71e50b9b) |
| P2 the recipient claims a slot of pool r1 (link-key signature + its own signature) | success | gas 518142, fee 0.07578 QOR | [0x9c01f4ab2f...](https://pocket-drop.vercel.app/check/0x9c01f4ab2f6fd6285b17e644d43ca45f4efb8b03fc067406918911fafb457759) |
| P3 the host Pocket closes the pool; the unclaimed slot returns to the Pocket | success | gas 280237, fee 0.04098 QOR | [0x663f56c591...](https://pocket-drop.vercel.app/check/0x663f56c591628362f301cde7cb20988df345d8045c57edb834f40ebd7f29995d) |
| check: pool refund | info | Pocket +0.05 QOR | none (not mined) |
| E1 ERC-1271 (eth_call on the live Pocket): tagged, Pocket-bound approval | info | isValidSignature = 0x1626ba7e (valid) | none (not mined) |
| E2 ERC-1271 (eth_call on the live Pocket): the v5 untagged approval of the same hash | info | isValidSignature = 0xffffffff (refused) | none (not mined) |
| E3 an ERC-1271 approval of a spend-intent digest, submitted as that spend (eth_call) | info | refused: Execution reverted for an unknown reason. | none (not mined) |

## v5.2 deploy and live smoke (26 Nov 2026, our own accounts, Diana testnet, v5.2 prod and lab instances)

v5.2 = v5.1 + finalize access control (the owner, a guardian or the approved new owner signs a finalize authorization with ML-DSA-87; the unanimous path refuses the old owner), a vault reentrancy lock on the external-call functions, a Payout lock assertion, explicit drip bounds, zero-address and target checks and NatSpec on every external function; see docs/V5_2.md. v5.2 PROD: router `0xe0a2679ae760a843880489c8cf8da15c00559a88`, factory `0x8aa57c26fb2ce4389c7732ab7876265dbb9e5278`, vault implementation `0x02375366fc06356e0020c93fbe9d5d8fcbeb4f16`, PocketDrop `0xf0103854937897d6d117f947046d53fbc66a2639`, DropPool `0xab3ac2fedb07c1e419ea86f41d49d417dd10dbf9`. v5.2 LAB: router `0xa52d5c5eeb65e564f5a76cc6cc8f518c735c7bee`, factory `0x40e163c011197ea2de23bcbffc64e7150a8e2a20`. Run: `node script/smoke-v52.mjs` (2026-11-26T02:01:09.878Z). Submitter: the deployer EVM account. Every account is a builder test account; the recipient and the interceptor started with 0 QOR. F1, I3, I5, R3, R4, R5 and U2 are mined transactions sent with a fixed gas limit so the refusal is on chain; each revert was decoded by replaying the call at the previous block. E1 to E3 and R6 are eth_calls. R0 to U3 run on the LAB instance (60 s recovery, 180 s unanimous delay) through the lab router, the way the relayer submits them. Deployer spend: 2.9563 QOR (fees, the 0.75 QOR Pocket funding and 0.3 QOR for three key registrations). The deployer closed its EVM window at the end.

| step | status | outcome / custom error | tx |
|---|---|---|---|
| deployer opens a 40-tx EVM window (hybrid-signed native tx) | success | native tx, code 0 | [9EA139D4D939...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/9EA139D4D93910851B34FAA9BD508FB1DA01DFA39C3E8714DAD9037DDC7FA2CC) |
| builder test accounts (fresh, empty) | info | recipient 0x549742778076E62d1E64D46B42e283e5581f5a0b, interceptor 0xD4feCE33E2cC619231eEDC804cf9C67B1F0E4B3A; balances 0 / 0 QOR | none (not mined) |
| S1 fund the sender Pocket address before it exists (0.75 QOR) | success | gas 21000, fee 0.00307 QOR | [0x3947fbbdd3...](https://pocket-drop.vercel.app/check/0x3947fbbdd3b7364596e7a1ad242fd5708126a77865830305b136e14c032878fd) |
| D1 router.deployAndRelay: deploys the v5.2 Pocket and creates an Open drop link (0.1 QOR, 0.1 drip, 0.05 delivery fee) by ML-DSA-87 intent | success | gas 650067, fee 0.09507 QOR | [0x94ffb825b1...](https://pocket-drop.vercel.app/check/0x94ffb825b164747f4c8f7e055b167d5d25bb9da87f238b19a7ae652adab85878) |
| link created | info | v5.2 prod link id 1 (app link id s1), sender Pocket 0x1197A9CE91edeFb09E2855925CBc8EBC3DF4B081 | none (not mined) |
| F1 front-run attempt: the signed bind copied with feeTo changed to the copier; refused on chain (BadLinkSignature), nothing paid | reverted | gas 450000, fee 0.06581 QOR; decoded revert: BadLinkSignature | [0xf32d8ba7bb...](https://pocket-drop.vercel.app/check/0xf32d8ba7bbbd0615f29a834a813717abadca7d591ecdbc3ce451bb8fa6535c57) |
| D2 bind: the link key signs recipient, payout address and feeTo; the 0.1 QOR drip lands in the empty recipient account, the 0.05 QOR fee goes to the signed feeTo | success | gas 385205, fee 0.05634 QOR | [0xbb47f30657...](https://pocket-drop.vercel.app/check/0xbb47f306576e12c1d5d60d7a5cc2a8440b7f9151f66b96a799d056f82e209333) |
| check: fee went to the signed feeTo, not to the submitter | info | feeTo 0xF6e6fb2d33Bef3043682658E2b69F3a2F8616cCD +0.05 QOR; submitter 0x392f50b1955a827458A320205e19acf7C664f116 is not feeTo | none (not mined) |
| D3 recipient registers its ML-DSA-87 key with proof of possession (native tx, fee paid from the drip) | success | possessionProven=true | [7221227E920C...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/7221227E920C982CA3828C388BE036369FA3BF01822EDA432023D8498B1EA75F) |
| D4 claim: the recipient signs with its registered ML-DSA-87 key; 0.1 QOR paid | success | gas 265674, fee 0.03885 QOR | [0x689a5e37c5...](https://pocket-drop.vercel.app/check/0x689a5e37c5121650d517a99f1e9376139675a690b6ca311ca4d36648328acff4) |
| check: claim paid | info | recipient +0.1 QOR, link state 4 (4 = Claimed) | none (not mined) |
| I1 the sender Pocket creates a Confirmed link ("Someone I know") by intent | success | gas 391960, fee 0.05732 QOR | [0x7ccd72da14...](https://pocket-drop.vercel.app/check/0x7ccd72da14ca3d974ae26b86b624823402c729b15548e5f05926923102a38e15) |
| I2 an interceptor who got the link (s2) binds it to its own key | success | gas 385181, fee 0.05633 QOR | [0x344f3f7e1e...](https://pocket-drop.vercel.app/check/0x344f3f7e1ec5c78e120dd0e1ac60a9392a9423ca774b45b8bfd5c7e91c7a14be) |
| I3 the interceptor tries to claim before the sender checked the key; refused on chain (InvalidState Bound) | reverted | gas 450000, fee 0.06581 QOR; decoded revert: InvalidState(Bound) | [0x2cfa0b93ff...](https://pocket-drop.vercel.app/check/0x2cfa0b93ffbf082f4318c19a108e8a003cf329f33db4ef7002686c6880d6a235) |
| I4 the sender sees a key it does not know and cancels; the escrow returns to its Pocket | success | gas 284437, fee 0.04160 QOR | [0xe643d8a584...](https://pocket-drop.vercel.app/check/0xe643d8a584de98b670cce862153ed217d8fef8b26983d3393f3e9aa272b85410) |
| check: cancel refund | info | Pocket +0.1 QOR (0.1 escrow; drip and fee were paid at the first bind) | none (not mined) |
| I5 the interceptor tries again after the cancel; refused on chain (InvalidState Cancelled) | reverted | gas 450000, fee 0.06581 QOR; decoded revert: InvalidState(Cancelled) | [0x4831b58867...](https://pocket-drop.vercel.app/check/0x4831b588679a73069059f1eb02dd2ba6e08a7d459d5a4403a32a89bf8cccb60c) |
| P1 the sender Pocket hosts a Drop Pool (2 slots x 0.05 QOR) by intent | success | gas 380726, fee 0.05568 QOR | [0xa6c056acce...](https://pocket-drop.vercel.app/check/0xa6c056acce11f4f198762033d40d7b9bab4a62f69f64c1cfc082cd468e43d1b0) |
| P2 the recipient claims a slot of pool s1 (link-key signature + its own signature) | success | gas 520041, fee 0.07606 QOR | [0x6bbe38fbec...](https://pocket-drop.vercel.app/check/0x6bbe38fbec3afbb52f74a88afffbf97ce4075fdb596a49d4ceacc71bcd1e052c) |
| P3 the host Pocket closes the pool; the unclaimed slot returns to the Pocket | success | gas 284435, fee 0.04160 QOR | [0x2c73c3cfee...](https://pocket-drop.vercel.app/check/0x2c73c3cfee7202ec0ac60daf4857deb1df29b23ce9aee7f8baefc4143a520cad) |
| check: pool refund | info | Pocket +0.05 QOR | none (not mined) |
| E1 ERC-1271 (eth_call on the live Pocket): tagged, Pocket-bound approval | info | isValidSignature = 0x1626ba7e (valid) | none (not mined) |
| E2 ERC-1271 (eth_call on the live Pocket): the v5 untagged approval of the same hash | info | isValidSignature = 0xffffffff (refused) | none (not mined) |
| E3 an ERC-1271 approval of a spend-intent digest, submitted as that spend (eth_call) | info | refused: Execution reverted for an unknown reason. | none (not mined) |
| R0 fund the guardian 1 account for its key registration (0.1 QOR) | success | gas 21000, fee 0.00307 QOR | [0xb566c19e6a...](https://pocket-drop.vercel.app/check/0xb566c19e6a1e973a03f5dd4e0fa17ac6e6c03fc0b4e0531d200d950803348500) |
| R0 the guardian 1 registers its ML-DSA-87 key with proof of possession (native tx) | success | possessionProven=true | [61865B6AB6A5...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/61865B6AB6A53FCC6427DC2A016F983957EBF9404F5B1276DC5310D07E265E24) |
| R0 fund the guardian 2 account for its key registration (0.1 QOR) | success | gas 21000, fee 0.00307 QOR | [0x08ceb8f14d...](https://pocket-drop.vercel.app/check/0x08ceb8f14d0cf2c50cad2aee5644ac84f69d673aa0d4b63c1a580f3ec28da9ba) |
| R0 the guardian 2 registers its ML-DSA-87 key with proof of possession (native tx) | success | possessionProven=true | [02F09C09F123...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/02F09C09F1238DFEF11D06DC8AD4017F385697CDE235C8CDA8E74F81FF07ED32) |
| R0 fund the new owner account for its key registration (0.1 QOR) | success | gas 21000, fee 0.00307 QOR | [0xe36d81eefb...](https://pocket-drop.vercel.app/check/0xe36d81eefbc8def760eb60de6ec49a5d4fd9fd49b2048bc0851cd23cbe0bf042) |
| R0 the new owner registers its ML-DSA-87 key with proof of possession (native tx) | success | possessionProven=true | [EEA2C29D42B5...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EEA2C29D42B56DD4C7D32E953B9B2285DB7BAE6DD4D46A301645290C7DFD1ACF) |
| R1 deploy a LAB Pocket owned by the deployer key with guardians G1, G2 (2 of 2) | success | gas 290080, fee 0.04242 QOR | [0x54841b86ae...](https://pocket-drop.vercel.app/check/0x54841b86ae4d7f8e5a238001f68cd15288fd12a5c5dd97d876867b08c9d6948c) |
| lab Pocket | info | 0xD72e8b33F4886790DD1060a3da2DcD5092391bB8, owner 0x392f50b1955a827458A320205e19acf7C664f116, guardians 0xF12308b2986551aBCFe12ebd63f949F650B7e448, 0xEA3D605da364679Bc0793F64b656442FF8CDea53, threshold 2 | none (not mined) |
| R2 guardians G1 + G2 propose a threshold recovery of the lab Pocket to the new owner N (ML-DSA-87 signatures) | success | gas 543875, fee 0.07954 QOR | [0x7e6db471fb...](https://pocket-drop.vercel.app/check/0x7e6db471fbd00387f0f95f1bffd219e0d212191382f94f01f1780c77bba60d43) |
| R3 ATTACK finalize before the 60 s recovery delay, even with the new owner's valid authorization: refused (TooEarly) | reverted | gas 1250000, fee 0.18281 QOR; decoded revert: TooEarly | [0x679e36b3cb...](https://pocket-drop.vercel.app/check/0x679e36b3cb1990dfa503b1545f51fcb67b3ed5e5b88ad83dbde5458c6ae7974f) |
| R4 ATTACK an unrelated account (the interceptor) signs a finalize authorization for itself: refused (NotAuthorized) | reverted | gas 1250000, fee 0.18281 QOR; decoded revert: NotAuthorized | [0xe44212b3c8...](https://pocket-drop.vercel.app/check/0xe44212b3c8b5358323702b8b1a883227be5b365191ed091317b5c8dfa7e4cc93) |
| R5 ATTACK a finalize that names guardian G1 as authorizer but carries another key's signature: refused (BadSignature) | reverted | gas 1250000, fee 0.18281 QOR; decoded revert: BadSignature | [0x743e98ad01...](https://pocket-drop.vercel.app/check/0x743e98ad0171a74c9f896f1c2602259d55218d595c07b17ae4dd4544085a370e) |
| R6 a finalize authorization whose deadline has passed (eth_call) | info | refused: Execution reverted for an unknown reason. | none (not mined) |
| R7 the approved new owner N finalizes the recovery with its own ML-DSA-87 authorization: owner is now N | success | gas 305695, fee 0.04471 QOR | [0x6c1e0a0039...](https://pocket-drop.vercel.app/check/0x6c1e0a0039e96b0911b8d884cb2c452297cfa0a00cf7287373802e571b1ec2a7) |
| check: threshold finalize | info | owner 0xdC59987bC3A1A6741B242340Da4755dd1FA0D8c6; RecoveryFinalizeAuthorized(authorizer 0xdC59987bC3A1A6741B242340Da4755dd1FA0D8c6, nonce 1, unanimous false) | none (not mined) |
| U1 all guardians (G1 + G2) propose a unanimous recovery of the lab Pocket back to the deployer key (the Pocket freezes) | success | gas 524685, fee 0.07674 QOR | [0xdfe5da6260...](https://pocket-drop.vercel.app/check/0xdfe5da6260c277e3a29d8d70fa4caa3531cc53f78a4b6756e7c590bd2b03fc2f) |
| U2 ATTACK the current owner (N, the key a unanimous recovery replaces) authorizes the unanimous finalize: refused (NotAuthorized) | reverted | gas 1250000, fee 0.18281 QOR; decoded revert: NotAuthorized | [0x8eeb97cd6d...](https://pocket-drop.vercel.app/check/0x8eeb97cd6d3a572f0b0508fb63c6d4fd72ae068b9243f5f2b77682b91ab26c72) |
| U3 guardian G1 finalizes the unanimous recovery with its ML-DSA-87 authorization: owner is the deployer key again | success | gas 294562, fee 0.04308 QOR | [0x186e007b9f...](https://pocket-drop.vercel.app/check/0x186e007b9fd53b434752910af85478e8a1bf83adf072591af43ea20838fdc46c) |
| check: unanimous finalize | info | owner 0x392f50b1955a827458A320205e19acf7C664f116; RecoveryFinalizeAuthorized(authorizer 0xF12308b2986551aBCFe12ebd63f949F650B7e448, nonce 2, unanimous true) | none (not mined) |
| deployer closes its EVM window (hybrid-signed native tx) | success | live after: false | [B4801EB371F7...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/B4801EB371F7F836B2DAF776684CD3006A4CC0922F1BF2A480BFF1B2A0F0DE54) |

### v5.2 relay it yourself (run with our own accounts)

`node script/self-relay-v52.mjs` then `node script/self-relay-v52-finish.mjs` (the 0.3 QOR drip left the recipient 0.004 QOR short of its last fee, as on v5.1; the main test wallet topped it up by 0.08 QOR, logged below; the script now uses a 0.4 QOR drip). Each test account opened its own router-only EVM window and closed it. Evidence: frontend/evidence/v4/e2e/self-relay-v52.json.

| step | status | outcome | tx |
|---|---|---|---|
| recipient test account (fresh) | info | address 0x0F6E0F89a657A93E124dEeb1Ed59F22f4fBb719f | none (not mined) |
| main test wallet funds the sender Pocket address before it exists (1.0 QOR, hybrid MsgSend) | success | native, code 0 | [41B8E5244A63...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/41B8E5244A63BFC0B143A8DDEB4EC997EF4E417C0AAED3039F3B61A3800DD698) |
| sender opens its own EVM window, hybrid-signed, scoped to the v5.2 PocketRouter only (3 txs, 400 blocks) | success | native, code 0 | [536D94337CCF...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/536D94337CCF569473F882619297D5B3C0CE1D3665B48AC4F1EA2A1FE08C5A6B) |
| S1 sender submits router.deployAndRelay itself: deploys its Pocket and creates an Open link (ML-DSA-87 intent) | success | gas 633039, fee 0.09258 QOR | [0x00507e7486...](https://pocket-drop.vercel.app/check/0x00507e7486cc6364f1d7ba4d29e8ff571a772aa69821df8c31ccf0148aed1626) |
| S2 bind (link-key signature, feeTo = the sender who submits it) submitted by the sender; drip 0.3 QOR to the recipient account, payTo = recipient Pocket | success | gas 382753, fee 0.05598 QOR | [0xa74cf14325...](https://pocket-drop.vercel.app/check/0xa74cf1432595c29edeef6fd4f34de9dfd02278b0cd272ab1615206194df9a504) |
| sender closes its window (hybrid-signed); live after: false | success | native, code 0 | [1E9DB84C3B94...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/1E9DB84C3B9463E83FF9566B387D61B36C46AD40794329785ED59925D6D26860) |
| U1 recipient registers its ML-DSA-87 key with proof of possession (fee from the drip); possessionProven=true | success | native, code 0 | [9C9DD32888FA...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/9C9DD32888FA7F2F8FD7F542482F828A09FCF3C2EF71DC658FB7BB0F8948E1D1) |
| recipient opens its own EVM window, hybrid-signed, scoped to the v5.2 PocketRouter only (3 txs, 400 blocks) | success | native, code 0 | [858D6C836B68...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/858D6C836B683DF28DCA3694481888C2B9FD432BC1A8B8FB62301437D889C395) |
| U2 recipient submits its own claim through router.relay (ML-DSA-87 signature); 0.1 QOR into its Pocket | success | gas 290626, fee 0.04250 QOR | [0xeb1c8529d6...](https://pocket-drop.vercel.app/check/0xeb1c8529d6b8bd21a757a1a42b43ee692f17c14d2c7a84040ebac0d495e90190) |
| check: claim paid into the recipient Pocket | info | +0.1 QOR | none (not mined) |
| main test wallet tops up the recipient by 0.08 QOR for its last tx fee (the 0.3 QOR drip paid the key registration, the window and the claim; hybrid MsgSend) | success | native, code 0 | [73460F7EA6E5...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/73460F7EA6E5FA492398C635908FA7E6C63EE06090E28923C0CE534773F2505A) |
| U3 recipient submits its own first spend through router.deployAndRelay (deploys its Pocket, ML-DSA-87 spend intent, 0.05 QOR) | success | gas 506222, fee 0.07403 QOR | [0xabcb6e924d...](https://pocket-drop.vercel.app/check/0xabcb6e924d5eebe5f7f38aa3e39cfbc23e40fb4b0e1c05f8d094d3cf806606c4) |
| check: spend arrived | info | +0.05 QOR at 0x392f50b1955a827458A320205e19acf7C664f116 | none (not mined) |
| recipient closes its window (hybrid-signed); live after: false | success | native, code 0 | [EF7A97BCB4D4...](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EF7A97BCB4D48FFDDEC5A0A4DF3F41372318063DA505584FC6AE134107DA6168) |
