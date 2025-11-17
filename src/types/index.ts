/**
 * Tipos TypeScript globales para SafeWallet
 */

// Tipos para storage
export interface WalletStorage {
  mnemonic?: string
  accounts?: string[]
  currentAccount?: string
  chainId?: string
}

export interface PendingRequest {
  approvalId: number
  method: string
  params: unknown[]
  chainId: string
  timestamp: number
}

export interface ConnectRequest {
  requestId: number
  origin: string
  accounts: string[]
  currentAccountIndex: number
  timestamp: number
}

// Tipos para eventos
export type EventName = 'accountsChanged' | 'chainChanged' | 'connect' | 'disconnect'

export interface EventListener {
  (data: unknown): void
}

// Tipos para provider EIP-1193
export interface RequestArguments {
  method: string
  params?: unknown[]
}

export interface EthereumProvider {
  request(args: RequestArguments): Promise<unknown>
  on(eventName: EventName, callback: EventListener): void
  removeListener(eventName: EventName, callback: EventListener): void
  isSafeWallet?: boolean
}

// Tipos para mensajes entre componentes
export interface SafeWalletRPCMessage {
  type: 'SAFEWALLET_RPC'
  method: string
  params?: unknown[]
}

export interface SafeWalletRequestMessage {
  type: 'SAFEWALLET_REQUEST'
  id: number
  method: string
  params?: unknown[]
}

export interface SafeWalletResponseMessage {
  type: 'SAFEWALLET_RESPONSE'
  id: number
  result?: unknown
  error?: string
}

export interface SafeWalletEventMessage {
  type: 'SAFEWALLET_EVENT'
  eventName: EventName
  data: unknown
}

export type SafeWalletMessage =
  | SafeWalletRPCMessage
  | SafeWalletRequestMessage
  | SafeWalletResponseMessage
  | SafeWalletEventMessage

// Tipos para transacciones
export interface Transaction {
  from?: string
  to: string
  value?: string
  data?: string
  gas?: string
  gasPrice?: string
  maxFeePerGas?: string
  maxPriorityFeePerGas?: string
}

// Tipos para EIP-712
export interface TypedData {
  types: {
    EIP712Domain: Array<{ name: string; type: string }>
    [key: string]: Array<{ name: string; type: string }>
  }
  domain: {
    name?: string
    version?: string
    chainId?: number
    verifyingContract?: string
  }
  message: Record<string, unknown>
}

// Tipos para logs
export interface Log {
  id: string
  timestamp: number
  type: 'info' | 'success' | 'error' | 'warning'
  message: string
  data?: unknown
}

