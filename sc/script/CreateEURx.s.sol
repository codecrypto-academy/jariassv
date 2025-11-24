// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {Euro} from "../src/Euro.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

// Interface del Superfluid Host
interface ISuperfluid {
    function getSuperTokenFactory() external view returns (address);
}

// Interface del SuperTokenFactory
interface ISuperTokenFactory {
    function createERC20Wrapper(
        IERC20 underlyingToken,
        uint8 underlyingDecimals,
        uint8 upgradability,
        string memory name,
        string memory symbol
    ) external returns (address superToken);
    
    function createERC20Wrapper(
        IERC20 underlyingToken,
        uint8 underlyingDecimals,
        string memory name,
        string memory symbol
    ) external returns (address superToken);
}

/**
 * @title CreateEURxScript
 * @dev Script para crear el Super Token EURx usando Superfluid Factory obtenido desde el Host
 * @notice Este script crea el Super Token EURx a partir del token EUR desplegado
 */
contract CreateEURxScript is Script {
    // Direcciones de contratos Superfluid en Ethereum Mainnet
    address constant SUPERFLUID_HOST = 0x4E583d9390082B65Bef884b629DFA426114CED6d;

    function run() external returns (address euroxAddress) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        
        // Obtener la dirección del contrato EUR desde variable de entorno
        address eurAddress = vm.envAddress("EUR_ADDRESS");
        
        console.log("=== Creating Super Token EURx ===");
        console.log("EUR Token Address:", eurAddress);
        console.log("Deployer:", deployer);
        console.log("Superfluid Host:", SUPERFLUID_HOST);
        
        vm.startBroadcast(deployerPrivateKey);
        
        // Obtener instancia del contrato EUR
        Euro eur = Euro(eurAddress);
        
        // Obtener el SuperTokenFactory desde el Host
        ISuperfluid host = ISuperfluid(SUPERFLUID_HOST);
        address factoryAddress = host.getSuperTokenFactory();
        console.log("SuperTokenFactory address (from Host):", factoryAddress);
        
        ISuperTokenFactory factory = ISuperTokenFactory(factoryAddress);
        
        // Aprobar tokens EUR al factory (necesario para crear el wrapper)
        console.log("Approving EUR tokens to factory...");
        eur.approve(factoryAddress, type(uint256).max);
        console.log("EUR tokens approved");
        
        // Crear el Super Token EURx
        console.log("Calling createERC20Wrapper...");
        // Intentar con upgradability (Semi-upgradable = 1)
        // Si falla, se intentará sin upgradability
        bool success = false;
        bytes memory returnData;
        
        // Intentar con upgradability
        (success, returnData) = address(factory).call(
            abi.encodeWithSignature(
                "createERC20Wrapper(address,uint8,uint8,string,string)",
                eurAddress,
                18,
                1,
                "Super Euro",
                "EURx"
            )
        );
        
        if (success) {
            euroxAddress = abi.decode(returnData, (address));
            console.log("[OK] EURx created with upgradability parameter");
        } else {
            // Si falla, intentar sin upgradability
            console.log("[WARNING] First attempt failed, trying without upgradability...");
            (success, returnData) = address(factory).call(
                abi.encodeWithSignature(
                    "createERC20Wrapper(address,uint8,string,string)",
                    eurAddress,
                    18,
                    "Super Euro",
                    "EURx"
                )
            );
            
            if (success) {
                euroxAddress = abi.decode(returnData, (address));
                console.log("[OK] EURx created without upgradability parameter");
            } else {
                revert("Failed to create EURx Super Token");
            }
        }
        
        console.log("EURx Super Token created at:", euroxAddress);
        
        vm.stopBroadcast();
        
        return euroxAddress;
    }
}

