// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RequestBase} from "./RequestBase.sol";
import {PocketVault} from "../../src/PocketVault.sol";
import {PocketRequest} from "../../src/PocketRequest.sol";
import {IPocketRequest} from "../../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../../src/interfaces/IPocket.sol";
import {PqcLib} from "../../src/PqcLib.sol";

contract PocketRequestFuzzTest is RequestBase {
    function testFuzz_pay_onlyTheExactAmountPasses(uint96 amount, uint96 value) public {
        amount = uint96(bound(amount, 0.01 ether, 50 ether));
        value = uint96(bound(value, 0, 60 ether));
        vm.prank(address(pa));
        uint256 id = req.create(NOTE, ASK, uint64(block.timestamp + 1 days), amount, 0);
        uint256 before = address(pa).balance;
        vm.deal(payerEoa, value);
        vm.prank(payerEoa);
        if (value != amount) {
            vm.expectRevert(PocketRequest.BadAmount.selector);
            req.pay{value: value}(id);
            assertEq(address(pa).balance, before);
        } else {
            req.pay{value: value}(id);
            assertEq(address(pa).balance, before + amount);
        }
        assertEq(address(req).balance, 0);
    }

    function testFuzz_ask_boundsHold(uint96 amount, uint64 ttl) public {
        bool okAmount = amount >= 0.01 ether && amount <= 50 ether;
        ttl = uint64(bound(ttl, 0, 60 days));
        bool okTtl = ttl > 0 && ttl <= 30 days;
        uint64 exp = uint64(block.timestamp + ttl);
        vm.prank(address(pa));
        if (!okAmount) vm.expectRevert(PocketRequest.BadAmount.selector);
        else if (!okTtl) vm.expectRevert(PocketRequest.BadExpiry.selector);
        req.create(NOTE, ASK, exp, amount, 0);
    }
}
