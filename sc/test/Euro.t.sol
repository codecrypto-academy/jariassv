// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test, console} from "forge-std/Test.sol";
import {Euro} from "../src/Euro.sol";

contract EuroTest is Test {
    Euro public euro;
    address public owner;
    address public user1;
    address public user2;

    uint256 constant INITIAL_SUPPLY = 10_000_000; // 10 millones de EUR
    uint256 constant INITIAL_SUPPLY_WEI = INITIAL_SUPPLY * 10 ** 18;

    function setUp() public {
        owner = address(this);
        user1 = address(0x1);
        user2 = address(0x2);

        euro = new Euro(INITIAL_SUPPLY, owner);
    }

    function test_InitialSupply() public {
        assertEq(euro.totalSupply(), INITIAL_SUPPLY_WEI);
        assertEq(euro.balanceOf(owner), INITIAL_SUPPLY_WEI);
    }

    function test_NameAndSymbol() public {
        assertEq(euro.name(), "Euro");
        assertEq(euro.symbol(), "EUR");
    }

    function test_Decimals() public {
        assertEq(euro.decimals(), 18);
    }

    function test_Transfer() public {
        uint256 amount = 1000 * 10 ** 18;
        euro.transfer(user1, amount);

        assertEq(euro.balanceOf(owner), INITIAL_SUPPLY_WEI - amount);
        assertEq(euro.balanceOf(user1), amount);
    }

    function test_Approve() public {
        uint256 amount = 500 * 10 ** 18;
        euro.approve(user1, amount);

        assertEq(euro.allowance(owner, user1), amount);
    }

    function test_TransferFrom() public {
        uint256 amount = 500 * 10 ** 18;
        euro.approve(user1, amount);

        vm.prank(user1);
        euro.transferFrom(owner, user2, amount);

        assertEq(euro.balanceOf(user2), amount);
        assertEq(euro.balanceOf(owner), INITIAL_SUPPLY_WEI - amount);
        assertEq(euro.allowance(owner, user1), 0);
    }

    function test_Mint() public {
        uint256 mintAmount = 1000 * 10 ** 18;
        euro.mint(user1, mintAmount);

        assertEq(euro.balanceOf(user1), mintAmount);
        assertEq(euro.totalSupply(), INITIAL_SUPPLY_WEI + mintAmount);
    }

    function test_Mint_OnlyOwner() public {
        uint256 mintAmount = 1000 * 10 ** 18;

        vm.prank(user1);
        vm.expectRevert();
        euro.mint(user2, mintAmount);
    }

    function test_Burn() public {
        uint256 burnAmount = 1000 * 10 ** 18;
        euro.burn(owner, burnAmount);

        assertEq(euro.balanceOf(owner), INITIAL_SUPPLY_WEI - burnAmount);
        assertEq(euro.totalSupply(), INITIAL_SUPPLY_WEI - burnAmount);
    }

    function test_Burn_OnlyOwner() public {
        uint256 burnAmount = 1000 * 10 ** 18;

        vm.prank(user1);
        vm.expectRevert();
        euro.burn(owner, burnAmount);
    }

    function test_Burn_InsufficientBalance() public {
        uint256 burnAmount = INITIAL_SUPPLY_WEI + 1;

        vm.expectRevert();
        euro.burn(owner, burnAmount);
    }
}

