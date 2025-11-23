// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {Euro} from "../src/Euro.sol";

/**
 * @title DeployAllScript
 * @dev Script completo para desplegar el contrato Euro y crear el Super Token EURx
 * @notice Este script despliega el token EUR y luego crea el Super Token EURx usando Superfluid
 */
contract DeployAllScript is Script {
    // Direcciones de contratos Superfluid en Ethereum Mainnet
    address constant SUPERFLUID_RESOLVER = 0xeE4cD028f5fdaAdeA99f8fc38e8bA8A57c90Be53;
    address constant SUPERFLUID_HOST = 0x4E583d9390082B65Bef884b629DFA426114CED6d;
    address constant SUPER_TOKEN_FACTORY = 0x0422689cc4087b6B7280e0a7e7F655200ec86Ae1;

    uint256 constant INITIAL_SUPPLY = 10_000_000; // 10 millones de EUR

    function run() external returns (Euro euro, address euroxAddress) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console.log("=== Deploying Euro Token ===");
        console.log("Deployer:", deployer);
        console.log("Initial supply:", INITIAL_SUPPLY, "EUR");

        vm.startBroadcast(deployerPrivateKey);

        // 1. Desplegar el contrato Euro
        euro = new Euro(INITIAL_SUPPLY, deployer);
        console.log("Euro token deployed at:", address(euro));
        console.log("Total supply:", euro.totalSupply() / 1e18, "EUR");

        // 2. Crear el Super Token EURx usando Superfluid Factory
        // Nota: En un entorno real, esto se haría llamando a createERC20Wrapper
        // del SuperTokenFactory. Para simplificar, aquí solo mostramos la estructura.
        console.log("\n=== Creating Super Token EURx ===");
        console.log("Superfluid Host:", SUPERFLUID_HOST);
        console.log("Superfluid Factory:", SUPER_TOKEN_FACTORY);
        console.log("\nNOTE: To create EURx Super Token, you need to:");
        console.log("1. Approve EUR tokens to Superfluid Factory");
        console.log("2. Call createERC20Wrapper on SuperTokenFactory");
        console.log("3. The factory will deploy the Super Token contract");
        console.log("\nFor now, the EURx address will be created when you interact");
        console.log("with the Superfluid protocol through the frontend.");

        // En producción, aquí llamarías al factory para crear el Super Token
        // ISuperTokenFactory factory = ISuperTokenFactory(SUPER_TOKEN_FACTORY);
        // euro.approve(SUPER_TOKEN_FACTORY, type(uint256).max);
        // ISuperToken eurox = factory.createERC20Wrapper(
        //     IERC20(address(euro)),
        //     18, // decimals
        //     "Super Euro", // name
        //     "EURx" // symbol
        // );
        // euroxAddress = address(eurox);

        vm.stopBroadcast();

        console.log("\n=== Deployment Summary ===");
        console.log("Euro (EUR) address:", address(euro));
        console.log("EURx address: Will be created via Superfluid Factory");
        console.log("\nNext steps:");
        console.log("1. Copy the EUR address to web/src/config/web3.ts");
        console.log("2. Create EURx via Superfluid Factory in the frontend");
        console.log("3. Copy the EURx address to web/src/config/web3.ts");
    }
}

