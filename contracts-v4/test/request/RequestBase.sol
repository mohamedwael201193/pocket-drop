// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {V4Base} from "../Base.t.sol";
import {PocketVault} from "../../src/PocketVault.sol";
import {PocketRequest} from "../../src/PocketRequest.sol";
import {IPocketRequest} from "../../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../../src/interfaces/IPocket.sol";
import {PqcLib} from "../../src/PqcLib.sol";

/// @notice PocketRequest (Ask by link) against the REAL v5.2 Pocket, factory and router code. The precompiles are the
///         suite's signature-real stand-ins (Base.t.sol): a signature passes only for the exact (key, sig, message)
///         triple a test registers, where the message is read from the Pocket itself (`intentDigest`,
///         `recoveryDigest`, `freezeDigest`). The real ML-DSA-87 suite (test-real) signs the same digests.
abstract contract RequestBase is V4Base {
    PocketRequest internal req;
    PocketVault internal pa; // owner OA, guardians G0/G1/G2, threshold 2, limit 2 QOR (the asker in most tests)
    PocketVault internal pb; // owner OB, no guardians, limit 5 QOR (a payer Pocket)
    uint256 internal sigN;
    address internal payerEoa = makeAddr("payer");

    uint8 internal constant ASK = 0x41;
    uint8 internal constant PAY = 0x50;
    bytes32 internal constant NOTE = keccak256("rent share, thanks");

    function setUp() public virtual override {
        super.setUp();
        req = new PocketRequest(IPocketFactory(FACTORY), 0.01 ether, 50 ether, 30 days);
        pa = pocketA();
        vm.deal(predict(cfgPB()), 20 ether);
        pb = deployPocket(cfgPB());
        vm.deal(payerEoa, 100 ether);
    }

    /// @dev Register `pk` as the signer of `m` with a fresh, unique 4627-byte signature.
    function _sig(bytes memory pk, bytes memory m) internal returns (bytes memory s) {
        s = new bytes(PqcLib.ML_DSA_87_SIG_LEN);
        s[0] = 0xa5;
        s[1] = bytes1(uint8(++sigN));
        s[2] = bytes1(uint8(sigN >> 8));
        vm.store(VERIFY_ADDR, keccak256(abi.encode(keccak256(abi.encode(pk, s, m)), uint256(0))), bytes32(uint256(1)));
    }

    /// @dev An owner intent of `v` signed by key fixture `key` over the Pocket's own digest (current nonce).
    function _intent(PocketVault v, string memory key, bytes32 action, bytes memory p)
        internal
        returns (uint256 dl, bytes memory s)
    {
        dl = block.timestamp + 1 hours;
        s = _sig(_pk(key), PqcLib.pqMessage(v.intentDigest(action, v.nonce(), dl, p)));
    }

    /// @dev ASK through the Pocket's createDrop (value 0), relayed by an outside submitter.
    function _ask(PocketVault v, string memory key, uint96 amount, uint64 expiry, bytes32 note)
        internal
        returns (uint256 id)
    {
        bytes memory p = abi.encode(address(req), note, ASK, expiry, amount, uint96(0), uint256(0));
        (uint256 dl, bytes memory s) = _intent(v, key, v.ACT_CREATE_DROP(), p);
        vm.prank(relayer);
        id = v.createDrop(address(req), note, ASK, expiry, amount, 0, 0, dl, s);
    }

    function _askA(uint96 amount) internal returns (uint256) {
        return _ask(pa, "OA", amount, uint64(block.timestamp + 1 days), NOTE);
    }

    /// @dev PAY from Pocket `v` through createDrop: the payer intent signs the request id and the amount.
    function _payFrom(PocketVault v, string memory key, uint256 id, uint96 amount, uint256 value)
        internal
        returns (uint256)
    {
        return _payFrom(v, key, id, amount, value, "");
    }

    /// @dev As above; a non-empty `expected` is armed with `vm.expectRevert` right before the Pocket call (after the
    ///      view calls that build the signature).
    function _payFrom(PocketVault v, string memory key, uint256 id, uint96 amount, uint256 value, bytes memory expected)
        internal
        returns (uint256)
    {
        bytes memory p = abi.encode(address(req), bytes32(id), PAY, uint64(0), amount, uint96(0), value);
        (uint256 dl, bytes memory s) = _intent(v, key, v.ACT_CREATE_DROP(), p);
        if (expected.length > 0) vm.expectRevert(expected);
        vm.prank(relayer);
        return v.createDrop(address(req), bytes32(id), PAY, 0, amount, 0, value, dl, s);
    }

    function _err(bytes4 sel) internal pure returns (bytes memory) {
        return abi.encodeWithSelector(sel);
    }

    function _status(uint256 id) internal view returns (IPocketRequest.PayStatus) {
        return req.payStatus(id);
    }

    function _refused(uint256 id, IPocketRequest.PayStatus st) internal pure returns (bytes memory) {
        return abi.encodeWithSelector(PocketRequest.PayRefused.selector, id, st);
    }
}
