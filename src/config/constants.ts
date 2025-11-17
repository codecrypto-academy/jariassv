/**
 * Configuración global de la aplicación SafeWallet
 * Variables de entorno y constantes del proyecto
 */

// Redes soportadas
export const NETWORKS = {
  ANVIL: {
    chainId: '0x7a69', // 31337
    name: 'Anvil Local',
    rpcUrl: 'http://localhost:8545',
    currency: 'ETH'
  },
  SEPOLIA: {
    chainId: '0xaa36a7', // 11155111
    name: 'Sepolia Testnet',
    rpcUrl: 'https://rpc.sepolia.org',
    currency: 'ETH'
  }
} as const

// Configuración por defecto
export const DEFAULT_CONFIG = {
  CHAIN_ID: NETWORKS.ANVIL.chainId,
  RPC_URL: NETWORKS.ANVIL.rpcUrl,
  NUM_ACCOUNTS: 5,
  ACCOUNT_DERIVATION_PATH: "m/44'/60'/0'/0",
  BALANCE_POLL_INTERVAL: 5000, // 5 segundos
  REQUEST_TIMEOUT: 30000, // 30 segundos
  APPROVAL_TIMEOUT: 120000, // 2 minutos
  CONNECTION_TIMEOUT: 60000 // 1 minuto
} as const

// Storage keys
export const STORAGE_KEYS = {
  MNEMONIC: 'safewallet_mnemonic',
  ACCOUNTS: 'safewallet_accounts',
  CURRENT_ACCOUNT: 'safewallet_current_account',
  CHAIN_ID: 'safewallet_chain_id',
  PENDING_REQUEST: 'safewallet_pending_request',
  CONNECT_REQUEST: 'safewallet_connect_request'
} as const

// Mensajes RPC types
export const MESSAGE_TYPES = {
  SAFEWALLET_RPC: 'SAFEWALLET_RPC',
  SAFEWALLET_REQUEST: 'SAFEWALLET_REQUEST',
  SAFEWALLET_RESPONSE: 'SAFEWALLET_RESPONSE',
  SAFEWALLET_EVENT: 'SAFEWALLET_EVENT',
  CONNECT_RESPONSE: 'CONNECT_RESPONSE',
  SIGN_RESPONSE: 'SIGN_RESPONSE'
} as const

// Métodos RPC soportados
export const RPC_METHODS = {
  // Wallet methods
  WALLET_DERIVE_ACCOUNTS: 'wallet_deriveAccounts',
  WALLET_SWITCH_ETHEREUM_CHAIN: 'wallet_switchEthereumChain',
  
  // Ethereum methods
  ETH_REQUEST_ACCOUNTS: 'eth_requestAccounts',
  ETH_ACCOUNTS: 'eth_accounts',
  ETH_CHAIN_ID: 'eth_chainId',
  ETH_GET_BALANCE: 'eth_getBalance',
  ETH_SEND_TRANSACTION: 'eth_sendTransaction',
  ETH_SIGN_TYPED_DATA_V4: 'eth_signTypedData_v4'
} as const

// Provider info para EIP-6963
export const PROVIDER_INFO = {
  uuid: 'safewallet-unique-id',
  name: 'SafeWallet',
  icon: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHZpZXdCb3g9IjAgMCAzMiAzMiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiByeD0iOCIgZmlsbD0iIzAwNzNGNSIvPgo8cGF0aCBkPSJNMTYgMTAuNjY2N0wxMiAxNkwxNiAyMS4zMzMzTDIwIDE2TDE2IDEwLjY2NjdaIiBzdHJva2U9IndoaXRlIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgo8L3N2Zz4K',
  rdns: 'io.safewallet'
} as const

// Mensajes de error
export const ERROR_MESSAGES = {
  NO_ACCOUNTS: 'No accounts available. Please setup wallet.',
  INVALID_MNEMONIC: 'Invalid mnemonic phrase',
  INVALID_ACCOUNT_INDEX: 'Invalid account index',
  USER_REJECTED: 'User rejected the request',
  TIMEOUT: 'Request timeout',
  NETWORK_NOT_SUPPORTED: 'Network not supported',
  TRANSACTION_FAILED: 'Transaction failed'
} as const

