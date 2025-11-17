/**
 * Utilidades para chrome.storage.local
 * Abstracción para manejar persistencia de datos
 */

import { STORAGE_KEYS, DEFAULT_CONFIG } from '@config/constants'
import type { WalletStorage, PendingRequest, ConnectRequest } from '../types'

/**
 * Guarda el mnemonic en storage
 */
export async function saveMnemonic(mnemonic: string): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.MNEMONIC]: mnemonic }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
}

/**
 * Obtiene el mnemonic desde storage
 */
export async function getMnemonic(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.MNEMONIC], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        const mnemonic = result[STORAGE_KEYS.MNEMONIC]
        resolve(typeof mnemonic === 'string' ? mnemonic : null)
      }
    })
  })
}

/**
 * Guarda las cuentas derivadas
 */
export async function saveAccounts(accounts: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.ACCOUNTS]: accounts }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
}

/**
 * Obtiene las cuentas desde storage
 */
export async function getAccounts(): Promise<string[]> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.ACCOUNTS], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        const accounts = result[STORAGE_KEYS.ACCOUNTS]
        resolve(Array.isArray(accounts) ? accounts : [])
      }
    })
  })
}

/**
 * Guarda el índice de cuenta actual
 */
export async function saveCurrentAccount(index: number): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(
      { [STORAGE_KEYS.CURRENT_ACCOUNT]: index.toString() },
      () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
        } else {
          resolve()
        }
      }
    )
  })
}

/**
 * Obtiene el índice de cuenta actual
 */
export async function getCurrentAccount(): Promise<number> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.CURRENT_ACCOUNT], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        const currentAccount = result[STORAGE_KEYS.CURRENT_ACCOUNT]
        const index = parseInt(
          typeof currentAccount === 'string' ? currentAccount : '0',
          10
        )
        resolve(index)
      }
    })
  })
}

/**
 * Guarda el chainId actual
 */
export async function saveChainId(chainId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.CHAIN_ID]: chainId }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
}

/**
 * Obtiene el chainId actual
 */
export async function getChainId(): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.CHAIN_ID], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        const chainId = result[STORAGE_KEYS.CHAIN_ID]
        resolve(
          typeof chainId === 'string'
            ? chainId
            : DEFAULT_CONFIG.CHAIN_ID
        )
      }
    })
  })
}

/**
 * Guarda solicitud pendiente de firma
 */
export async function savePendingRequest(
  request: PendingRequest
): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.PENDING_REQUEST]: request }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
}

/**
 * Obtiene solicitud pendiente de firma
 */
export async function getPendingRequest(): Promise<PendingRequest | null> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.PENDING_REQUEST], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        const request = result[STORAGE_KEYS.PENDING_REQUEST]
        resolve(
          request && typeof request === 'object' && 'approvalId' in request
            ? (request as PendingRequest)
            : null
        )
      }
    })
  })
}

/**
 * Elimina solicitud pendiente
 */
export async function removePendingRequest(): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.remove([STORAGE_KEYS.PENDING_REQUEST], () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
}

/**
 * Guarda solicitud de conexión
 */
export async function saveConnectRequest(
  request: ConnectRequest
): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.CONNECT_REQUEST]: request }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
}

/**
 * Obtiene solicitud de conexión
 */
export async function getConnectRequest(): Promise<ConnectRequest | null> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.CONNECT_REQUEST], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        const request = result[STORAGE_KEYS.CONNECT_REQUEST]
        resolve(
          request && typeof request === 'object' && 'requestId' in request
            ? (request as ConnectRequest)
            : null
        )
      }
    })
  })
}

/**
 * Elimina solicitud de conexión
 */
export async function removeConnectRequest(): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.remove([STORAGE_KEYS.CONNECT_REQUEST], () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
}

/**
 * Limpia todo el storage de la wallet
 */
export async function clearWalletStorage(): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.remove(
      [
        STORAGE_KEYS.MNEMONIC,
        STORAGE_KEYS.ACCOUNTS,
        STORAGE_KEYS.CURRENT_ACCOUNT,
        STORAGE_KEYS.CHAIN_ID,
        STORAGE_KEYS.PENDING_REQUEST,
        STORAGE_KEYS.CONNECT_REQUEST
      ],
      () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
        } else {
          resolve()
        }
      }
    )
  })
}

/**
 * Obtiene todo el wallet storage
 */
export async function getWalletStorage(): Promise<WalletStorage> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(
      [
        STORAGE_KEYS.MNEMONIC,
        STORAGE_KEYS.ACCOUNTS,
        STORAGE_KEYS.CURRENT_ACCOUNT,
        STORAGE_KEYS.CHAIN_ID
      ],
      (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
        } else {
          const mnemonicValue = result[STORAGE_KEYS.MNEMONIC]
          const accountsValue = result[STORAGE_KEYS.ACCOUNTS]
          const currentAccountValue = result[STORAGE_KEYS.CURRENT_ACCOUNT]
          const chainIdValue = result[STORAGE_KEYS.CHAIN_ID]

          resolve({
            mnemonic:
              typeof mnemonicValue === 'string' ? mnemonicValue : undefined,
            accounts: Array.isArray(accountsValue) ? accountsValue : undefined,
            currentAccount:
              typeof currentAccountValue === 'string'
                ? currentAccountValue
                : undefined,
            chainId:
              typeof chainIdValue === 'string' ? chainIdValue : undefined
          })
        }
      }
    )
  })
}

