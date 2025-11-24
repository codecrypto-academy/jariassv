// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {Euro} from "../src/Euro.sol";

/**
 * @title DeployEuroScript
 * @dev Script para desplegar el contrato Euro y mintear tokens a la cuenta 0 de Anvil
 */
contract DeployEuroScript is Script {
    uint256 constant INITIAL_SUPPLY = 10_000_000; // 10 millones de EUR
    
    // Dirección de la cuenta 0 de Anvil (por defecto)
    address constant ANVIL_ACCOUNT_0 = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;

    function run() external returns (Euro euro) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console.log("=== Deploying Euro Token ===");
        console.log("Deployer address:", deployer);
        console.log("Anvil Account 0:", ANVIL_ACCOUNT_0);
        console.log("Initial supply:", INITIAL_SUPPLY, "EUR");

        vm.startBroadcast(deployerPrivateKey);

        // Desplegar el contrato con el deployer como owner
        // El constructor minteará automáticamente el initialSupply al owner
        euro = new Euro(INITIAL_SUPPLY, deployer);

        console.log("Euro token deployed at:", address(euro));
        console.log("Total supply:", euro.totalSupply() / 1e18, "EUR");
        console.log("Owner (deployer) balance:", euro.balanceOf(deployer) / 1e18, "EUR");
        
        // Verificar que el deployer sea la cuenta 0 de Anvil
        if (deployer == ANVIL_ACCOUNT_0) {
            console.log("[OK] Tokens minteados correctamente a la cuenta 0 de Anvil");
        } else {
            console.log("[WARNING] Deployer no es la cuenta 0 de Anvil");
            console.log("   Considera usar la clave privada de Anvil para deployment");
        }

        vm.stopBroadcast();
    }
}

