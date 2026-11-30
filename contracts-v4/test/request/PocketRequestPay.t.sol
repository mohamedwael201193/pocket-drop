// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RequestBase} from "./RequestBase.sol";
import {PocketVault} from "../../src/PocketVault.sol";
import {PocketRequest} from "../../src/PocketRequest.sol";
import {IPocketRequest} from "../../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../../src/interfaces/IPocket.sol";
import {PqcLib} from "../../src/PqcLib.sol";

contract PocketRequestPayTest is RequestBase {
    function test_pay_fromAPocketIntent_landsInThePayeePocket() public {
        uint256 id = _askA(1 ether);
        uint256 before = address(pa).balance;
        uint256 left = pb.allowanceLeft();
        vm.expectEmit(true, true, true, true, address(req));
        emit IPocketRequest.Paid(id, address(pa), address(pb), 1 ether);
        assertEq(_payFrom(pb, "OB", id, 1 ether, 1 ether), id);
        assertEq(address(pa).balance, before + 1 ether);
        assertEq(pb.allowanceLeft(), left - 1 ether);
        IPocketRequest.Request memory r = req.getRequest(id);
        assertEq(uint8(r.state), uint8(IPocketRequest.State.Paid));
        assertEq(r.payer, address(pb));
        assertEq(r.paidAt, block.timestamp);
        assertEq(address(req).balance, 0);
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.NotOpen));
    }

    function test_pay_fromAnyAccount() public {
        uint256 id = _askA(1.5 ether);
        uint256 before = address(pa).balance;
        vm.prank(payerEoa);
        req.pay{value: 1.5 ether}(id);
        assertEq(address(pa).balance, before + 1.5 ether);
        assertEq(req.getRequest(id).payer, payerEoa);
    }

    function test_pay_revertsOnWrongValue() public {
        uint256 id = _askA(1 ether);
        vm.startPrank(payerEoa);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        req.pay{value: 1 ether - 1}(id);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        req.pay{value: 1 ether + 1}(id);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        req.pay(id);
        vm.stopPrank();
    }

    function test_pay_revertsWhenThePayerSignedAnotherAmount() public {
        uint256 id = _askA(1 ether);
        _payFrom(pb, "OB", id, 0.5 ether, 0.5 ether, _err(PocketRequest.BadAmount.selector));
        _payFrom(pb, "OB", id, 0.5 ether, 1 ether, _err(PocketRequest.BadAmount.selector));
        _payFrom(pb, "OB", id, 1 ether, 0.5 ether, _err(PocketRequest.BadAmount.selector));
    }

    function test_pay_revertsWithAnExpiryInThePaySlot() public {
        uint256 id = _askA(1 ether);
        vm.deal(address(pb), 30 ether);
        vm.prank(address(pb));
        vm.expectRevert(PocketRequest.BadParams.selector);
        req.create{value: 1 ether}(bytes32(id), PAY, 1, 1 ether, 0);
    }

    function test_pay_twiceIsRefused() public {
        uint256 id = _askA(1 ether);
        _payFrom(pb, "OB", id, 1 ether, 1 ether);
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.NotOpen));
        req.pay{value: 1 ether}(id);
    }

    function test_pay_unknownIdIsRefused() public {
        vm.prank(payerEoa);
        vm.expectRevert(_refused(7, IPocketRequest.PayStatus.NotOpen));
        req.pay{value: 1 ether}(7);
        _payFrom(pb, "OB", 7, 0, 0, _refused(7, IPocketRequest.PayStatus.NotOpen));
    }

    function test_pay_afterExpiryIsRefused() public {
        uint256 id = _askA(1 ether);
        vm.warp(block.timestamp + 1 days);
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.Ok));
        vm.warp(block.timestamp + 1);
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.Expired));
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.Expired));
        req.pay{value: 1 ether}(id);
    }

    function test_pay_byThePayeeItselfIsRefused() public {
        uint256 id = _askA(1 ether);
        _payFrom(pa, "OA", id, 1 ether, 1 ether, _err(PocketRequest.SelfPay.selector));
    }

    function test_pay_refusedWhenTheRegistryKeyChangedAfterTheAsk() public {
        uint256 id = _askA(1 ether);
        keys.set(OA, true, 1, _pk("X"), true); // the account's registered key is no longer the pinned one
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.KeyNotUsable));
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.KeyNotUsable));
        req.pay{value: 1 ether}(id);
        keys.set(OA, true, 1, _pk("OA"), true); // back to the pinned key: payable again
        vm.prank(payerEoa);
        req.pay{value: 1 ether}(id);
    }

    function test_pay_refusedWhenTheOwnerKeyIsUnregisteredOrUnproven() public {
        uint256 id = _askA(1 ether);
        keys.set(OA, false, 0, "", false);
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.KeyNotUsable));
        keys.set(OA, true, 1, _pk("OA"), false);
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.KeyNotUsable));
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.KeyNotUsable));
        req.pay{value: 1 ether}(id);
    }

    function _freezeA() internal {
        uint256 dl = block.timestamp + 1 hours;
        bytes memory m = PqcLib.pqMessage(pa.freezeDigest(pa.freezeNonce(), dl));
        address[] memory g = new address[](2);
        g[0] = G0;
        g[1] = G1;
        bytes[] memory s = new bytes[](2);
        s[0] = _sig(_pk("G0"), m);
        s[1] = _sig(_pk("G1"), m);
        pa.guardianFreeze(g, s, pa.freezeNonce(), dl);
    }

    function test_pay_refusedWhileTheGuardiansFreezeThePocket() public {
        uint256 id = _ask(pa, "OA", 1 ether, uint64(block.timestamp + 10 days), NOTE);
        _freezeA();
        assertTrue(pa.frozen());
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.Frozen));
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.Frozen));
        req.pay{value: 1 ether}(id);
        vm.warp(block.timestamp + FREEZE_PERIOD);
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.Ok));
        vm.prank(payerEoa);
        req.pay{value: 1 ether}(id);
    }

    function test_ask_whileFrozenIsRefusedByThePocket() public {
        _freezeA();
        uint64 exp = uint64(block.timestamp + 1 days);
        bytes memory p = abi.encode(address(req), NOTE, ASK, exp, uint96(1 ether), uint96(0), uint256(0));
        (uint256 dl, bytes memory s) = _intent(pa, "OA", pa.ACT_CREATE_DROP(), p);
        vm.prank(relayer);
        vm.expectRevert(PocketVault.Frozen.selector);
        pa.createDrop(address(req), NOTE, ASK, exp, 1 ether, 0, 0, dl, s);
    }

    /// @dev Guardians G0 + G1 recover PA to (`newOwner`, key fixture `key`) and the new owner finalizes.
    function _recoverA(address newOwner, string memory key) internal {
        bytes32 kh = keccak256(_pk(key));
        uint256 dl = block.timestamp + 1 hours;
        bytes memory m = PqcLib.pqMessage(pa.recoveryDigest(newOwner, kh, dl));
        address[] memory g = new address[](2);
        g[0] = G0;
        g[1] = G1;
        bytes[] memory s = new bytes[](2);
        s[0] = _sig(_pk("G0"), m);
        s[1] = _sig(_pk("G1"), m);
        pa.proposeRecovery(newOwner, kh, dl, g, s);
        vm.warp(block.timestamp + RECOVERY_DELAY);
        uint256 fdl = block.timestamp + 1 hours;
        bytes memory fs = _sig(_pk(key), PqcLib.pqMessage(pa.finalizeDigest(pa.ACT_FINALIZE_RECOVERY(), newOwner, fdl)));
        pa.finalizeRecovery(newOwner, fdl, fs);
    }

    function test_pay_refusedAfterARecoveryToANewOwner() public {
        uint256 id = _ask(pa, "OA", 1 ether, uint64(block.timestamp + 10 days), NOTE);
        _recoverA(c(0), "C0");
        assertEq(pa.owner(), c(0));
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.OwnerChanged));
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.OwnerChanged));
        req.pay{value: 1 ether}(id);
        // the new owner asks again and that request pays
        uint256 id2 = _ask(pa, "C0", 1 ether, uint64(block.timestamp + 1 days), NOTE);
        vm.prank(payerEoa);
        req.pay{value: 1 ether}(id2);
        assertEq(req.getRequest(id2).ownerKeyHash, keccak256(_pk("C0")));
    }

    function test_pay_refusedAfterTheSameOwnerMovesToANewKey() public {
        uint256 id = _ask(pa, "OA", 1 ether, uint64(block.timestamp + 10 days), NOTE);
        keys.set(OA, true, 1, _pk("X"), true); // OA registers a new key, guardians move the Pocket to it
        _recoverA(OA, "X");
        assertEq(pa.owner(), OA);
        assertEq(pa.ownerKeyHash(), keccak256(_pk("X")));
        assertEq(uint8(_status(id)), uint8(IPocketRequest.PayStatus.KeyChanged));
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.KeyChanged));
        req.pay{value: 1 ether}(id);
    }

    function test_pay_overThePayerAllowanceIsRefusedByThePocket() public {
        uint256 id = _ask(pa, "OA", 6 ether, uint64(block.timestamp + 1 days), NOTE);
        // PB's daily limit is 5 QOR; drops (and so payments) never queue
        _payFrom(pb, "OB", id, 6 ether, 6 ether, _err(PocketVault.OverDailyLimit.selector));
    }
}
