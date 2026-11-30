// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// src/interfaces/IPocket.sol

/// @notice The slice of PocketFactory that other contracts depend on.
interface IPocketFactory {
    /// @notice Whether `account` was deployed by this factory.
    /// @param account Address to check.
    /// @return True for factory-deployed Pockets.
    function isPocket(address account) external view returns (bool);

    /// @notice Address the Pocket for this config has (or will have).
    /// @param owner Pocket owner.
    /// @param guardians Guardian set.
    /// @param threshold Guardian threshold.
    /// @param dailyLimit Daily allowance in wei.
    /// @param userSalt User salt.
    /// @return The CREATE2 address.
    function predict(address owner, address[] calldata guardians, uint8 threshold, uint256 dailyLimit, bytes32 userSalt)
        external
        view
        returns (address);

    /// @notice Deploy and initialize the Pocket for this config.
    /// @param owner Pocket owner.
    /// @param guardians Guardian set.
    /// @param threshold Guardian threshold.
    /// @param dailyLimit Daily allowance in wei.
    /// @param userSalt User salt.
    /// @return The new Pocket.
    function deploy(address owner, address[] calldata guardians, uint8 threshold, uint256 dailyLimit, bytes32 userSalt)
        external
        returns (address);
}

/// @notice The slice of PocketDrop that a Pocket calls as the sender.
interface IPocketDropSender {
    /// @notice Create and fund a link with `msg.sender` as the sender.
    /// @param linkKeyHash keccak256 of the link's ML-DSA-87 key.
    /// @param mode 0 = Confirmed, 1 = Open.
    /// @param expiry Link expiry.
    /// @param drip Drip paid to the recipient on the first bind.
    /// @param relayerFee Relayer fee paid on the first bind.
    /// @return The new link id.
    function create(bytes32 linkKeyHash, uint8 mode, uint64 expiry, uint96 drip, uint96 relayerFee)
        external
        payable
        returns (uint256);

    /// @notice Sender confirms the recipient key of a Confirmed-mode link.
    /// @param linkId Link id.
    /// @param expectedRecipientKeyHash The key hash the sender checked.
    function confirmRecipient(uint256 linkId, bytes32 expectedRecipientKeyHash) external;

    /// @notice Sender cancels a link; the escrow returns to the sender.
    /// @param linkId Link id.
    function cancel(uint256 linkId) external;
}

/// @notice The slice of DropPool that a Pocket calls as the host.
interface IDropPoolHost {
    /// @notice Create and fund a pool with `msg.sender` as the host.
    /// @param linkKeyHash keccak256 of the pool's link key.
    /// @param slots Slot count.
    /// @param perSlot Amount per slot.
    /// @param expiry Pool expiry.
    /// @return The new pool id.
    function create(bytes32 linkKeyHash, uint32 slots, uint96 perSlot, uint64 expiry) external payable returns (uint256);

    /// @notice Close a pool; the unclaimed remainder returns to the host.
    /// @param poolId Pool id.
    function close(uint256 poolId) external;
}

/// @notice ERC-1271.
interface IERC1271 {
    /// @notice Whether `signature` is a valid approval of `hash` by this account.
    /// @param hash The approved hash.
    /// @param signature The signature.
    /// @return 0x1626ba7e when valid.
    function isValidSignature(bytes32 hash, bytes calldata signature) external view returns (bytes4);
}

// src/interfaces/IPocketRequest.sol

/// @title IPocketRequest
/// @notice Ask by link: a Pocket asks for QOR; anyone pays it; the money lands only in the Pocket whose ML-DSA-87 key
///         asked. The `create` / `confirmRecipient` / `cancel` shape is the one v5.2 Pockets already call through
///         `createDrop` / `confirmDrop` / `cancelDrop`, so existing Pockets drive it with their own ML-DSA-87 intents.
interface IPocketRequest {
    /// @notice Lifecycle of a request.
    enum State {
        None,
        Open,
        Paid,
        Cancelled
    }

    /// @notice Why `pay` would fail right now (`Ok` = it would pass, given the exact amount).
    enum PayStatus {
        Ok,
        NotOpen,
        Expired,
        OwnerChanged,
        KeyChanged,
        KeyNotUsable,
        Frozen
    }

    /// @notice One request. `payee` is the asking Pocket; `owner` / `ownerKeyHash` are its owner and pinned ML-DSA-87
    ///         key hash at ask time (the key the payer's 4 words are derived from).
    struct Request {
        address payee;
        uint64 expiry;
        State state;
        address owner;
        uint96 amount;
        bytes32 ownerKeyHash;
        bytes32 noteHash;
        address payer;
        uint64 askedAt;
        uint64 paidAt;
    }

    event Asked(
        uint256 indexed id,
        address indexed payee,
        address indexed owner,
        uint256 amount,
        uint64 expiry,
        bytes32 ownerKeyHash,
        bytes32 noteHash
    );
    event Paid(uint256 indexed id, address indexed payee, address indexed payer, uint256 amount);
    event Cancelled(uint256 indexed id, address indexed payee);

    /// @notice ASK (mode 0x41) or PAY (mode 0x50), shaped like `IPocketDropSender.create`.
    /// @param ref ASK: keccak256 of the note (0 = no note). PAY: the request id as bytes32.
    /// @param mode 0x41 = ASK, 0x50 = PAY.
    /// @param expiry ASK: request expiry (unix time). PAY: must be 0.
    /// @param amount ASK: amount asked. PAY: the amount the payer signed; must equal the request amount and msg.value.
    /// @param extra Must be 0 (the slot `relayerFee` takes in a drop).
    /// @return ASK: the new request id. PAY: the request id paid.
    function create(bytes32 ref, uint8 mode, uint64 expiry, uint96 amount, uint96 extra) external payable returns (uint256);

    /// @notice Pay request `id` from any account; msg.value must equal the asked amount.
    /// @param id Request id.
    function pay(uint256 id) external payable;

    /// @notice The payee Pocket cancels its own open request.
    /// @param id Request id.
    function cancel(uint256 id) external;

    /// @notice Not part of asking; always reverts `Unsupported`.
    function confirmRecipient(uint256 id, bytes32 expectedKeyHash) external;

    /// @notice Read a request.
    /// @param id Request id.
    /// @return The request (all zero for an unknown id).
    function getRequest(uint256 id) external view returns (Request memory);

    /// @notice Why paying `id` would fail now, re-reading the Pocket and `pqcKeyStatus`.
    /// @param id Request id.
    /// @return The first failing rule, or `Ok`.
    function payStatus(uint256 id) external view returns (PayStatus);
}

// src/PqcLib.sol

/// @title PqcLib
/// @notice Fail-closed wrappers around the QoreChain post-quantum precompiles.
/// @dev Both precompiles are called with raw `staticcall`. A failed call, short or malformed return data, or any
///      decode doubt yields `false` / `ok == false`. Nothing here ever reverts on bad input; callers decide which
///      custom error to raise. Tuple lengths are never assumed: the key-status return data is bounds-checked by hand.
///
///      - `pqcVerify(bytes pk, bytes sig, bytes msg) returns (bool)` at 0x0A01: pure ML-DSA-87 verification.
///      - `pqcKeyStatus(address) returns (bool registered, uint8 algoId, bytes pubkey, bool possessionProven)` at 0x0A02.
library PqcLib {
    /// @dev ML-DSA-87 verification precompile.
    address internal constant VERIFY_PRECOMPILE = 0x0000000000000000000000000000000000000a01;
    /// @dev PQC key-status precompile.
    address internal constant KEYS_PRECOMPILE = 0x0000000000000000000000000000000000000a02;
    /// @dev Algorithm id of ML-DSA-87 in the key registry.
    uint8 internal constant ALGO_ML_DSA_87 = 1;
    /// @dev Upper bound on a decoded public key (ML-DSA-87 keys are 2592 bytes); larger data is treated as malformed.
    uint256 internal constant MAX_PUBKEY_LEN = 8192;
    /// @dev FIPS 204 ML-DSA-87 sizes. v5: enforced in the contract, not only by the precompile and the pinned key hash.
    uint256 internal constant ML_DSA_87_PK_LEN = 2592;
    uint256 internal constant ML_DSA_87_SIG_LEN = 4627;
    /// @dev The only key-status layout accepted (v5): the bytes field starts right after the 4-word head. Every
    ///      recorded Diana answer uses it (docs/PRECOMPILE_CONFORMANCE.md).
    uint256 internal constant KEY_STATUS_BYTES_OFFSET = 0x80;

    /// @notice Decoded result of `pqcKeyStatus`.
    /// @dev `ok == false` means the precompile call failed or its data was malformed; all other fields are then zero.
    struct KeyStatus {
        bool ok;
        bool registered;
        uint8 algoId;
        bool possessionProven;
        bytes pubkey;
    }

    /// @notice Verify an ML-DSA-87 signature through the precompile.
    /// @param pk Public key.
    /// @param sig Signature.
    /// @param message Signed message.
    /// @return valid True only if `pk` is 2592 bytes, `sig` is 4627 bytes and the precompile returned exactly one word
    ///         equal to 1. Wrong sizes return false without calling the precompile.
    function verify(bytes memory pk, bytes memory sig, bytes memory message) internal view returns (bool valid) {
        if (pk.length != ML_DSA_87_PK_LEN || sig.length != ML_DSA_87_SIG_LEN) return false;
        (bool success, bytes memory ret) =
            VERIFY_PRECOMPILE.staticcall(abi.encodeWithSignature("pqcVerify(bytes,bytes,bytes)", pk, sig, message));
        if (!success || ret.length != 32) return false;
        uint256 word;
        assembly ("memory-safe") {
            word := mload(add(ret, 32))
        }
        return word == 1;
    }

    /// @notice Read and decode an account's PQC key status.
    /// @param account Account to look up.
    /// @return st Decoded status; `st.ok` is false if anything about the call or the data is doubtful.
    function keyStatus(address account) internal view returns (KeyStatus memory st) {
        (bool success, bytes memory ret) =
            KEYS_PRECOMPILE.staticcall(abi.encodeWithSignature("pqcKeyStatus(address)", account));
        if (!success) return st;
        uint256 n = ret.length;
        // 4 head words + the bytes length word.
        if (n < 160) return st;

        uint256 registered;
        uint256 algo;
        uint256 offset;
        uint256 possession;
        assembly ("memory-safe") {
            registered := mload(add(ret, 32))
            algo := mload(add(ret, 64))
            offset := mload(add(ret, 96))
            possession := mload(add(ret, 128))
        }
        if (registered > 1 || possession > 1 || algo > type(uint8).max) return st;
        // v5: the dynamic part must start exactly after the head (canonical ABI layout, no gap, no overlap).
        if (offset != KEY_STATUS_BYTES_OFFSET) return st;

        uint256 len;
        assembly ("memory-safe") {
            len := mload(add(add(ret, 32), offset))
        }
        // v5: the return data must be exactly head + length word + the key padded to a whole word (no trailing data).
        if (len > MAX_PUBKEY_LEN || n != 160 + ((len + 31) / 32) * 32) return st;

        bytes memory pk = new bytes(len);
        assembly ("memory-safe") {
            let src := add(add(ret, 64), offset)
            let dst := add(pk, 32)
            for { let i := 0 } lt(i, len) { i := add(i, 32) } { mstore(add(dst, i), mload(add(src, i))) }
        }
        st.ok = true;
        st.registered = registered == 1;
        st.algoId = uint8(algo);
        st.possessionProven = possession == 1;
        st.pubkey = pk;
    }

    /*//////////////////////////////////////////////////////////////
                 PREFIXED, PURPOSE-TAGGED MESSAGES (v5.1)
    //////////////////////////////////////////////////////////////*/

    /// @dev QoreX signs `"qorechain-msg-v1|" + chainId + "|" + data` (qoresign `messagePqSignBytes`). Every digest the
    ///      contracts check is signed as that byte string, so QoreX users and browser-key users share one path.
    string internal constant MSG_PREFIX = "qorechain-msg-v1|";
    /// @dev Cosmos chain id string used in the prefix (Diana testnet).
    string internal constant CHAIN_ID_STR = "qorechain-diana";

    /// @dev v5.1 (F2): approvals of an OUTSIDE hash are signed as `<tag>:0x<digest hex>`, protocol messages (owner
    ///      intents, guardian approvals, link and claim signatures) as plain `0x<digest hex>`. The two byte layouts can
    ///      never be equal (after the chain id one starts with "0x", the other with a tag), so an ERC-1271 or PqGuard
    ///      approval of a hash chosen by some app can never be replayed as a Pocket intent, and vice versa. Protocol
    ///      digests are separated from each other by their own domain strings and action tags inside the hash.
    /// @dev ERC-1271 approvals of a Pocket (`PocketVault.isValidSignature`, over `erc1271Digest`).
    string internal constant TAG_ERC1271 = "pocket-erc1271-v1";
    /// @dev PqGuard approvals by a plain PoP-proven account (over `PqGuard.approvalDigest`).
    string internal constant TAG_PQGUARD = "pqguard-v1";

    /// @notice Why a key check failed; `Ok` means the account has a usable, proven ML-DSA-87 key.
    enum KeyCheck {
        Ok,
        Unavailable,
        NotRegistered,
        UnsupportedAlgo,
        NotProven,
        KeyMismatch,
        BadKeyLength
    }

    error KeyUnavailable();
    error NotRegistered();
    error UnsupportedAlgo();
    error PossessionNotProven();
    error KeyMismatch();
    error BadKeyLength();

    /// @notice The exact bytes a key signs for a protocol `digest` (owner intent, guardian approval, link or claim).
    /// @dev Layout: `qorechain-msg-v1|qorechain-diana|0x<64 lowercase hex chars>`. The hex is the digest as produced by
    ///      viem `keccak256`. Unchanged since v4.
    /// @param digest The 32-byte digest being approved.
    /// @return The message bytes passed to `pqcVerify`.
    function pqMessage(bytes32 digest) internal pure returns (bytes memory) {
        return bytes.concat(bytes(MSG_PREFIX), bytes(CHAIN_ID_STR), "|", _hex(digest));
    }

    /// @notice The exact bytes a key signs to approve an outside `digest` under purpose `tag` (ERC-1271, PqGuard).
    /// @dev Layout: `qorechain-msg-v1|qorechain-diana|<tag>:0x<64 lowercase hex chars>` (v5.1, F2).
    /// @param tag `TAG_ERC1271` or `TAG_PQGUARD`.
    /// @param digest The 32-byte digest being approved.
    /// @return The message bytes passed to `pqcVerify`.
    function pqMessage(string memory tag, bytes32 digest) internal pure returns (bytes memory) {
        return bytes.concat(bytes(MSG_PREFIX), bytes(CHAIN_ID_STR), "|", bytes(tag), ":", _hex(digest));
    }

    /// @dev `0x` + 64 lowercase hex chars of `digest`.
    function _hex(bytes32 digest) private pure returns (bytes memory out) {
        out = new bytes(66);
        out[0] = "0";
        out[1] = "x";
        bytes16 alphabet = "0123456789abcdef";
        for (uint256 i; i < 32; i++) {
            uint8 b = uint8(digest[i]);
            out[2 + 2 * i] = alphabet[b >> 4];
            out[3 + 2 * i] = alphabet[b & 0x0f];
        }
    }

    /// @notice Check that `account` has a registered, proof-of-possession ML-DSA-87 key (and, if `pinned != 0`, that its
    ///         hash equals `pinned`).
    /// @param account Account whose registry entry is read.
    /// @param pinned Expected keccak256 of the key, or zero for any key.
    /// @return code `KeyCheck.Ok` or the first failing rule.
    /// @return pk The registered key when `code == Ok`, else empty.
    function checkKey(address account, bytes32 pinned) internal view returns (KeyCheck code, bytes memory pk) {
        KeyStatus memory ks = keyStatus(account);
        if (!ks.ok) return (KeyCheck.Unavailable, pk);
        if (!ks.registered) return (KeyCheck.NotRegistered, pk);
        if (ks.algoId != ALGO_ML_DSA_87) return (KeyCheck.UnsupportedAlgo, pk);
        if (ks.pubkey.length != ML_DSA_87_PK_LEN) return (KeyCheck.BadKeyLength, pk);
        if (!ks.possessionProven) return (KeyCheck.NotProven, pk);
        if (pinned != bytes32(0) && keccak256(ks.pubkey) != pinned) return (KeyCheck.KeyMismatch, pk);
        return (KeyCheck.Ok, ks.pubkey);
    }

    /// @notice Same as `checkKey` but reverts with a specific error unless the key is usable.
    /// @param account Account whose registry entry is read.
    /// @param pinned Expected keccak256 of the key, or zero for any key.
    /// @return pk The registered 2592-byte ML-DSA-87 key.
    function requireKey(address account, bytes32 pinned) internal view returns (bytes memory pk) {
        KeyCheck code;
        (code, pk) = checkKey(account, pinned);
        if (code == KeyCheck.Unavailable) revert KeyUnavailable();
        if (code == KeyCheck.NotRegistered) revert NotRegistered();
        if (code == KeyCheck.UnsupportedAlgo) revert UnsupportedAlgo();
        if (code == KeyCheck.NotProven) revert PossessionNotProven();
        if (code == KeyCheck.KeyMismatch) revert KeyMismatch();
        if (code == KeyCheck.BadKeyLength) revert BadKeyLength();
    }

    /// @notice Verify `sig` over `message` with the key currently registered for `account`.
    /// @dev False (never a revert) when the key is missing, unproven, not ML-DSA-87, or the signature is wrong.
    /// @param account Signer account.
    /// @param message Full message bytes (see `pqMessage`).
    /// @param sig ML-DSA-87 signature.
    /// @return True only for a valid signature by a usable key.
    function verifyFor(address account, bytes memory message, bytes memory sig) internal view returns (bool) {
        return verifyForKey(account, bytes32(0), message, sig);
    }

    /// @notice As `verifyFor`, additionally requiring `keccak256(registered key) == pinned` when `pinned != 0`.
    /// @param account Signer account.
    /// @param pinned Expected keccak256 of the key, or zero for any key.
    /// @param message Full message bytes (see `pqMessage`).
    /// @param sig ML-DSA-87 signature.
    /// @return True only for a valid signature by a usable key with the pinned hash.
    function verifyForKey(address account, bytes32 pinned, bytes memory message, bytes memory sig)
        internal
        view
        returns (bool)
    {
        (KeyCheck code, bytes memory pk) = checkKey(account, pinned);
        if (code != KeyCheck.Ok) return false;
        return verify(pk, sig, message);
    }
}

// src/PocketRequest.sol

/// @notice The read-only part of a v5.2 Pocket this contract relies on.
interface IPocketView {
    function owner() external view returns (address);
    function ownerKeyHash() external view returns (bytes32);
    function frozen() external view returns (bool);
}

/// @title PocketRequest (Ask by link)
/// @notice A Pocket asks for QOR; anyone pays the request; the QOR goes straight to the asking Pocket, and only while
///         that Pocket is still owned by the same account with the same proven ML-DSA-87 key it had when it asked.
/// @dev Additive to Pocket Drop v5.2: nothing in v5.2 changes. A v5.2 Pocket already calls `create`, `confirmRecipient`
///      and `cancel` on any drop-shaped contract after its owner's ML-DSA-87 intent passes `pqcVerify` and
///      `pqcKeyStatus` (`PocketVault.createDrop` / `confirmDrop` / `cancelDrop`). This contract gives those calls a
///      meaning:
///        - ASK:    `create(noteHash, 0x41, expiry, amount, 0)` with no value, only from a factory Pocket;
///        - PAY:    `create(bytes32(id), 0x50, 0, amount, 0)` with value == amount (a payer Pocket, whose intent signs
///                  the id and the amount), or `pay(id)` from any account;
///        - CANCEL: `cancel(id)`, only from the payee Pocket.
///      At pay time the Pocket and the key registry are read again (owner, pinned key hash, freeze, `pqcKeyStatus`).
///      No owner, no admin, no upgradeability; it holds no QOR between transactions.
contract PocketRequest is IPocketRequest {
    /// @notice `mode` of an ask.
    uint8 public constant MODE_ASK = 0x41;
    /// @notice `mode` of a payment.
    uint8 public constant MODE_PAY = 0x50;

    /// @notice Factory whose Pockets may ask (v5.2 production or lab).
    IPocketFactory public immutable factory;
    /// @notice Smallest amount that can be asked.
    uint256 public immutable minAmount;
    /// @notice Largest amount that can be asked.
    uint256 public immutable maxAmount;
    /// @notice Longest a request may stay open.
    uint256 public immutable maxExpiry;

    /// @notice Number of requests made (ids start at 1).
    uint256 public requestCount;
    mapping(uint256 => Request) internal _requests;
    uint256 private _lock = 1;

    error ZeroAddress();
    error BadParams();
    error BadMode();
    error NotPocket();
    error NotPayee();
    error Unsupported();
    error BadAmount();
    error BadExpiry();
    error SelfPay();
    error SendFailed();
    error Reentrancy();
    /// @notice Paying `id` is refused; `status` says why (see `PayStatus`).
    error PayRefused(uint256 id, PayStatus status);
    /// @notice The asking Pocket's owner has no usable ML-DSA-87 key (`code` = `PqcLib.KeyCheck`).
    error AskerKeyNotUsable(uint8 code);

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    /// @param factory_ The v5.2 PocketFactory whose Pockets may ask.
    /// @param minAmount_ Smallest amount (wei).
    /// @param maxAmount_ Largest amount (wei, at most uint96).
    /// @param maxExpiry_ Longest lifetime (seconds).
    constructor(IPocketFactory factory_, uint256 minAmount_, uint256 maxAmount_, uint256 maxExpiry_) {
        if (address(factory_) == address(0) || address(factory_).code.length == 0) revert ZeroAddress();
        if (minAmount_ == 0 || maxAmount_ < minAmount_ || maxAmount_ > type(uint96).max || maxExpiry_ == 0) {
            revert BadParams();
        }
        factory = factory_;
        minAmount = minAmount_;
        maxAmount = maxAmount_;
        maxExpiry = maxExpiry_;
    }

    /// @inheritdoc IPocketRequest
    function create(bytes32 ref, uint8 mode, uint64 expiry, uint96 amount, uint96 extra)
        external
        payable
        nonReentrant
        returns (uint256)
    {
        if (extra != 0) revert BadParams();
        if (mode == MODE_ASK) return _ask(ref, expiry, amount);
        if (mode == MODE_PAY) {
            if (expiry != 0) revert BadParams();
            uint256 id = uint256(ref);
            if (amount != _requests[id].amount) revert BadAmount();
            _pay(id);
            return id;
        }
        revert BadMode();
    }

    /// @inheritdoc IPocketRequest
    function pay(uint256 id) external payable nonReentrant {
        _pay(id);
    }

    /// @inheritdoc IPocketRequest
    function cancel(uint256 id) external nonReentrant {
        Request storage r = _requests[id];
        if (r.state != State.Open) revert PayRefused(id, PayStatus.NotOpen);
        if (msg.sender != r.payee) revert NotPayee();
        r.state = State.Cancelled;
        emit Cancelled(id, msg.sender);
    }

    /// @inheritdoc IPocketRequest
    function confirmRecipient(uint256, bytes32) external pure {
        revert Unsupported();
    }

    /// @inheritdoc IPocketRequest
    function getRequest(uint256 id) external view returns (Request memory) {
        return _requests[id];
    }

    /// @inheritdoc IPocketRequest
    function payStatus(uint256 id) public view returns (PayStatus) {
        Request storage r = _requests[id];
        if (r.state != State.Open) return PayStatus.NotOpen;
        if (block.timestamp > r.expiry) return PayStatus.Expired;
        IPocketView p = IPocketView(r.payee);
        if (p.owner() != r.owner) return PayStatus.OwnerChanged;
        if (p.ownerKeyHash() != r.ownerKeyHash) return PayStatus.KeyChanged;
        (PqcLib.KeyCheck code,) = PqcLib.checkKey(r.owner, r.ownerKeyHash);
        if (code != PqcLib.KeyCheck.Ok) return PayStatus.KeyNotUsable;
        if (p.frozen()) return PayStatus.Frozen;
        return PayStatus.Ok;
    }

    /// @dev ASK from a factory Pocket: snapshot its owner and pinned key hash, require that key to be usable now.
    function _ask(bytes32 noteHash, uint64 expiry, uint96 amount) internal returns (uint256 id) {
        if (msg.value != 0) revert BadAmount();
        if (!factory.isPocket(msg.sender)) revert NotPocket();
        if (amount < minAmount || amount > maxAmount) revert BadAmount();
        if (expiry <= block.timestamp || expiry > block.timestamp + maxExpiry) revert BadExpiry();
        IPocketView p = IPocketView(msg.sender);
        address owner_ = p.owner();
        bytes32 keyHash = p.ownerKeyHash();
        (PqcLib.KeyCheck code,) = PqcLib.checkKey(owner_, keyHash);
        if (code != PqcLib.KeyCheck.Ok || keyHash == bytes32(0)) revert AskerKeyNotUsable(uint8(code));
        id = ++requestCount;
        _requests[id] = Request({
            payee: msg.sender,
            expiry: expiry,
            state: State.Open,
            owner: owner_,
            amount: amount,
            ownerKeyHash: keyHash,
            noteHash: noteHash,
            payer: address(0),
            askedAt: uint64(block.timestamp),
            paidAt: 0
        });
        emit Asked(id, msg.sender, owner_, amount, expiry, keyHash, noteHash);
    }

    /// @dev Checks (state, expiry, Pocket owner and key, key registry, freeze, exact amount), effects, then the transfer.
    function _pay(uint256 id) internal {
        PayStatus s = payStatus(id);
        if (s != PayStatus.Ok) revert PayRefused(id, s);
        Request storage r = _requests[id];
        if (msg.value != r.amount) revert BadAmount();
        if (msg.sender == r.payee) revert SelfPay();
        r.state = State.Paid;
        r.payer = msg.sender;
        r.paidAt = uint64(block.timestamp);
        emit Paid(id, r.payee, msg.sender, msg.value);
        // State is Paid and the lock is held before this call; the payee is a factory Pocket (its receive only logs).
        // forge-lint: disable-next-line(reentrancy-eth)
        (bool ok,) = r.payee.call{value: msg.value}("");
        if (!ok) revert SendFailed();
    }
}
