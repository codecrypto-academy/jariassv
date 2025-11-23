// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {Euro} from "../src/Euro.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title CreateEURxScript
 * @dev Script para crear el Super Token EURx usando Superfluid Factory
 * @notice Este script crea el Super Token EURx a partir del token EUR desplegado
 */
contract CreateEURxScript is Script {
    // Direcciones de contratos Superfluid en Ethereum Mainnet
    address constant SUPER_TOKEN_FACTORY = 0x0422689cc4087b6B7280e0a7e7F655200ec86Ae1;
    
    // Interface del SuperTokenFactory (simplificada)
    interface ISuperTokenFactory {
        function createERC20Wrapper(
            IERC20 underlyingToken,
            uint8 underlyingDecimals,
            string memory name,
            string memory symbol
        ) external returns (address superToken);
    }

    function run() external returns (address euroxAddress) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        
        // Obtener la dirección del contrato EUR desde variable de entorno o argumento
        address eurAddress = vm.envAddress("EUR_ADDRESS");
        
        console.log("=== Creating Super Token EURx ===");
        console.log("EUR Token Address:", eurAddress);
        console.log("Deployer:", deployer);
        
        vm.startBroadcast(deployerPrivateKey);
        
        // Obtener instancia del contrato EUR
        Euro eur = Euro(eurAddress);
        
        // Obtener instancia del SuperTokenFactory
        ISuperTokenFactory factory = ISuperTokenFactory(SUPER_TOKEN_FACTORY);
        
        // Aprobar tokens EUR al factory (necesario para crear el wrapper)
        // Nota: Esto puede no ser necesario dependiendo de la implementación del factory
        eur.approve(SUPER_TOKEN_FACTORY, type(uint256).max);
        
        // Crear el Super Token EURx
        console.log("Calling createERC20Wrapper...");
        euroxAddress = factory.createERC20Wrapper(
            IERC20(eurAddress),
            18, // decimals
            "Super Euro", // name
            "EURx" // symbol
        );
        
        console.log("EURx Super Token created at:", euroxAddress);
        
        vm.stopBroadcast();
        
        return euroxAddress;
    }
}

