// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RequestBase} from "./RequestBase.sol";
import {PocketVault} from "../../src/PocketVault.sol";
import {PocketRequest} from "../../src/PocketRequest.sol";
import {IPocketRequest} from "../../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../../src/interfaces/IPocket.sol";
import {PqcLib} from "../../src/PqcLib.sol";

contract PocketRequestAskTest is RequestBase {
    function test_ask_recordsSnapshotOfPocketOwnerAndKey() public {
        uint64 exp = uint64(block.timestamp + 1 days);
        vm.expectEmit(true, true, true, true, address(req));
        emit IPocketRequest.Asked(1, address(pa), OA, 1 ether, exp, keccak256(_pk("OA")), NOTE);
        uint256 id = _ask(pa, "OA", 1 ether, exp, NOTE);
        assertEq(id, 1);
        assertEq(req.requestCount(), 1);
        IPocketRequest.Request memory r = req.getRequest(id);
        assertEq(r.payee, address(pa));
        assertEq(r.owner, OA);
        assertEq(r.ownerKeyHash, keccak256(_pk("OA")));
        assertEq(r.ownerKeyHash, pa.ownerKeyHash());
        assertEq(r.amount, 1 ether);
        assertEq(r.expiry, exp);
        assertEq(r.noteHash, NOTE);
        assertEq(r.askedAt, block.timestamp);
        assertEq(uint8(r.state), uint8(IPocketRequest.State.Open));
        assertEq(r.payer, address(0));
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.Ok));
        assertEq(address(req).balance, 0);
    }

    function test_ask_consumesOneOwnerNonceAndNoAllowance() public {
        uint256 n = pa.nonce();
        uint256 left = pa.allowanceLeft();
        _askA(1 ether);
        assertEq(pa.nonce(), n + 1);
        assertEq(pa.allowanceLeft(), left);
    }

    function test_ask_throughTheV52Router() public {
        uint64 exp = uint64(block.timestamp + 1 days);
        bytes memory p = abi.encode(address(req), NOTE, ASK, exp, uint96(2 ether), uint96(0), uint256(0));
        (uint256 dl, bytes memory s) = _intent(pa, "OA", pa.ACT_CREATE_DROP(), p);
        bytes memory call_ =
            abi.encodeCall(PocketVault.createDrop, (address(req), NOTE, ASK, exp, uint96(2 ether), 0, 0, dl, s));
        vm.prank(relayer);
        bytes memory ret = router.relay(address(pa), call_);
        assertEq(abi.decode(ret, (uint256)), 1);
        assertEq(req.getRequest(1).payee, address(pa));
    }

    function test_ask_idsIncrease() public {
        assertEq(_askA(1 ether), 1);
        assertEq(_askA(1 ether), 2);
        assertEq(_ask(pb, "OB", 0.5 ether, uint64(block.timestamp + 1 hours), bytes32(0)), 3);
        assertEq(req.getRequest(3).owner, OB);
    }

    function test_ask_revertsFromAnAccountThatIsNotAFactoryPocket() public {
        vm.prank(mallory);
        vm.expectRevert(PocketRequest.NotPocket.selector);
        req.create(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 0);
        // a contract that is not from the factory, even one that answers owner()/ownerKeyHash()
        vm.prank(address(router));
        vm.expectRevert(PocketRequest.NotPocket.selector);
        req.create(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 0);
    }

    function test_ask_revertsWithValue() public {
        vm.deal(address(pa), 1 ether);
        vm.prank(address(pa));
        vm.expectRevert(PocketRequest.BadAmount.selector);
        req.create{value: 1}(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 0);
    }

    function test_ask_revertsOutsideAmountBounds() public {
        uint64 exp = uint64(block.timestamp + 1 days);
        vm.startPrank(address(pa));
        vm.expectRevert(PocketRequest.BadAmount.selector);
        req.create(NOTE, ASK, exp, 0.01 ether - 1, 0);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        req.create(NOTE, ASK, exp, 50 ether + 1, 0);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        req.create(NOTE, ASK, exp, 0, 0);
        assertEq(req.create(NOTE, ASK, exp, 0.01 ether, 0), 1);
        assertEq(req.create(NOTE, ASK, exp, 50 ether, 0), 2);
        vm.stopPrank();
    }

    function test_ask_revertsOnBadExpiry() public {
        vm.startPrank(address(pa));
        vm.expectRevert(PocketRequest.BadExpiry.selector);
        req.create(NOTE, ASK, uint64(block.timestamp), 1 ether, 0);
        vm.expectRevert(PocketRequest.BadExpiry.selector);
        req.create(NOTE, ASK, uint64(block.timestamp + 30 days + 1), 1 ether, 0);
        assertEq(req.create(NOTE, ASK, uint64(block.timestamp + 30 days), 1 ether, 0), 1);
        vm.stopPrank();
    }

    function test_create_revertsOnExtraOrUnknownMode() public {
        vm.startPrank(address(pa));
        vm.expectRevert(PocketRequest.BadParams.selector);
        req.create(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 1);
        vm.expectRevert(PocketRequest.BadMode.selector);
        req.create(NOTE, 0, uint64(block.timestamp + 1 days), 1 ether, 0);
        vm.expectRevert(PocketRequest.BadMode.selector);
        req.create(NOTE, 1, uint64(block.timestamp + 1 days), 1 ether, 0);
        vm.stopPrank();
    }

    function test_ask_revertsWhenTheOwnerKeyIsNotRegistered() public {
        keys.set(OA, false, 1, _pk("OA"), true);
        vm.prank(address(pa));
        vm.expectRevert(abi.encodeWithSelector(PocketRequest.AskerKeyNotUsable.selector, uint8(PqcLib.KeyCheck.NotRegistered)));
        req.create(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 0);
    }

    function test_ask_revertsWhenPossessionIsNotProven() public {
        keys.set(OA, true, 1, _pk("OA"), false);
        vm.prank(address(pa));
        vm.expectRevert(abi.encodeWithSelector(PocketRequest.AskerKeyNotUsable.selector, uint8(PqcLib.KeyCheck.NotProven)));
        req.create(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 0);
    }

    function test_ask_revertsOnAnotherAlgorithm() public {
        keys.set(OA, true, 2, _pk("OA"), true);
        vm.prank(address(pa));
        vm.expectRevert(abi.encodeWithSelector(PocketRequest.AskerKeyNotUsable.selector, uint8(PqcLib.KeyCheck.UnsupportedAlgo)));
        req.create(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 0);
    }

    function test_ask_revertsWhenTheRegistryKeyIsNotThePinnedKey() public {
        keys.set(OA, true, 1, _pk("X"), true);
        vm.prank(address(pa));
        vm.expectRevert(abi.encodeWithSelector(PocketRequest.AskerKeyNotUsable.selector, uint8(PqcLib.KeyCheck.KeyMismatch)));
        req.create(NOTE, ASK, uint64(block.timestamp + 1 days), 1 ether, 0);
    }

    function test_ask_withAForgedOwnerIntentIsRefusedByThePocket() public {
        uint64 exp = uint64(block.timestamp + 1 days);
        // signed by OB's key for OA's Pocket: the Pocket's pqcVerify check fails
        bytes memory p = abi.encode(address(req), NOTE, ASK, exp, uint96(1 ether), uint96(0), uint256(0));
        (uint256 dl, bytes memory s) = _intent(pa, "OB", pa.ACT_CREATE_DROP(), p);
        vm.prank(relayer);
        vm.expectRevert(PocketVault.BadSignature.selector);
        pa.createDrop(address(req), NOTE, ASK, exp, 1 ether, 0, 0, dl, s);
        assertEq(req.requestCount(), 0);
    }

    function test_confirmRecipient_isUnsupported() public {
        uint256 id = _askA(1 ether);
        bytes memory p = abi.encode(address(req), id, bytes32(uint256(1)));
        (uint256 dl, bytes memory s) = _intent(pa, "OA", pa.ACT_CONFIRM_DROP(), p);
        vm.prank(relayer);
        vm.expectRevert(PocketRequest.Unsupported.selector);
        pa.confirmDrop(address(req), id, bytes32(uint256(1)), dl, s);
    }
}
