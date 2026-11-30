// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {RequestBase} from "./RequestBase.sol";
import {PocketVault} from "../../src/PocketVault.sol";
import {PocketRequest} from "../../src/PocketRequest.sol";
import {IPocketRequest} from "../../src/interfaces/IPocketRequest.sol";
import {IPocketFactory} from "../../src/interfaces/IPocket.sol";

/// @dev A factory whose `isPocket` says yes to whatever the test lists. It lets a hostile contract stand in for the
///      payee Pocket (the real v5.2 Pocket's receive only logs, so it cannot attack). Only `isPocket` is ever called.
contract StubFactory {
    mapping(address => bool) public isPocket;

    function allow(address a) external {
        isPocket[a] = true;
    }
}

/// @dev A payee that looks like a Pocket (owner, pinned key, not frozen) and, when paid, tries to re-enter every
///      state-changing entry point of PocketRequest. `bubble` = let the first re-entry revert propagate.
contract HostilePayee {
    PocketRequest public req;
    address public immutable owner;
    bytes32 public immutable ownerKeyHash;
    bool public bubble;
    bool public refuse;
    bool public quiet;
    bytes[] public reentryErrors;
    IPocketRequest.PayStatus public statusSeenDuringTransfer;
    uint256 public timesPaid;

    constructor(address owner_, bytes32 keyHash_) {
        owner = owner_;
        ownerKeyHash = keyHash_;
    }

    function frozen() external pure returns (bool) {
        return false;
    }

    function setReq(PocketRequest r) external {
        req = r;
    }

    function setMode(bool bubble_, bool refuse_) external {
        bubble = bubble_;
        refuse = refuse_;
    }

    function setQuiet(bool q) external {
        quiet = q;
    }

    function ask(uint96 amount) external returns (uint256) {
        return req.create(keccak256("hostile"), 0x41, uint64(block.timestamp + 1 days), amount, 0);
    }

    function errors() external view returns (uint256) {
        return reentryErrors.length;
    }

    receive() external payable {
        if (refuse) revert("no thanks");
        if (quiet) return;
        timesPaid++;
        uint256 id = req.requestCount();
        statusSeenDuringTransfer = req.payStatus(id);
        if (bubble) {
            req.pay{value: msg.value}(id);
            return;
        }
        try req.pay{value: msg.value}(id) {}
        catch (bytes memory e) {
            reentryErrors.push(e);
        }
        try req.cancel(id) {}
        catch (bytes memory e) {
            reentryErrors.push(e);
        }
        try req.create(bytes32(id), 0x50, 0, uint96(msg.value), 0) {}
        catch (bytes memory e) {
            reentryErrors.push(e);
        }
        try req.create(keccak256("again"), 0x41, uint64(block.timestamp + 1 days), uint96(msg.value), 0) {}
        catch (bytes memory e) {
            reentryErrors.push(e);
        }
    }
}

/// @notice Regression tests for the six findings of the QCAI audit of PocketRequest (Stage 6, 1 Dec 2026, 72 / MEDIUM).
///         Each test pins the verdict written in docs/audit/stage6/QCAI_POCKETREQUEST_TRIAGE.md.
contract QcaiPocketRequestRegressionTest is RequestBase {
    StubFactory internal stub;
    PocketRequest internal reqH;
    HostilePayee internal hostile;

    function setUp() public override {
        super.setUp();
        stub = new StubFactory();
        reqH = new PocketRequest(IPocketFactory(address(stub)), 0.01 ether, 50 ether, 30 days);
        // the hostile payee claims OA as its owner and pins OA's registered key, so `checkKey` passes like for a Pocket
        hostile = new HostilePayee(OA, keccak256(_pk("OA")));
        hostile.setReq(reqH);
        stub.allow(address(hostile));
    }

    /*---------- (1) HIGH "reentrancy in _pay": false positive ----------*/

    function test_qcai1_reentrantPayeeCannotReenterAnyEntryPoint() public {
        uint256 id = hostile.ask(1 ether);
        uint256 payerBefore = payerEoa.balance;
        vm.prank(payerEoa);
        reqH.pay{value: 1 ether}(id);
        // paid exactly once, the four re-entry attempts (pay, cancel, create-pay, create-ask) all hit the lock
        assertEq(hostile.timesPaid(), 1);
        assertEq(hostile.errors(), 4);
        for (uint256 i; i < 4; i++) {
            assertEq(hostile.reentryErrors(i), abi.encodeWithSelector(PocketRequest.Reentrancy.selector));
        }
        // effects were written before the transfer: during the call the request already reads as not open
        assertEq(uint8(hostile.statusSeenDuringTransfer()), uint8(IPocketRequest.PayStatus.NotOpen));
        assertEq(uint8(reqH.getRequest(id).state), uint8(IPocketRequest.State.Paid));
        assertEq(reqH.requestCount(), 1);
        assertEq(address(reqH).balance, 0);
        assertEq(address(hostile).balance, 1 ether);
        assertEq(payerBefore - payerEoa.balance, 1 ether);
    }

    function test_qcai1_aBubblingReentryUndoesTheWholePayment() public {
        uint256 id = hostile.ask(1 ether);
        hostile.setMode(true, false);
        uint256 payerBefore = payerEoa.balance;
        vm.prank(payerEoa);
        vm.expectRevert(PocketRequest.SendFailed.selector);
        reqH.pay{value: 1 ether}(id);
        assertEq(uint8(reqH.getRequest(id).state), uint8(IPocketRequest.State.Open));
        assertEq(payerEoa.balance, payerBefore);
        assertEq(address(reqH).balance, 0);
    }

    function test_qcai1_lockIsBackToFreeAfterEachCall() public {
        uint256 id = hostile.ask(1 ether);
        vm.prank(payerEoa);
        reqH.pay{value: 1 ether}(id);
        // a second, unrelated call works: the lock was released only after the transfer returned
        uint256 id2 = hostile.ask(2 ether);
        assertEq(id2, 2);
        // storage slot 2 is `_lock` (requestCount = 0, _requests = 1, _lock = 2)
        assertEq(uint256(vm.load(address(reqH), bytes32(uint256(2)))), 1);
    }

    /*---------- (2) MEDIUM "missing access control on cancel/pay": false positive / by design ----------*/

    function _cancelVia(PocketVault v, string memory key, uint256 id, bytes memory expected) internal {
        bytes memory p = abi.encode(address(req), id);
        (uint256 dl, bytes memory s) = _intent(v, key, v.ACT_CANCEL_DROP(), p);
        vm.expectRevert(expected);
        vm.prank(relayer);
        v.cancelDrop(address(req), id, dl, s);
    }

    function test_qcai2_onlyTheAskingPocketCanCancel() public {
        uint256 id = _askA(1 ether);
        address[5] memory others = [OA, payerEoa, relayer, mallory, address(this)];
        for (uint256 i; i < others.length; i++) {
            vm.prank(others[i]); // OA = the Pocket's owner, but calling directly, not through a Pocket intent
            vm.expectRevert(PocketRequest.NotPayee.selector);
            req.cancel(id);
        }
        _cancelVia(pb, "OB", id, abi.encodeWithSelector(PocketRequest.NotPayee.selector));
        assertEq(uint8(req.getRequest(id).state), uint8(IPocketRequest.State.Open));
    }

    function test_qcai2_anyonePaysButTheMoneyOnlyReachesTheAskingPocket() public {
        uint256 id = _askA(1 ether);
        uint256 before = address(pa).balance;
        vm.prank(mallory);
        vm.deal(mallory, 1 ether);
        req.pay{value: 1 ether}(id);
        assertEq(address(pa).balance - before, 1 ether);
        assertEq(req.getRequest(id).payer, mallory);
        assertEq(address(req).balance, 0);
    }

    /*---------- (3) MEDIUM "overflow uint96 vs uint256 in _ask": false positive ----------*/

    function test_qcai3_amountBoundsAtTheEdges() public {
        uint64 exp = uint64(block.timestamp + 1 days);
        vm.startPrank(address(hostile));
        vm.expectRevert(PocketRequest.BadAmount.selector);
        reqH.create(NOTE, ASK, exp, 0.01 ether - 1, 0);
        assertEq(reqH.create(NOTE, ASK, exp, 0.01 ether, 0), 1);
        assertEq(reqH.create(NOTE, ASK, exp, 50 ether, 0), 2);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        reqH.create(NOTE, ASK, exp, 50 ether + 1, 0);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        reqH.create(NOTE, ASK, exp, type(uint96).max, 0);
        vm.stopPrank();
    }

    function test_qcai3_maxAmountCannotExceedUint96() public {
        PocketRequest top = new PocketRequest(IPocketFactory(address(stub)), 1, type(uint96).max, 1 days);
        assertEq(top.maxAmount(), type(uint96).max);
        vm.expectRevert(PocketRequest.BadParams.selector);
        new PocketRequest(IPocketFactory(address(stub)), 1, uint256(type(uint96).max) + 1, 1 days);
        // the largest askable amount is stored without truncation
        vm.prank(address(hostile));
        hostile.setReq(top);
        uint256 id = hostile.ask(type(uint96).max);
        assertEq(top.getRequest(id).amount, type(uint96).max);
    }

    function test_qcai3_valueAbove2pow96IsNotTruncatedToTheAmount() public {
        uint256 id = hostile.ask(1 ether);
        uint256 v = 1 ether + (uint256(1) << 96); // would equal 1 ether if it were cut to 96 bits
        vm.deal(payerEoa, v);
        vm.prank(payerEoa);
        vm.expectRevert(PocketRequest.BadAmount.selector);
        reqH.pay{value: v}(id);
    }

    function testFuzz_qcai3_onlyAmountsInsideTheBoundsAreStored(uint96 amount) public {
        uint64 exp = uint64(block.timestamp + 1 days);
        vm.prank(address(hostile));
        if (amount < 0.01 ether || amount > 50 ether) {
            vm.expectRevert(PocketRequest.BadAmount.selector);
            reqH.create(NOTE, ASK, exp, amount, 0);
        } else {
            uint256 id = reqH.create(NOTE, ASK, exp, amount, 0);
            assertEq(reqH.getRequest(id).amount, amount);
        }
    }

    /*---------- (4) LOW "unchecked low-level call return": false positive ----------*/

    function test_qcai4_aPayeeThatRefusesQorRevertsWithSendFailed() public {
        uint256 id = hostile.ask(1 ether);
        hostile.setMode(false, true);
        uint256 payerBefore = payerEoa.balance;
        vm.prank(payerEoa);
        vm.expectRevert(PocketRequest.SendFailed.selector);
        reqH.pay{value: 1 ether}(id);
        assertEq(uint8(reqH.getRequest(id).state), uint8(IPocketRequest.State.Open));
        assertEq(reqH.getRequest(id).payer, address(0));
        assertEq(payerEoa.balance, payerBefore);
        assertEq(address(reqH).balance, 0);
        // once the payee accepts again, the same request pays normally
        hostile.setMode(false, false);
        vm.prank(payerEoa);
        reqH.pay{value: 1 ether}(id);
        assertEq(uint8(reqH.getRequest(id).state), uint8(IPocketRequest.State.Paid));
    }

    /*---------- (5) MEDIUM "front-running: state can change between ask and pay": by design ----------*/

    function test_qcai5_theSnapshotIsStoredAtAskTime() public {
        uint256 id = _askA(1 ether);
        IPocketRequest.Request memory r = req.getRequest(id);
        assertEq(r.payee, address(pa));
        assertEq(r.owner, pa.owner());
        assertEq(r.ownerKeyHash, pa.ownerKeyHash());
        assertEq(r.ownerKeyHash, keccak256(_pk("OA")));
    }

    function test_qcai5_aKeyChangeInTheSameBlockBeforeThePayIsRefusedAndThePayerKeepsTheMoney() public {
        uint256 id = _askA(1 ether);
        // no warp: the registry key changes in the same block, right before the payment lands
        keys.set(OA, true, 1, _pk("OB"), true);
        uint256 before = address(pb).balance;
        _payFrom(pb, "OB", id, 1 ether, 1 ether, _refused(id, IPocketRequest.PayStatus.KeyNotUsable));
        assertEq(address(pb).balance, before);
        // the asker restores its key: the request is payable again (a refusal never redirects money)
        keys.set(OA, true, 1, _pk("OA"), true);
        _payFrom(pb, "OB", id, 1 ether, 1 ether);
        assertEq(uint8(req.getRequest(id).state), uint8(IPocketRequest.State.Paid));
    }

    function test_qcai5_aFrontRunningPayerOnlyPaysTheAskerAndTheLatePayerIsRefused() public {
        uint256 id = _askA(1 ether);
        uint256 paBefore = address(pa).balance;
        vm.deal(mallory, 1 ether);
        vm.prank(mallory);
        req.pay{value: 1 ether}(id);
        uint256 pbBefore = address(pb).balance;
        _payFrom(pb, "OB", id, 1 ether, 1 ether, _refused(id, IPocketRequest.PayStatus.NotOpen));
        assertEq(address(pb).balance, pbBefore);
        assertEq(address(pa).balance - paBefore, 1 ether);
    }

    /*---------- (6) LOW "unbounded storage growth": informational ----------*/

    function test_qcai6_payCostDoesNotGrowWithTheNumberOfRequests() public {
        hostile.setQuiet(true);
        uint64 exp = uint64(block.timestamp + 1 days);
        for (uint256 i; i < 200; i++) {
            vm.prank(address(hostile));
            reqH.create(NOTE, ASK, exp, 1 ether, 0);
        }
        assertEq(reqH.requestCount(), 200);
        vm.prank(payerEoa);
        uint256 g0 = gasleft();
        reqH.pay{value: 1 ether}(1);
        uint256 costFirst = g0 - gasleft();
        vm.prank(payerEoa);
        g0 = gasleft();
        reqH.pay{value: 1 ether}(200);
        uint256 costLast = g0 - gasleft();
        // no loop over requests anywhere: paying #200 costs what paying #1 costs (the same fixed storage writes; the
        // few-thousand gap is warm/cold slot and balance accounting inside one test transaction, not the request count)
        assertApproxEqAbs(costLast, costFirst, 10_000);
    }
}
