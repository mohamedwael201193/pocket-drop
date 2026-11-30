// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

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
