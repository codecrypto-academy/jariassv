/**
 * background.ts - Service Worker
 * Maneja todas las solicitudes RPC y operaciones de la wallet
 * Firma transacciones y mensajes con ethers.js
 */

import { ethers } from 'ethers'
import {
  RPC_METHODS,
  MESSAGE_TYPES,
  DEFAULT_CONFIG,
  STORAGE_KEYS,
  ERROR_MESSAGES
} from '@config/constants'
import { getRpcUrl } from '@config/networks'
import * as storage from '@utils/storage'
import { Logger } from '@utils/logger'
import type {
  PendingRequest,
  ConnectRequest,
  Transaction,
  TypedData
} from './types'

// Maps para solicitudes pendientes
const pendingApprovals = new Map<
  number,
  { resolve: (value: boolean) => void; reject: (error: Error) => void }
>()
let approvalIdCounter = 0

const pendingConnections = new Map<
  number,
  { resolve: (value: { account: string }) => void; reject: (error: Error) => void }
>()
let connectionIdCounter = 0

// Handler principal de mensajes
chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {
    // Handler RPC
    if (message.type === MESSAGE_TYPES.SAFEWALLET_RPC) {
      handleRPCRequest(message.method, message.params || [], sender)
        .then((result) => sendResponse({ result, error: null }))
        .catch((error) =>
          sendResponse({ result: null, error: error.message })
        )
      return true // Mantener canal abierto para respuesta async
    }

    // Handler respuesta de conexión
    if (message.type === MESSAGE_TYPES.CONNECT_RESPONSE) {
      handleConnectResponse(message.requestId, message)
      return true
    }

    // Handler respuesta de firma
    if (message.type === MESSAGE_TYPES.SIGN_RESPONSE) {
      handleSignResponse(message.approvalId, message)
      return true
    }

    return false
  }
)

/**
 * Maneja solicitudes RPC
 */
async function handleRPCRequest(
  method: string,
  params: unknown[],
  sender: chrome.runtime.MessageSender
): Promise<unknown> {
  Logger.info(`RPC Request: ${method}`, params)

  try {
    switch (method) {
      case RPC_METHODS.WALLET_DERIVE_ACCOUNTS:
        return await walletDeriveAccounts(params[0] as string, params[1] as number)

      case RPC_METHODS.ETH_REQUEST_ACCOUNTS:
        return await ethRequestAccounts(sender)

      case RPC_METHODS.ETH_ACCOUNTS:
        return await ethAccounts()

      case RPC_METHODS.ETH_CHAIN_ID:
        return await ethChainId()

      case RPC_METHODS.ETH_GET_BALANCE:
        return await ethGetBalance(params[0] as string, params[1] as string)

      case RPC_METHODS.ETH_SEND_TRANSACTION:
        return await ethSendTransaction(params[0] as Transaction)

      case RPC_METHODS.ETH_SIGN_TYPED_DATA_V4:
        return await ethSignTypedDataV4(params[0] as string, params[1] as string)

      case RPC_METHODS.WALLET_SWITCH_ETHEREUM_CHAIN:
        return await walletSwitchEthereumChain(params[0] as { chainId: string })

      default:
        throw new Error(`Method ${method} not supported`)
    }
  } catch (error) {
    Logger.error(`RPC Error: ${method}`, error)
    throw error
  }
}

/**
 * wallet_deriveAccounts: Deriva cuentas HD desde mnemonic
 */
async function walletDeriveAccounts(
  mnemonicPhrase: string,
  numAccounts: number = DEFAULT_CONFIG.NUM_ACCOUNTS
): Promise<string[]> {
  // Validar mnemonic
  const isValid = ethers.Mnemonic.isValidMnemonic(mnemonicPhrase)
  if (!isValid) {
    throw new Error(ERROR_MESSAGES.INVALID_MNEMONIC)
  }

  // Crear objeto Mnemonic
  const mnemonicObj = ethers.Mnemonic.fromPhrase(mnemonicPhrase)

  // Derivar cuentas
  const derivedAccounts: string[] = []
  for (let i = 0; i < numAccounts; i++) {
    const path = `${DEFAULT_CONFIG.ACCOUNT_DERIVATION_PATH}/${i}`
    const wallet = ethers.HDNodeWallet.fromMnemonic(mnemonicObj, path)
    derivedAccounts.push(wallet.address)
  }

  Logger.success(`Derivadas ${derivedAccounts.length} cuentas`)
  return derivedAccounts
}

/**
 * eth_requestAccounts: Solicita conexión y abre connect.html
 */
async function ethRequestAccounts(
  sender: chrome.runtime.MessageSender
): Promise<string[]> {
  const accounts = await storage.getAccounts()
  if (!accounts || accounts.length === 0) {
    throw new Error(ERROR_MESSAGES.NO_ACCOUNTS)
  }

  const currentAccountIndex = await storage.getCurrentAccount()
  const origin = sender.tab?.url || 'unknown'

  // Solicitar conexión al usuario
  const connectResult = await requestUserConnection(
    origin,
    accounts,
    currentAccountIndex
  )

  if (connectResult.error) {
    throw new Error(connectResult.error)
  }

  return [connectResult.account]
}

/**
 * eth_accounts: Retorna cuentas actuales sin solicitar
 */
async function ethAccounts(): Promise<string[]> {
  const accounts = await storage.getAccounts()
  const currentAccountIndex = await storage.getCurrentAccount()

  if (!accounts || accounts.length === 0) {
    return []
  }

  return [accounts[currentAccountIndex]]
}

/**
 * eth_chainId: Retorna chainId actual
 */
async function ethChainId(): Promise<string> {
  return await storage.getChainId()
}

/**
 * eth_getBalance: Obtiene balance usando ethers
 */
async function ethGetBalance(
  address: string,
  blockTag: string = 'latest'
): Promise<string> {
  const chainId = await storage.getChainId()
  const rpcUrl = getRpcUrl(chainId)

  const provider = new ethers.JsonRpcProvider(rpcUrl)
  const balance = await provider.getBalance(address, blockTag)
  const balanceHex = '0x' + balance.toString(16)

  return balanceHex
}

/**
 * eth_sendTransaction: Solicita aprobación y firma transacción
 */
async function ethSendTransaction(tx: Transaction): Promise<string> {
  const chainId = await storage.getChainId()
  
  // Solicitar aprobación
  await requestUserApprovalAndSign(RPC_METHODS.ETH_SEND_TRANSACTION, [tx], chainId)

  // Usuario aprobó, ahora firmar
  const mnemonic = await storage.getMnemonic()
  if (!mnemonic) {
    throw new Error(ERROR_MESSAGES.NO_ACCOUNTS)
  }

  const currentAccountIndex = await storage.getCurrentAccount()
  const mnemonicObj = ethers.Mnemonic.fromPhrase(mnemonic)
  const path = `${DEFAULT_CONFIG.ACCOUNT_DERIVATION_PATH}/${currentAccountIndex}`
  const wallet = ethers.HDNodeWallet.fromMnemonic(mnemonicObj, path)

  // Conectar a provider
  const rpcUrl = getRpcUrl(chainId)
  const provider = new ethers.JsonRpcProvider(rpcUrl)
  const signer = wallet.connect(provider)

  // Obtener fee data (EIP-1559)
  const feeData = await provider.getFeeData()

  // Preparar transacción
  const txRequest: ethers.TransactionRequest = {
    to: tx.to,
    value: tx.value || '0x0',
    data: tx.data || '0x',
    maxFeePerGas: feeData.maxFeePerGas,
    maxPriorityFeePerGas: feeData.maxPriorityFeePerGas
  }

  // Enviar transacción
  const txResponse = await signer.sendTransaction(txRequest)
  Logger.success(`Transacción enviada: ${txResponse.hash}`)

  return txResponse.hash
}

/**
 * eth_signTypedData_v4: Solicita aprobación y firma EIP-712
 */
async function ethSignTypedDataV4(
  account: string,
  typedDataJson: string
): Promise<string> {
  const chainId = await storage.getChainId()
  
  // Solicitar aprobación
  await requestUserApprovalAndSign(
    RPC_METHODS.ETH_SIGN_TYPED_DATA_V4,
    [account, typedDataJson],
    chainId
  )

  // Usuario aprobó, ahora firmar
  const mnemonic = await storage.getMnemonic()
  if (!mnemonic) {
    throw new Error(ERROR_MESSAGES.NO_ACCOUNTS)
  }

  const accounts = await storage.getAccounts()
  const accountIndex = accounts.indexOf(account)
  if (accountIndex === -1) {
    throw new Error(ERROR_MESSAGES.INVALID_ACCOUNT_INDEX)
  }

  const mnemonicObj = ethers.Mnemonic.fromPhrase(mnemonic)
  const path = `${DEFAULT_CONFIG.ACCOUNT_DERIVATION_PATH}/${accountIndex}`
  const wallet = ethers.HDNodeWallet.fromMnemonic(mnemonicObj, path)

      // Parsear typed data
      const typedData: TypedData = JSON.parse(typedDataJson)
      const domain = typedData.domain
      const types: Record<string, Array<{ name: string; type: string }>> = {}
      for (const [key, value] of Object.entries(typedData.types)) {
        if (key !== 'EIP712Domain' && Array.isArray(value)) {
          types[key] = value
        }
      }
      const message = typedData.message

  // Firmar
  const signature = await wallet.signTypedData(domain, types, message)
  Logger.success(`Mensaje EIP-712 firmado`)

  return signature
}

/**
 * wallet_switchEthereumChain: Cambia la red actual
 */
async function walletSwitchEthereumChain(params: {
  chainId: string
}): Promise<null> {
  await storage.saveChainId(params.chainId)
  
  // Emitir evento chainChanged
  await emitEventToAllTabs('chainChanged', params.chainId)
  
  Logger.info(`Red cambiada a: ${params.chainId}`)
  return null
}

/**
 * Solicita conexión al usuario abriendo connect.html
 */
async function requestUserConnection(
  origin: string,
  accounts: string[],
  currentAccountIndex: number
): Promise<{ account: string; error?: string }> {
  return new Promise((resolve, reject) => {
    const requestId = ++connectionIdCounter

    // Guardar solicitud
    const connectRequest: ConnectRequest = {
      requestId,
      origin,
      accounts,
      currentAccountIndex,
      timestamp: Date.now()
    }

    storage.saveConnectRequest(connectRequest).then(() => {
      // Guardar Promise
      pendingConnections.set(requestId, { resolve, reject })

      // Abrir ventana de conexión
      chrome.windows.create(
        {
          url: chrome.runtime.getURL('connect.html'),
          type: 'popup',
          width: 420,
          height: 650
        },
        (window) => {
          if (chrome.runtime.lastError || !window) {
            reject(new Error('Failed to open connection window'))
            pendingConnections.delete(requestId)
          }
        }
      )

      // Timeout
      setTimeout(() => {
        if (pendingConnections.has(requestId)) {
          pendingConnections.delete(requestId)
          storage.removeConnectRequest()
          reject(new Error('Connection request timeout'))
        }
      }, DEFAULT_CONFIG.CONNECTION_TIMEOUT)
    })
  })
}

/**
 * Maneja respuesta de conexión
 */
async function handleConnectResponse(
  requestId: number,
  response: { success: boolean; account?: string; accountIndex?: number; error?: string }
): Promise<void> {
  const pending = pendingConnections.get(requestId)
  if (!pending) {
    Logger.warning(`Connection request ${requestId} not found`)
    return
  }

  pendingConnections.delete(requestId)
  await storage.removeConnectRequest()

  if (response.success && response.account && response.accountIndex !== undefined) {
    await storage.saveCurrentAccount(response.accountIndex)
    
    // Emitir evento accountsChanged
    await emitEventToAllTabs('accountsChanged', [response.account])
    
    pending.resolve({ account: response.account })
    Logger.success(`Conexión aprobada: ${response.account}`)
  } else {
    pending.reject(new Error(response.error || ERROR_MESSAGES.USER_REJECTED))
    Logger.warning(`Conexión rechazada`)
  }
}

/**
 * Solicita aprobación para firma abriendo notification.html
 */
async function requestUserApprovalAndSign(
  method: string,
  params: unknown[],
  chainId: string
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const approvalId = ++approvalIdCounter

    // Guardar solicitud
    const pendingRequest: PendingRequest = {
      approvalId,
      method,
      params,
      chainId,
      timestamp: Date.now()
    }

    storage.savePendingRequest(pendingRequest).then(() => {
      // Guardar Promise
      pendingApprovals.set(approvalId, { resolve, reject })

      // Actualizar badge
      chrome.action.setBadgeText({ text: pendingApprovals.size.toString() })

      // Notificación
      chrome.notifications.create(
        {
          type: 'basic',
          iconUrl: chrome.runtime.getURL('assets/icon128.png'),
          title: 'SafeWallet',
          message: `Solicitud de ${method}`
        },
        () => {}
      )

      // Abrir ventana de confirmación
      chrome.windows.create(
        {
          url: chrome.runtime.getURL('notification.html'),
          type: 'popup',
          width: 400,
          height: 600
        },
        (window) => {
          if (chrome.runtime.lastError || !window) {
            reject(new Error('Failed to open notification window'))
            pendingApprovals.delete(approvalId)
          }
        }
      )

      // Timeout
      setTimeout(() => {
        if (pendingApprovals.has(approvalId)) {
          pendingApprovals.delete(approvalId)
          storage.removePendingRequest()
          reject(new Error('Approval request timeout'))
        }
      }, DEFAULT_CONFIG.APPROVAL_TIMEOUT)
    })
  })
}

/**
 * Maneja respuesta de firma
 */
async function handleSignResponse(
  approvalId: number,
  response: { success: boolean; error?: string }
): Promise<void> {
  const pending = pendingApprovals.get(approvalId)
  if (!pending) {
    Logger.warning(`Approval request ${approvalId} not found`)
    return
  }

  pendingApprovals.delete(approvalId)
  await storage.removePendingRequest()

  // Actualizar badge
  chrome.action.setBadgeText({ text: pendingApprovals.size.toString() || '' })

  if (response.success) {
    pending.resolve(true)
    Logger.success(`Aprobación confirmada: ${approvalId}`)
  } else {
    pending.reject(new Error(response.error || ERROR_MESSAGES.USER_REJECTED))
    Logger.warning(`Aprobación rechazada: ${approvalId}`)
  }
}

/**
 * Emite evento a todas las pestañas
 */
async function emitEventToAllTabs(
  eventName: 'accountsChanged' | 'chainChanged',
  data: unknown
): Promise<void> {
  const tabs = await chrome.tabs.query({})
  tabs.forEach((tab) => {
    if (tab.id) {
      chrome.tabs.sendMessage(tab.id, {
        type: MESSAGE_TYPES.SAFEWALLET_EVENT,
        eventName,
        data
      }).catch(() => {
        // Ignorar errores de pestañas sin content script
      })
    }
  })
}

// Listener para cambios en storage (sincronización de eventos)
chrome.storage.onChanged.addListener((changes) => {
  if (changes[STORAGE_KEYS.CURRENT_ACCOUNT]) {
    // Obtener nueva cuenta y emitir evento
    storage.getAccounts().then((accounts) => {
      const newValue = changes[STORAGE_KEYS.CURRENT_ACCOUNT].newValue
      if (typeof newValue === 'string') {
        const newIndex = parseInt(newValue || '0', 10)
        if (accounts[newIndex]) {
          emitEventToAllTabs('accountsChanged', [accounts[newIndex]])
        }
      }
    })
  }

  if (changes[STORAGE_KEYS.CHAIN_ID]) {
    const newChainId = changes[STORAGE_KEYS.CHAIN_ID].newValue
    if (typeof newChainId === 'string' && newChainId) {
      emitEventToAllTabs('chainChanged', newChainId)
    }
  }
})

Logger.info('SafeWallet background service worker iniciado')

