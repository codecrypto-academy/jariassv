/**
 * Manifest de la extensión SafeWallet
 * Generado automáticamente en dist/manifest.json durante el build
 */

// Definir tipo ManifestV3 manualmente ya que @types/chrome no lo exporta
interface ManifestV3 {
  manifest_version: 3
  name: string
  version: string
  description?: string
  permissions?: string[]
  host_permissions?: string[]
  action?: {
    default_popup?: string
    default_icon?: Record<string, string>
  }
  background?: {
    service_worker: string
    type?: 'module'
  }
  content_scripts?: Array<{
    matches: string[]
    js: string[]
    run_at?: string
    all_frames?: boolean
  }>
  web_accessible_resources?: Array<{
    resources: string[]
    matches: string[]
  }>
  icons?: Record<string, string>
}

const manifest: ManifestV3 = {
  manifest_version: 3,
  name: 'SafeWallet',
  version: '1.0.0',
  description:
    'Wallet extension para Ethereum con soporte EIP-1193, EIP-712 y EIP-6963',

  permissions: [
    'storage', // Para chrome.storage.local
    'activeTab', // Para interactuar con pestaña activa
    'tabs', // Para chrome.tabs.query
    'notifications' // Para chrome.notifications
  ],

  host_permissions: [
    'http://localhost:8545/*', // Anvil local
    'https://rpc.sepolia.org/*' // Sepolia testnet
  ],

  action: {
    default_popup: 'index.html',
    default_icon: {
      '16': 'assets/icon16.png',
      '48': 'assets/icon48.png',
      '128': 'assets/icon128.png'
    }
  },

  background: {
    service_worker: 'background.js',
    type: 'module' // Requerido para ES6 imports
  },

  content_scripts: [
    {
      matches: ['<all_urls>'],
      js: ['content-script.js'],
      run_at: 'document_start',
      all_frames: true
    }
  ],

  web_accessible_resources: [
    {
      resources: ['inject.js'],
      matches: ['<all_urls>']
    }
  ],

  icons: {
    '16': 'assets/icon16.png',
    '48': 'assets/icon48.png',
    '128': 'assets/icon128.png'
  }
}

export default manifest

