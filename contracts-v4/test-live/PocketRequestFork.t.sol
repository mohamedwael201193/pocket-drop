// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PocketVault} from "../src/PocketVault.sol";
import {PocketRouter} from "../src/PocketRouter.sol";
import {PocketRequest} from "../src/PocketRequest.sol";
import {IPocketRequest} from "../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../src/interfaces/IPocket.sol";
import {PqcLib} from "../src/PqcLib.sol";
import {MockPqcKeys} from "../test/mocks/MockPqc.sol";
import {LivePrecompile} from "./LivePrecompile.sol";

/// @notice Fork of Diana (FOUNDRY_PROFILE=live): PocketRequest against the DEPLOYED v5.2 production factory, vault
///         implementation and router bytecode (read from the chain, not rebuilt). A forked EVM has no QoreChain
///         precompiles, so 0x0A01 / 0x0A02 are bridged to the live ones with eth_call (LivePrecompile).
contract PocketRequestForkTest is Test {
    address internal constant VERIFY_ADDR = address(uint160(0x0a01));
    address internal constant KEYS_ADDR = address(uint160(0x0a02));
    IPocketFactory internal constant FACTORY = IPocketFactory(0x8Aa57c26FB2CE4389C7732aB7876265dBb9e5278);
    PocketRouter internal constant ROUTER = PocketRouter(payable(0xe0A2679aE760A843880489C8cf8dA15c00559a88));
    /// @dev Team deployer: ML-DSA-87 key registered with proof of possession on Diana.
    address internal constant DEPLOYER = 0x392f50b1955a827458A320205e19acf7C664f116;
    address internal constant NOBODY = address(uint160(uint256(keccak256("pocketdrop-unregistered"))));

    PocketRequest internal req;

    function setUp() public {
        vm.createSelectFork("diana");
        vm.etch(VERIFY_ADDR, address(new LivePrecompile(VERIFY_ADDR)).code);
        vm.etch(KEYS_ADDR, address(new LivePrecompile(KEYS_ADDR)).code);
        // in fork mode an etched address needs explicit cheatcode access for the bridge's vm.rpc
        vm.allowCheatcodes(VERIFY_ADDR);
        vm.allowCheatcodes(KEYS_ADDR);
        req = new PocketRequest(FACTORY, 0.01 ether, 50 ether, 30 days);
    }

    function _livePocket(address owner, uint256 salt) internal returns (PocketVault) {
        address[] memory none = new address[](0);
        return PocketVault(payable(FACTORY.deploy(owner, none, 0, 1 ether, bytes32(salt))));
    }

    function test_fork_deployedV52CodeIsWhatWeTarget() public view {
        assertGt(address(FACTORY).code.length, 0);
        assertTrue(ROUTER.isAllowed(address(FACTORY)) == false);
        assertEq(address(ROUTER.factory()), address(FACTORY));
    }

    function test_fork_askFromALivePocket_pinsTheLiveKey_andPays() public {
        PocketVault p = _livePocket(DEPLOYER, uint256(keccak256("ask-fork-1")));
        assertTrue(FACTORY.isPocket(address(p)));
        vm.prank(address(p));
        uint256 id = req.create(keccak256("fork"), 0x41, uint64(block.timestamp + 1 days), 0.5 ether, 0);
        IPocketRequest.Request memory r = req.getRequest(id);
        assertEq(r.owner, DEPLOYER);
        assertEq(r.ownerKeyHash, p.ownerKeyHash()); // = keccak256 of the key the live registry returns
        assertEq(uint8(req.payStatus(id)), uint8(IPocketRequest.PayStatus.Ok));
        address payer = makeAddr("fork-payer");
        vm.deal(payer, 1 ether);
        uint256 before = address(p).balance;
        vm.prank(payer);
        req.pay{value: 0.5 ether}(id);
        assertEq(address(p).balance, before + 0.5 ether);
    }

    function test_fork_aLivePocketOfAnotherFactoryOrAnEoaCannotAsk() public {
        vm.prank(DEPLOYER);
        vm.expectRevert(PocketRequest.NotPocket.selector);
        req.create(bytes32(0), 0x41, uint64(block.timestamp + 1 days), 0.5 ether, 0);
        // the PocketDrop contract itself is code, but not a factory Pocket
        vm.prank(0xf0103854937897d6D117F947046d53FBc66A2639);
        vm.expectRevert(PocketRequest.NotPocket.selector);
        req.create(bytes32(0), 0x41, uint64(block.timestamp + 1 days), 0.5 ether, 0);
    }

    function test_fork_unregisteredOwnerGetsNoPocket() public {
        address[] memory none = new address[](0);
        vm.expectRevert(PqcLib.NotRegistered.selector);
        FACTORY.deploy(NOBODY, none, 0, 1 ether, bytes32(uint256(1)));
    }
}

/// @notice Real ML-DSA-87 Pocket intents through the DEPLOYED v5.2 router and vault code, every signature checked by
///         the LIVE Diana pqcVerify (0x0A01). The key registry (0x0A02) is a local table because these test identities
///         are not registered on chain.
contract PocketRequestForkRealTest is Test {
    address internal constant VERIFY_ADDR = address(uint160(0x0a01));
    address internal constant KEYS_ADDR = address(uint160(0x0a02));
    IPocketFactory internal constant FACTORY = IPocketFactory(0x8Aa57c26FB2CE4389C7732aB7876265dBb9e5278);
    PocketRouter internal constant ROUTER = PocketRouter(payable(0xe0A2679aE760A843880489C8cf8dA15c00559a88));
    address internal constant ASKER = address(uint160(0xa5c0f0));
    address internal constant PAYER = address(uint160(0xbaa1f0));

    PocketRequest internal req;
    PocketVault internal asker;
    PocketVault internal payer;

    function _seed(string memory name) internal pure returns (string memory) {
        return vm.toString(keccak256(bytes(string.concat("pocketdrop-fork-ask-", name))));
    }

    function _ffi(string memory a, string memory b, string memory c) internal returns (bytes memory) {
        string[] memory cmd = new string[](bytes(c).length == 0 ? 4 : 5);
        cmd[0] = "node";
        cmd[1] = "script/ffi/mldsa.mjs";
        cmd[2] = a;
        cmd[3] = b;
        if (bytes(c).length != 0) cmd[4] = c;
        return abi.decode(vm.ffi(cmd), (bytes));
    }

    function setUp() public {
        vm.createSelectFork("diana");
        vm.etch(VERIFY_ADDR, address(new LivePrecompile(VERIFY_ADDR)).code);
        vm.etch(KEYS_ADDR, address(new MockPqcKeys()).code);
        vm.allowCheatcodes(VERIFY_ADDR);
        MockPqcKeys(KEYS_ADDR).set(ASKER, true, 1, _ffi("keygen", _seed("asker"), ""), true);
        MockPqcKeys(KEYS_ADDR).set(PAYER, true, 1, _ffi("keygen", _seed("payer"), ""), true);
        address[] memory none = new address[](0);
        asker = PocketVault(payable(FACTORY.deploy(ASKER, none, 0, 5 ether, bytes32(uint256(0xa5)))));
        address pp = FACTORY.predict(PAYER, none, 0, 5 ether, bytes32(uint256(0xba)));
        vm.deal(pp, 3 ether);
        payer = PocketVault(payable(FACTORY.deploy(PAYER, none, 0, 5 ether, bytes32(uint256(0xba)))));
        req = new PocketRequest(FACTORY, 0.01 ether, 50 ether, 30 days);
    }

    function _sign(string memory who, bytes32 digest) internal returns (bytes memory) {
        return _ffi("sign", _seed(who), vm.toString(PqcLib.pqMessage(digest)));
    }

    function _askViaRouter(uint96 amount) internal returns (uint256) {
        uint64 exp = uint64(block.timestamp + 1 days);
        uint256 dl = block.timestamp + 1 hours;
        bytes32 note = keccak256("fork real");
        bytes memory p = abi.encode(address(req), note, uint8(0x41), exp, amount, uint96(0), uint256(0));
        bytes memory s = _sign("asker", asker.intentDigest(asker.ACT_CREATE_DROP(), asker.nonce(), dl, p));
        ROUTER.relay(
            address(asker), abi.encodeCall(PocketVault.createDrop, (address(req), note, 0x41, exp, amount, 0, 0, dl, s))
        );
        return req.requestCount();
    }

    function _payViaRouter(uint256 id, uint96 amount) internal {
        uint256 dl = block.timestamp + 1 hours;
        bytes memory q = abi.encode(address(req), bytes32(id), uint8(0x50), uint64(0), amount, uint96(0), uint256(amount));
        bytes memory t = _sign("payer", payer.intentDigest(payer.ACT_CREATE_DROP(), payer.nonce(), dl, q));
        ROUTER.relay(
            address(payer),
            abi.encodeCall(PocketVault.createDrop, (address(req), bytes32(id), 0x50, 0, amount, 0, uint256(amount), dl, t))
        );
    }

    function test_forkReal_askAndPay_liveVerifierAcceptsBothIntents() public {
        uint256 id = _askViaRouter(1 ether);
        assertEq(req.getRequest(id).payee, address(asker));
        _payViaRouter(id, 1 ether);
        assertEq(address(asker).balance, 1 ether);
        assertEq(req.getRequest(id).payer, address(payer));
    }

    function test_forkReal_payerKeySigningForTheAskerIsRefusedByTheLiveVerifier() public {
        uint64 exp = uint64(block.timestamp + 1 days);
        uint256 dl = block.timestamp + 1 hours;
        bytes memory p = abi.encode(address(req), bytes32(0), uint8(0x41), exp, uint96(1 ether), uint96(0), uint256(0));
        bytes memory s = _sign("payer", asker.intentDigest(asker.ACT_CREATE_DROP(), asker.nonce(), dl, p));
        bytes memory c = abi.encodeCall(PocketVault.createDrop, (address(req), bytes32(0), 0x41, exp, 1 ether, 0, 0, dl, s));
        vm.expectRevert(PocketVault.BadSignature.selector);
        ROUTER.relay(address(asker), c);
    }
}
