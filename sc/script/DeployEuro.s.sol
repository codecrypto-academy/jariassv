// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {Euro} from "../src/Euro.sol";

/**
 * @title DeployEuroScript
 * @dev Script para desplegar el contrato Euro
 */
contract DeployEuroScript is Script {
    uint256 constant INITIAL_SUPPLY = 10_000_000; // 10 millones de EUR

    function run() external returns (Euro euro) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console.log("Deploying Euro token with deployer:", deployer);
        console.log("Initial supply:", INITIAL_SUPPLY, "EUR");

        vm.startBroadcast(deployerPrivateKey);

        euro = new Euro(INITIAL_SUPPLY, deployer);

        console.log("Euro token deployed at:", address(euro));
        console.log("Total supply:", euro.totalSupply() / 1e18, "EUR");
        console.log("Deployer balance:", euro.balanceOf(deployer) / 1e18, "EUR");

        vm.stopBroadcast();
    }
}

