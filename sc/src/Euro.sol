// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Euro
 * @dev Token ERC20 personalizado para representar EUR (Euro)
 * @notice Este contrato implementa un token ERC20 estándar con funciones adicionales
 *         de mint y burn que solo pueden ser ejecutadas por el owner
 */
contract Euro is ERC20, Ownable {
    /**
     * @dev Constructor que inicializa el token con un supply inicial
     * @param initialSupply Cantidad inicial de tokens a crear (10,000,000 EUR)
     * @param owner Address que será el owner del contrato
     */
    constructor(
        uint256 initialSupply,
        address owner
    ) ERC20("Euro", "EUR") Ownable(owner) {
        _mint(owner, initialSupply * 10 ** decimals());
    }

    /**
     * @dev Función para crear nuevos tokens (solo owner)
     * @param to Dirección que recibirá los tokens
     * @param amount Cantidad de tokens a crear
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /**
     * @dev Función para destruir tokens (solo owner)
     * @param from Dirección de la cual se queman los tokens
     * @param amount Cantidad de tokens a destruir
     */
    function burn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }

    /**
     * @dev Función para obtener el total supply del token
     * @return Total de tokens en circulación
     */
    function totalSupply() public view override returns (uint256) {
        return super.totalSupply();
    }
}

