// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RequestBase} from "./RequestBase.sol";
import {PocketVault} from "../../src/PocketVault.sol";
import {PocketRequest} from "../../src/PocketRequest.sol";
import {IPocketRequest} from "../../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../../src/interfaces/IPocket.sol";
import {PqcLib} from "../../src/PqcLib.sol";

contract PocketRequestCancelTest is RequestBase {
    function _cancelVia(PocketVault v, string memory key, uint256 id) internal {
        _cancelVia(v, key, id, "");
    }

    function _cancelVia(PocketVault v, string memory key, uint256 id, bytes memory expected) internal {
        bytes memory p = abi.encode(address(req), id);
        (uint256 dl, bytes memory s) = _intent(v, key, v.ACT_CANCEL_DROP(), p);
        if (expected.length > 0) vm.expectRevert(expected);
        vm.prank(relayer);
        v.cancelDrop(address(req), id, dl, s);
    }

    function test_cancel_byThePayeePocketIntent() public {
        uint256 id = _askA(1 ether);
        vm.expectEmit(true, true, false, false, address(req));
        emit IPocketRequest.Cancelled(id, address(pa));
        _cancelVia(pa, "OA", id);
        assertEq(uint8(req.getRequest(id).state), uint8(IPocketRequest.State.Cancelled));
        vm.prank(payerEoa);
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.NotOpen));
        req.pay{value: 1 ether}(id);
    }

    function test_cancel_byAnyoneElseIsRefused() public {
        uint256 id = _askA(1 ether);
        vm.prank(mallory);
        vm.expectRevert(PocketRequest.NotPayee.selector);
        req.cancel(id);
        _cancelVia(pb, "OB", id, _err(PocketRequest.NotPayee.selector));
    }

    function test_cancel_afterPaidOrTwiceIsRefused() public {
        uint256 id = _askA(1 ether);
        vm.prank(payerEoa);
        req.pay{value: 1 ether}(id);
        vm.prank(address(pa));
        vm.expectRevert(_refused(id, IPocketRequest.PayStatus.NotOpen));
        req.cancel(id);
        uint256 id2 = _askA(1 ether);
        vm.startPrank(address(pa));
        req.cancel(id2);
        vm.expectRevert(_refused(id2, IPocketRequest.PayStatus.NotOpen));
        req.cancel(id2);
        vm.stopPrank();
    }

    function test_cancel_unknownIdIsRefused() public {
        vm.prank(address(pa));
        vm.expectRevert(_refused(9, IPocketRequest.PayStatus.NotOpen));
        req.cancel(9);
    }
}

contract PocketRequestConstructorTest is RequestBase {
    function test_constructor_rejectsBadParams() public {
        vm.expectRevert(PocketRequest.ZeroAddress.selector);
        new PocketRequest(IPocketFactory(address(0)), 1, 2, 3);
        vm.expectRevert(PocketRequest.ZeroAddress.selector);
        new PocketRequest(IPocketFactory(address(0xdead)), 1, 2, 3);
        vm.expectRevert(PocketRequest.BadParams.selector);
        new PocketRequest(IPocketFactory(FACTORY), 0, 2, 3);
        vm.expectRevert(PocketRequest.BadParams.selector);
        new PocketRequest(IPocketFactory(FACTORY), 3, 2, 3);
        vm.expectRevert(PocketRequest.BadParams.selector);
        new PocketRequest(IPocketFactory(FACTORY), 1, uint256(type(uint96).max) + 1, 3);
        vm.expectRevert(PocketRequest.BadParams.selector);
        new PocketRequest(IPocketFactory(FACTORY), 1, 2, 0);
    }

    function test_constructor_readBack() public view {
        assertEq(address(req.factory()), FACTORY);
        assertEq(req.minAmount(), 0.01 ether);
        assertEq(req.maxAmount(), 50 ether);
        assertEq(req.maxExpiry(), 30 days);
        assertEq(req.MODE_ASK(), 0x41);
        assertEq(req.MODE_PAY(), 0x50);
    }
}
