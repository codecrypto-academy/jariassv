/**
 * Configuración de redes blockchain
 * Mapea chainId a configuraciones de red
 */

import { NETWORKS } from './constants'

export type NetworkConfig = {
  chainId: string
  name: string
  rpcUrl: string
  currency: string
  blockExplorer?: string
}

/**
 * Obtiene la configuración de red por chainId
 */
export function getNetworkConfig(chainId: string): NetworkConfig {
  switch (chainId) {
    case NETWORKS.ANVIL.chainId:
      return NETWORKS.ANVIL
    case NETWORKS.SEPOLIA.chainId:
      return {
        ...NETWORKS.SEPOLIA,
        blockExplorer: 'https://sepolia.etherscan.io'
      }
    default:
      throw new Error(`Network with chainId ${chainId} not supported`)
  }
}

/**
 * Obtiene el RPC URL por chainId
 */
export function getRpcUrl(chainId: string): string {
  const config = getNetworkConfig(chainId)
  return config.rpcUrl
}

