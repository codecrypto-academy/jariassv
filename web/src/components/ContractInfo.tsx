'use client';

import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { getEURContract, getEURxSuperToken, getSuperfluidFramework } from '@/lib/superfluid';
import { CONTRACT_ADDRESSES, SUPERFLUID_ADDRESSES, NETWORK_CONFIG } from '@/config/web3';
import type { ContractInfo } from '@/types/contracts';

export default function ContractInfo() {
  const [contractInfo, setContractInfo] = useState<ContractInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccount] = useState<string | null>(null);

  useEffect(() => {
    loadContractInfo();
  }, []);

  const loadContractInfo = async () => {
    try {
      setLoading(true);
      setError(null);

      // Conectar al provider
      let provider: ethers.providers.Provider;
      if (typeof window.ethereum !== 'undefined') {
        provider = new ethers.providers.Web3Provider(window.ethereum);
        const accounts = await (provider as ethers.providers.Web3Provider).listAccounts();
        if (accounts.length > 0) {
          setAccount(accounts[0]);
        }
      } else {
        provider = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
        const accounts = await provider.listAccounts();
        if (accounts.length > 0) {
          setAccount(accounts[0]);
        }
      }

      // Obtener información del contrato EUR
      if (!CONTRACT_ADDRESSES.EUR) {
        throw new Error('EUR contract address not configured');
      }

      const EUR = getEURContract(provider);
      const [name, symbol, decimals, totalSupply] = await Promise.all([
        EUR.name(),
        EUR.symbol(),
        EUR.decimals(),
        EUR.totalSupply(),
      ]);

      // Obtener owner (si está disponible)
      let owner = 'N/A';
      try {
        owner = await EUR.owner();
      } catch {
        // El contrato puede no tener función owner pública
      }

      let balance = '0';
      if (account) {
        balance = ethers.utils.formatEther(await EUR.balanceOf(account));
      }

      // Obtener información del Super Token EURx
      let EURxInfo = {
        address: CONTRACT_ADDRESSES.EURx || 'Not deployed',
        name: 'Super Euro',
        symbol: 'EURx',
        decimals: 18,
        balance: '0',
        underlyingToken: CONTRACT_ADDRESSES.EUR,
      };

      if (CONTRACT_ADDRESSES.EURx) {
        try {
          const EURx = await getEURxSuperToken(provider);
          EURxInfo.address = EURx.address;
          EURxInfo.name = await EURx.name();
          EURxInfo.symbol = await EURx.symbol();
          EURxInfo.decimals = await EURx.decimals();

          if (account) {
            const EURxBalance = await EURx.balanceOf({
              account: account,
              providerOrSigner: provider,
            });
            EURxInfo.balance = ethers.utils.formatEther(EURxBalance);
          }

          // Obtener underlying token
          try {
            const underlyingToken = await EURx.underlyingToken();
            EURxInfo.underlyingToken = underlyingToken;
          } catch {
            // Si no está disponible, usar el configurado
          }
        } catch (err: any) {
          console.warn('EURx not available:', err);
          // Si el error es sobre el fork, no lanzar error fatal, solo mostrar advertencia
          if (err.message?.includes('Fork de mainnet')) {
            // Mantener información básica pero mostrar que requiere fork
            EURxInfo.address = CONTRACT_ADDRESSES.EURx;
          }
        }
      }

      // Obtener SuperTokenFactory desde el Host
      let superTokenFactory = SUPERFLUID_ADDRESSES.superTokenFactory;
      try {
        const HOST_ABI = [
          'function getSuperTokenFactory() external view returns (address)',
        ];
        const host = new ethers.Contract(
          SUPERFLUID_ADDRESSES.host,
          HOST_ABI,
          provider
        );
        superTokenFactory = await host.getSuperTokenFactory();
        console.log('SuperTokenFactory obtenido desde Host:', superTokenFactory);
      } catch (err) {
        console.warn('No se pudo obtener Factory desde Host, usando dirección configurada:', err);
      }

      setContractInfo({
        EUR: {
          address: CONTRACT_ADDRESSES.EUR,
          name,
          symbol,
          decimals,
          totalSupply: ethers.utils.formatEther(totalSupply),
          balance,
          owner,
        },
        EURx: EURxInfo,
        superTokenFactory,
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
    alert('Dirección copiada al portapapeles');
  };

  const getExplorerUrl = (address: string) => {
    // Para local, no hay explorador, pero podrías usar un explorador de testnet
    return `https://etherscan.io/address/${address}`;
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
        <h1 className="text-3xl font-bold text-gray-800">Información del Contrato</h1>
        <button
          onClick={loadContractInfo}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Actualizar
        </button>
      </div>

      {/* EUR Token Information */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-2xl font-semibold text-gray-800 mb-6">Contrato EUR</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="text-sm font-medium text-gray-600">Nombre</label>
            <p className="text-lg font-semibold text-gray-800">{contractInfo.EUR.name}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Símbolo</label>
            <p className="text-lg font-semibold text-gray-800">{contractInfo.EUR.symbol}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Decimals</label>
            <p className="text-lg font-semibold text-gray-800">{contractInfo.EUR.decimals}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Total Supply</label>
            <p className="text-lg font-semibold text-gray-800">
              {parseFloat(contractInfo.EUR.totalSupply).toLocaleString()} {contractInfo.EUR.symbol}
            </p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Owner</label>
            <div className="flex items-center space-x-2">
              <p className="text-sm font-mono text-gray-800 break-all">{contractInfo.EUR.owner}</p>
              {contractInfo.EUR.owner !== 'N/A' && (
                <button
                  onClick={() => copyToClipboard(contractInfo.EUR.owner)}
                  className="text-blue-600 hover:text-blue-800"
                  title="Copiar"
                >
                  📋
                </button>
              )}
            </div>
          </div>
          
          {account && (
            <div>
              <label className="text-sm font-medium text-gray-600">Tu Balance</label>
              <p className="text-lg font-semibold text-gray-800">
                {parseFloat(contractInfo.EUR.balance).toFixed(4)} {contractInfo.EUR.symbol}
              </p>
            </div>
          )}
          
          <div className="md:col-span-2">
            <label className="text-sm font-medium text-gray-600">Contract Address</label>
            <div className="flex items-center space-x-2 mt-1">
              <p className="text-sm font-mono text-gray-800 break-all flex-1">
                {contractInfo.EUR.address}
              </p>
              <button
                onClick={() => copyToClipboard(contractInfo.EUR.address)}
                className="px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors text-sm"
                title="Copiar dirección"
              >
                📋 Copiar
              </button>
              <a
                href={getExplorerUrl(contractInfo.EUR.address)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors text-sm"
              >
                🔗 Explorer
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* EURx Super Token Information */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-2xl font-semibold text-gray-800 mb-6">Super Token EURx</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="text-sm font-medium text-gray-600">Nombre</label>
            <p className="text-lg font-semibold text-gray-800">{contractInfo.EURx.name}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Símbolo</label>
            <p className="text-lg font-semibold text-gray-800">{contractInfo.EURx.symbol}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Decimals</label>
            <p className="text-lg font-semibold text-gray-800">{contractInfo.EURx.decimals}</p>
          </div>
          
          {account && (
            <div>
              <label className="text-sm font-medium text-gray-600">Tu Balance</label>
              <p className="text-lg font-semibold text-gray-800">
                {parseFloat(contractInfo.EURx.balance).toFixed(4)} {contractInfo.EURx.symbol}
              </p>
            </div>
          )}
          
          <div>
            <label className="text-sm font-medium text-gray-600">Underlying Token</label>
            <div className="flex items-center space-x-2">
              <p className="text-sm font-mono text-gray-800 break-all">
                {contractInfo.EURx.underlyingToken}
              </p>
              <button
                onClick={() => copyToClipboard(contractInfo.EURx.underlyingToken)}
                className="text-blue-600 hover:text-blue-800"
                title="Copiar"
              >
                📋
              </button>
            </div>
          </div>
          
          <div className="md:col-span-2">
            <label className="text-sm font-medium text-gray-600">Contract Address</label>
            {contractInfo.EURx.address !== 'Not deployed' ? (
              <div className="flex items-center space-x-2 mt-1">
                <p className="text-sm font-mono text-gray-800 break-all flex-1">
                  {contractInfo.EURx.address}
                </p>
                <button
                  onClick={() => copyToClipboard(contractInfo.EURx.address)}
                  className="px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors text-sm"
                  title="Copiar dirección"
                >
                  📋 Copiar
                </button>
                <a
                  href={getExplorerUrl(contractInfo.EURx.address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors text-sm"
                >
                  🔗 Explorer
                </a>
              </div>
            ) : (
              <p className="text-sm text-yellow-600 mt-1">No desplegado aún</p>
            )}
          </div>
        </div>
      </div>

      {/* Superfluid Network Information */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-2xl font-semibold text-gray-800 mb-6">Información de Superfluid</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="text-sm font-medium text-gray-600">Network</label>
            <p className="text-lg font-semibold text-gray-800">{NETWORK_CONFIG.networkName}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Chain ID</label>
            <p className="text-lg font-semibold text-gray-800">{NETWORK_CONFIG.chainId}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">RPC URL</label>
            <p className="text-sm font-mono text-gray-600 break-all">{NETWORK_CONFIG.rpcUrl}</p>
          </div>
          
          {account && (
            <div>
              <label className="text-sm font-medium text-gray-600">Connected Account</label>
              <p className="text-sm font-mono text-gray-600 break-all">{account}</p>
            </div>
          )}
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Contratos Superfluid</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Resolver</span>
              <div className="flex items-center space-x-2">
                <span className="text-sm font-mono text-gray-800">{SUPERFLUID_ADDRESSES.resolver}</span>
                <button onClick={() => copyToClipboard(SUPERFLUID_ADDRESSES.resolver)} className="text-blue-600">📋</button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Host</span>
              <div className="flex items-center space-x-2">
                <span className="text-sm font-mono text-gray-800">{SUPERFLUID_ADDRESSES.host}</span>
                <button onClick={() => copyToClipboard(SUPERFLUID_ADDRESSES.host)} className="text-blue-600">📋</button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">CFA V1</span>
              <div className="flex items-center space-x-2">
                <span className="text-sm font-mono text-gray-800">{SUPERFLUID_ADDRESSES.cfaV1}</span>
                <button onClick={() => copyToClipboard(SUPERFLUID_ADDRESSES.cfaV1)} className="text-blue-600">📋</button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Super Token Factory</span>
              <div className="flex items-center space-x-2">
                <span className="text-sm font-mono text-gray-800">
                  {contractInfo?.superTokenFactory || SUPERFLUID_ADDRESSES.superTokenFactory}
                </span>
                <button 
                  onClick={() => copyToClipboard(contractInfo?.superTokenFactory || SUPERFLUID_ADDRESSES.superTokenFactory)} 
                  className="text-blue-600"
                >
                  📋
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

