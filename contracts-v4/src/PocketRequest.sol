// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {PqcLib} from "./PqcLib.sol";
import {IPocketFactory} from "./interfaces/IPocket.sol";
import {IPocketRequest} from "./interfaces/IPocketRequest.sol";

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
