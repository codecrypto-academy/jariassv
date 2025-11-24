'use client';

import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { getEURContract, getEURxSuperToken, getSuperfluidFramework } from '@/lib/superfluid';
import { CONTRACT_ADDRESSES, NETWORK_CONFIG } from '@/config/web3';
import { useWeb3 } from '@/contexts/Web3Context';
import type { ContractInfo } from '@/types/contracts';

export default function Dashboard() {
  const { provider: contextProvider, account: contextAccount } = useWeb3();
  const [contractInfo, setContractInfo] = useState<ContractInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (contextProvider && contextAccount) {
      loadContractInfo();
    }
  }, [contextProvider, contextAccount]);

  const loadContractInfo = async () => {
    if (!contextProvider) {
      setError('Provider not available. Please wait for connection.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Usar el provider del contexto (ya es Anvil con Wallet signer)
      const provider = contextProvider;

      // Obtener información del contrato EUR
      if (!CONTRACT_ADDRESSES.EUR) {
        throw new Error('EUR contract address not configured. Please run the deployment script first.');
      }

      console.log('Dashboard: EUR Address from config:', CONTRACT_ADDRESSES.EUR);
      console.log('Dashboard: Provider:', provider.constructor.name);
      console.log('Dashboard: RPC URL:', NETWORK_CONFIG.rpcUrl);

      // Verificar que el contrato existe antes de intentar llamar a sus métodos
      let contractCode: string;
      try {
        contractCode = await provider.getCode(CONTRACT_ADDRESSES.EUR);
        console.log('Dashboard: Contract code length:', contractCode?.length || 0);
      } catch (err: any) {
        console.error('Dashboard: Error getting contract code:', err);
        throw new Error(
          `Failed to check EUR contract at address ${CONTRACT_ADDRESSES.EUR}. ` +
          `Error: ${err.message}. ` +
          `Make sure Anvil is running on ${NETWORK_CONFIG.rpcUrl}`
        );
      }

      if (!contractCode || contractCode === '0x' || contractCode === '0x0') {
        throw new Error(
          `EUR contract does not exist at address ${CONTRACT_ADDRESSES.EUR}. ` +
          `Please deploy the contract first using: ./scripts/deploy.sh`
        );
      }

      const EUR = getEURContract(provider);
      console.log('Dashboard: EUR contract instance created at:', EUR.address);
      
      // Intentar obtener información del contrato EUR con manejo de errores
      let name, symbol, decimals, totalSupply;
      try {
        console.log('Dashboard: Calling contract methods...');
        [name, symbol, decimals, totalSupply] = await Promise.all([
          EUR.name(),
          EUR.symbol(),
          EUR.decimals(),
          EUR.totalSupply(),
        ]);
        console.log('Dashboard: Contract info retrieved:', { name, symbol, decimals, totalSupply: totalSupply.toString() });
      } catch (err: any) {
        // Si hay error de bloque fuera de rango, intentar con llamadas individuales
        if (err.message?.includes('BlockOutOfRangeError') || 
            err.message?.includes('block height')) {
          console.warn('Block range error, trying individual calls:', err.message);
          name = await EUR.name().catch(() => 'Euro');
          symbol = await EUR.symbol().catch(() => 'EUR');
          decimals = await EUR.decimals().catch(() => 18);
          totalSupply = await EUR.totalSupply().catch(() => ethers.BigNumber.from(0));
        } else if (err.code === 'CALL_EXCEPTION' || err.message?.includes('CALL_EXCEPTION')) {
          // Si el contrato existe pero la llamada falla, puede ser un problema de ABI o fork
          throw new Error(
            `Failed to call EUR contract at ${CONTRACT_ADDRESSES.EUR}. ` +
            `The contract exists but the call failed. This might indicate: ` +
            `1. The contract ABI doesn't match, or ` +
            `2. The mainnet fork is not active. ` +
            `Error: ${err.message}`
          );
        } else {
          throw err;
        }
      }

      let balance = '0';
      if (contextAccount) {
        balance = ethers.utils.formatEther(await EUR.balanceOf(contextAccount));
      }

      // Obtener información del Super Token EURx
      let EURxInfo = {
        address: CONTRACT_ADDRESSES.EURx || 'Not deployed',
        name: 'Super Euro',
        symbol: 'EURx',
        decimals: 18,
        balance: '0',
      };

      if (CONTRACT_ADDRESSES.EURx) {
        // Verificar que el contrato EURx existe antes de intentar llamar a sus métodos
        const eurxCode = await provider.getCode(CONTRACT_ADDRESSES.EURx).catch(() => '0x');
        if (!eurxCode || eurxCode === '0x' || eurxCode === '0x0') {
          console.warn(`EURx contract does not exist at ${CONTRACT_ADDRESSES.EURx}. It may not be deployed yet.`);
          EURxInfo.address = 'Not deployed';
        } else {
          try {
            const EURx = await getEURxSuperToken(provider);
            
            // Verificar que EURx se cargó correctamente
            if (!EURx || !EURx.address) {
              throw new Error('EURx SuperToken no se cargó correctamente');
            }
            
            EURxInfo.address = EURx.address;
            
            // Intentar obtener información del SuperToken con manejo de errores
            try {
              EURxInfo.name = await EURx.name();
            } catch (err: any) {
              console.warn('Error getting EURx name:', err);
              EURxInfo.name = 'Super Euro'; // Valor por defecto
            }
            
            try {
              EURxInfo.symbol = await EURx.symbol();
            } catch (err: any) {
              console.warn('Error getting EURx symbol:', err);
              EURxInfo.symbol = 'EURx'; // Valor por defecto
            }
            
            try {
              EURxInfo.decimals = await EURx.decimals();
            } catch (err: any) {
              console.warn('Error getting EURx decimals:', err);
              EURxInfo.decimals = 18; // Valor por defecto
            }

            if (contextAccount) {
              try {
                // Intentar obtener balance usando balanceOf
                const EURxBalance = await EURx.balanceOf({
                  account: contextAccount,
                  providerOrSigner: provider,
                });
                EURxInfo.balance = ethers.utils.formatEther(EURxBalance);
                console.log('Dashboard: EURx balance (balanceOf):', EURxInfo.balance);
              } catch (balanceError: any) {
                console.warn('Error getting EURx balance with balanceOf, trying realtimeBalanceOf:', balanceError);
                // Si falla, intentar con realtimeBalanceOf
                try {
                  const realtimeBalance = await EURx.realtimeBalanceOf({
                    account: contextAccount,
                    providerOrSigner: provider,
                    timestamp: Date.now(),
                  });
                  EURxInfo.balance = ethers.utils.formatEther(realtimeBalance.availableBalance);
                  console.log('Dashboard: EURx balance (realtimeBalanceOf):', EURxInfo.balance);
                } catch (realtimeError: any) {
                  console.warn('Error getting EURx balance with realtimeBalanceOf:', realtimeError);
                  // Si ambos fallan, intentar con el contrato ERC20 directamente
                  try {
                    const ERC20_ABI = ['function balanceOf(address) view returns (uint256)'];
                    const eurxContract = new ethers.Contract(EURx.address, ERC20_ABI, provider);
                    const balance = await eurxContract.balanceOf(contextAccount);
                    EURxInfo.balance = ethers.utils.formatEther(balance);
                    console.log('Dashboard: EURx balance (direct contract call):', EURxInfo.balance);
                  } catch (directError: any) {
                    console.error('Error getting EURx balance with direct contract call:', directError);
                    EURxInfo.balance = '0';
                  }
                }
              }
            }
          } catch (err: any) {
            console.warn('EURx not available:', err);
            // Manejar errores específicos de bloque fuera de rango
            if (err.message?.includes('BlockOutOfRangeError') || 
                err.message?.includes('block height') ||
                err.message?.includes('Fork de mainnet') ||
                err.code === 'CALL_EXCEPTION') {
              // Mantener información básica pero mostrar que requiere fork
              EURxInfo.address = CONTRACT_ADDRESSES.EURx;
              console.warn('EURx info limited due to block range error. This is normal in forked environments.');
            }
          }
        }
      }

      setContractInfo({
        EUR: {
          address: CONTRACT_ADDRESSES.EUR,
          name,
          symbol,
          decimals,
          totalSupply: ethers.utils.formatEther(totalSupply),
          balance,
        },
        EURx: EURxInfo,
      });
    } catch (err: any) {
      console.error('Error loading contract info:', err);
      setError(err.message || 'Failed to load contract information');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    // Aquí podrías agregar una notificación toast
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">Error: {error}</p>
        <button
          onClick={loadContractInfo}
          className="mt-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!contractInfo) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-800">Dashboard</h1>
        <button
          onClick={loadContractInfo}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Refresh
        </button>
      </div>

      {/* Contract Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* EUR Token Card */}
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-800">EUR Token</h2>
            <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
              Active
            </span>
          </div>
          
          <div className="space-y-3">
            <div>
              <label className="text-sm text-gray-600">Name</label>
              <p className="text-lg font-medium text-gray-800">{contractInfo.EUR.name}</p>
            </div>
            
            <div>
              <label className="text-sm text-gray-600">Symbol</label>
              <p className="text-lg font-medium text-gray-800">{contractInfo.EUR.symbol}</p>
            </div>
            
            <div>
              <label className="text-sm text-gray-600">Total Supply</label>
              <p className="text-lg font-medium text-gray-800">
                {parseFloat(contractInfo.EUR.totalSupply).toLocaleString()} {contractInfo.EUR.symbol}
              </p>
            </div>
            
            <div>
              <label className="text-sm text-gray-600">Your Balance</label>
              <p className="text-lg font-medium text-gray-800">
                {parseFloat(contractInfo.EUR.balance).toFixed(4)} {contractInfo.EUR.symbol}
              </p>
            </div>
            
            <div>
              <label className="text-sm text-gray-600">Contract Address</label>
              <div className="flex items-center space-x-2">
                <p className="text-sm font-mono text-gray-600 break-all">
                  {contractInfo.EUR.address}
                </p>
                <button
                  onClick={() => copyToClipboard(contractInfo.EUR.address)}
                  className="text-blue-600 hover:text-blue-800"
                  title="Copy address"
                >
                  📋
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* EURx Super Token Card */}
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-800">EURx Super Token</h2>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              contractInfo.EURx.address !== 'Not deployed'
                ? 'bg-green-100 text-green-800'
                : 'bg-yellow-100 text-yellow-800'
            }`}>
              {contractInfo.EURx.address !== 'Not deployed' ? 'Active' : 'Not Deployed'}
            </span>
          </div>
          
          <div className="space-y-3">
            <div>
              <label className="text-sm text-gray-600">Name</label>
              <p className="text-lg font-medium text-gray-800">{contractInfo.EURx.name}</p>
            </div>
            
            <div>
              <label className="text-sm text-gray-600">Symbol</label>
              <p className="text-lg font-medium text-gray-800">{contractInfo.EURx.symbol}</p>
            </div>
            
            <div>
              <label className="text-sm text-gray-600">Your Balance</label>
              <p className="text-lg font-medium text-gray-800">
                {parseFloat(contractInfo.EURx.balance).toFixed(4)} {contractInfo.EURx.symbol}
              </p>
            </div>
            
            <div>
              <label className="text-sm text-gray-600">Contract Address</label>
              <div className="flex items-center space-x-2">
                <p className="text-sm font-mono text-gray-600 break-all">
                  {contractInfo.EURx.address}
                </p>
                {contractInfo.EURx.address !== 'Not deployed' && (
                  <button
                    onClick={() => copyToClipboard(contractInfo.EURx.address)}
                    className="text-blue-600 hover:text-blue-800"
                    title="Copy address"
                  >
                    📋
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Network Information */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Network Information</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-600">Network</label>
            <p className="text-lg font-medium text-gray-800">{NETWORK_CONFIG.networkName}</p>
          </div>
          <div>
            <label className="text-sm text-gray-600">Chain ID</label>
            <p className="text-lg font-medium text-gray-800">{NETWORK_CONFIG.chainId}</p>
          </div>
          <div>
            <label className="text-sm text-gray-600">RPC URL</label>
            <p className="text-sm font-mono text-gray-600 break-all">{NETWORK_CONFIG.rpcUrl}</p>
          </div>
          {contextAccount && (
            <div>
              <label className="text-sm text-gray-600">Connected Account</label>
              <p className="text-sm font-mono text-gray-600 break-all">{contextAccount}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

