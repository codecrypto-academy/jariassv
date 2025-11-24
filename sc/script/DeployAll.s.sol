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
 * @title DeployAllScript
 * @dev Script completo para desplegar el contrato Euro y crear el Super Token EURx
 * @notice Este script despliega el token EUR y luego crea el Super Token EURx usando Superfluid
 */
contract DeployAllScript is Script {
    // Direcciones de contratos Superfluid en Ethereum Mainnet
    address constant SUPERFLUID_HOST = 0x4E583d9390082B65Bef884b629DFA426114CED6d;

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

        // 2. Obtener el SuperTokenFactory desde el Host
        console.log("\n=== Creating Super Token EURx ===");
        console.log("Superfluid Host:", SUPERFLUID_HOST);
        
        ISuperfluid host = ISuperfluid(SUPERFLUID_HOST);
        address factoryAddress = host.getSuperTokenFactory();
        console.log("SuperTokenFactory address (from Host):", factoryAddress);
        
        ISuperTokenFactory factory = ISuperTokenFactory(factoryAddress);

        // 3. Aprobar tokens EUR al factory
        console.log("Approving EUR tokens to factory...");
        euro.approve(factoryAddress, type(uint256).max);
        console.log("EUR tokens approved");

        // 4. Crear el Super Token EURx
        console.log("Creating EURx Super Token...");
        // Intentar con upgradability (Semi-upgradable = 1)
        // Si falla, se intentará sin upgradability
        bool success = false;
        bytes memory returnData;
        
        // Intentar con upgradability
        (success, returnData) = address(factory).call(
            abi.encodeWithSignature(
                "createERC20Wrapper(address,uint8,uint8,string,string)",
                address(euro),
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
                    address(euro),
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

        console.log("\n=== Deployment Summary ===");
        console.log("Euro (EUR) address:", address(euro));
        console.log("EURx address:", euroxAddress);
    }
}
