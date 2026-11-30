// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {V4Base} from "../test/Base.t.sol";
import {PocketVault} from "../src/PocketVault.sol";
import {PocketRequest} from "../src/PocketRequest.sol";
import {IPocketRequest} from "../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../src/interfaces/IPocket.sol";
import {PqcLib} from "../src/PqcLib.sol";
import {RealPqcVerify} from "./RealPqcHarness.sol";

/// @notice Ask by link with REAL ML-DSA-87 (FOUNDRY_PROFILE=realcrypto): keys and signatures come from
///         script/ffi/mldsa.mjs and pqcVerify (0x0A01) is replaced by RealPqcVerify. Nothing is pre-approved: the
///         asker's and the payer's Pocket intents pass only if the real algorithm accepts them over the bytes the
///         v5.2 Pocket builds.
contract PocketRequestRealTest is V4Base {
    PocketRequest internal req;
    PocketVault internal asker; // owner ASKER
    PocketVault internal payer; // owner PAYER
    address internal constant ASKER = address(uint160(0xa5c0));
    address internal constant PAYER = address(uint160(0xbaa1));
    mapping(bytes32 => bytes) internal pkCache;

    function setUp() public override {
        super.setUp();
        vm.etch(VERIFY_ADDR, address(new RealPqcVerify()).code);
        keys.set(ASKER, true, 1, pkOf("asker"), true);
        keys.set(PAYER, true, 1, pkOf("payer"), true);
        address[] memory none = new address[](0);
        asker = PocketVault(payable(factory.deploy(ASKER, none, 0, 5 ether, bytes32(uint256(41)))));
        address pp = factory.predict(PAYER, none, 0, 5 ether, bytes32(uint256(50)));
        vm.deal(pp, 10 ether);
        payer = PocketVault(payable(factory.deploy(PAYER, none, 0, 5 ether, bytes32(uint256(50)))));
        req = new PocketRequest(IPocketFactory(FACTORY), 0.01 ether, 50 ether, 30 days);
    }

    function _seed(string memory name) internal pure returns (string memory) {
        return vm.toString(keccak256(bytes(string.concat("pocketdrop-realcrypto-ask-", name))));
    }

    function pkOf(string memory name) internal returns (bytes memory k) {
        bytes32 id = keccak256(bytes(name));
        k = pkCache[id];
        if (k.length != 0) return k;
        string[] memory cmd = new string[](4);
        cmd[0] = "node";
        cmd[1] = "script/ffi/mldsa.mjs";
        cmd[2] = "keygen";
        cmd[3] = _seed(name);
        k = abi.decode(vm.ffi(cmd), (bytes));
        pkCache[id] = k;
    }

    function signAs(string memory name, bytes32 digest) internal returns (bytes memory) {
        string[] memory cmd = new string[](5);
        cmd[0] = "node";
        cmd[1] = "script/ffi/mldsa.mjs";
        cmd[2] = "sign";
        cmd[3] = _seed(name);
        cmd[4] = vm.toString(PqcLib.pqMessage(digest));
        return abi.decode(vm.ffi(cmd), (bytes));
    }

    function _askCall(string memory signer, uint96 amount, uint64 exp) internal returns (bytes memory) {
        bytes32 note = keccak256("real ask");
        uint256 dl = block.timestamp + 1 hours;
        bytes memory p = abi.encode(address(req), note, uint8(0x41), exp, amount, uint96(0), uint256(0));
        bytes memory s = signAs(signer, asker.intentDigest(asker.ACT_CREATE_DROP(), asker.nonce(), dl, p));
        return abi.encodeCall(PocketVault.createDrop, (address(req), note, 0x41, exp, amount, 0, 0, dl, s));
    }

    function _payCall(string memory signer, uint256 id, uint96 amount) internal returns (bytes memory) {
        uint256 dl = block.timestamp + 1 hours;
        bytes memory p = abi.encode(address(req), bytes32(id), uint8(0x50), uint64(0), amount, uint96(0), uint256(amount));
        bytes memory s = signAs(signer, payer.intentDigest(payer.ACT_CREATE_DROP(), payer.nonce(), dl, p));
        return abi.encodeCall(PocketVault.createDrop, (address(req), bytes32(id), 0x50, 0, amount, 0, amount, dl, s));
    }

    function test_real_askThenPay_throughTheRouter() public {
        router.relay(address(asker), _askCall("asker", 1 ether, uint64(block.timestamp + 1 days)));
        IPocketRequest.Request memory r = req.getRequest(1);
        assertEq(r.ownerKeyHash, keccak256(pkOf("asker")));
        assertEq(r.payee, address(asker));
        router.relay(address(payer), _payCall("payer", 1, 1 ether));
        assertEq(address(asker).balance, 1 ether);
        assertEq(uint8(req.getRequest(1).state), uint8(IPocketRequest.State.Paid));
        assertEq(req.getRequest(1).payer, address(payer));
    }

    function test_real_askSignedByAnotherKeyIsRefused() public {
        bytes memory c = _askCall("payer", 1 ether, uint64(block.timestamp + 1 days));
        vm.expectRevert(PocketVault.BadSignature.selector);
        router.relay(address(asker), c);
        assertEq(req.requestCount(), 0);
    }

    function test_real_paySignedByAnotherKeyIsRefused() public {
        router.relay(address(asker), _askCall("asker", 1 ether, uint64(block.timestamp + 1 days)));
        bytes memory c = _payCall("asker", 1, 1 ether);
        vm.expectRevert(PocketVault.BadSignature.selector);
        router.relay(address(payer), c);
        assertEq(address(asker).balance, 0);
    }

    function test_real_payIntentForOneRequestCannotPayAnother() public {
        router.relay(address(asker), _askCall("asker", 1 ether, uint64(block.timestamp + 1 days)));
        router.relay(address(asker), _askCall("asker", 1 ether, uint64(block.timestamp + 1 days)));
        bytes memory c = _payCall("payer", 1, 1 ether);
        // re-point the signed call at request #2: the Pocket's digest changes, the real signature no longer verifies
        (,,,,,,, uint256 dl, bytes memory s) = abi.decode(
            _slice(c), (address, bytes32, uint8, uint64, uint96, uint96, uint256, uint256, bytes)
        );
        bytes memory forged = abi.encodeCall(
            PocketVault.createDrop, (address(req), bytes32(uint256(2)), 0x50, 0, 1 ether, 0, 1 ether, dl, s)
        );
        vm.expectRevert(PocketVault.BadSignature.selector);
        router.relay(address(payer), forged);
        assertEq(uint8(req.getRequest(2).state), uint8(IPocketRequest.State.Open));
    }

    function _slice(bytes memory c) internal pure returns (bytes memory out) {
        out = new bytes(c.length - 4);
        for (uint256 i; i < out.length; i++) {
            out[i] = c[i + 4];
        }
    }
}
