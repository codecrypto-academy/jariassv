/**
 * @file contracts.ts
 * @description Tipos TypeScript para contratos y Web3
 */

export interface ContractAddresses {
  EUR: string;
  EURx: string;
}

export interface SuperfluidAddresses {
  resolver: string;
  host: string;
  governance: string;
  cfaV1: string;
  cfaV1Forwarder: string;
  idaV1: string;
  gdaV1: string;
  gdaV1Forwarder: string;
  superTokenFactory: string;
  superfluidLoader: string;
  toga: string;
  batchLiquidator: string;
  flowScheduler: string;
  vestingScheduler: string;
  vestingSchedulerV3: string;
  manager: string;
  wrapStrategy: string;
  macroForwarder: string;
}

export interface FlowInfo {
  timestamp: number;
  flowRate: string;
  deposit: string;
  owedDeposit: string;
}

export interface RealtimeBalance {
  availableBalance: string;
  deposit: string;
  owedDeposit: string;
  timestamp: number;
}

export interface StreamData {
  receiver: string;
  flowRate: string;
  balance: string;
  startTime: number;
  status: 'active' | 'paused';
}

export interface TokenBalance {
  EUR: string;
  EURx: string;
}

export interface ContractInfo {
  EUR: {
    address: string;
    name: string;
    symbol: string;
    decimals: number;
    totalSupply: string;
    balance: string;
    owner?: string;
  };
  EURx: {
    address: string;
    name: string;
    symbol: string;
    decimals: number;
    balance: string;
    underlyingToken?: string;
  };
  superTokenFactory?: string; // Dirección del Factory obtenida desde el Host
}

