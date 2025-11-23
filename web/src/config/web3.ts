/**
 * @file web3.ts
 * @description Configuración de Web3 y direcciones de contratos
 */

// Direcciones de contratos Superfluid en Ethereum Mainnet
export const SUPERFLUID_ADDRESSES = {
  resolver: '0xeE4cD028f5fdaAdeA99f8fc38e8bA8A57c90Be53',
  host: '0x4E583d9390082B65Bef884b629DFA426114CED6d',
  governance: '0xe2E14e2C4518cB06c32Cd0818B4C01f53E1Ba653',
  cfaV1: '0x2844c1BBdA121E9E43105630b9C8310e5c72744b',
  cfaV1Forwarder: '0xcfA132E353cB4E398080B9700609bb008eceB125',
  idaV1: '0xbCF9cfA8Da20B591790dF27DE65C1254Bf91563d',
  gdaV1: '0xAAdBB3Eee3Bd080f5353d86DdF1916aCA3fAC842',
  gdaV1Forwarder: '0x6DA13Bde224A05a288748d857b9e7DDEffd1dE08',
  superTokenFactory: '0x0422689cc4087b6B7280e0a7e7F655200ec86Ae1',
  superfluidLoader: '0xcb05535bd212eCFC4B7b9db81d6C2C768b726776',
  toga: '0x8B5a2CF69a56d7F8Fa027edcA23594cdDF544dDc',
  batchLiquidator: '0x42B709822F18595443c308c1BE5E63CbFEf06481',
  flowScheduler: '0xAA0cD305eD020137E302CeCede7b18c0A05aCCDA',
  vestingScheduler: '0x39D5cBBa9adEBc25085a3918d36D5325546C001B',
  vestingSchedulerV3: '0xbeEDf563D41dcb3e1b7e0B0f7a86685Fd73Ce84C',
  manager: '0x30aE282CF477E2eF28B14d0125aCEAd57Fe1d7a1',
  wrapStrategy: '0x1D65c6d3AD39d454Ea8F682c49aE7744706eA96d',
  macroForwarder: '0xFD0268E33111565dE546af2675351A4b1587F89F',
};

// Direcciones de contratos desplegados (actualizar después del deployment)
// TODO: Actualizar estas direcciones después de desplegar los contratos
export const CONTRACT_ADDRESSES = {
  EUR: process.env.NEXT_PUBLIC_EUR_ADDRESS || '', // Dirección del contrato Euro
  EURx: process.env.NEXT_PUBLIC_EURX_ADDRESS || '', // Dirección del Super Token EURx
};

// Configuración de red
export const NETWORK_CONFIG = {
  chainId: 31337, // Anvil local (cambiar según la red)
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || 'http://127.0.0.1:8545',
  networkName: 'Local Anvil',
};

// Flow rate para 2000 EUR/mes
// 2000 EUR/mes = 2000 / (30 * 24 * 60 * 60) = 0.000771604938271604 EUR/segundo
// = 771604938271604 wei/segundo
export const DEFAULT_FLOW_RATE = {
  EUR_PER_MONTH: 2000,
  WEI_PER_SECOND: '771604938271604', // wei/segundo para 2000 EUR/mes
};

// ABI básico del contrato Euro (simplificado)
export const EUR_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function mint(address to, uint256 amount)',
  'function burn(address from, uint256 amount)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
];

