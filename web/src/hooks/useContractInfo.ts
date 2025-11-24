import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { getEURContract, getEURxSuperToken } from '@/lib/superfluid';
import { CONTRACT_ADDRESSES } from '@/config/web3';
import { useWeb3 } from '@/contexts/Web3Context';
import type { ContractInfo } from '@/types/contracts';

export function useContractInfo() {
  const { provider, account } = useWeb3();
  const [contractInfo, setContractInfo] = useState<ContractInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadContractInfo = async () => {
    if (!provider) return;

    try {
      setLoading(true);
      setError(null);

      if (!CONTRACT_ADDRESSES.EUR) {
        throw new Error('EUR contract address not configured');
      }

      const EUR = getEURContract(provider);
      
      // Intentar obtener información del contrato EUR con manejo de errores
      let name, symbol, decimals, totalSupply;
      try {
        [name, symbol, decimals, totalSupply] = await Promise.all([
          EUR.name(),
          EUR.symbol(),
          EUR.decimals(),
          EUR.totalSupply(),
        ]);
      } catch (err: any) {
        // Si hay error de bloque fuera de rango, intentar con llamadas individuales
        if (err.message?.includes('BlockOutOfRangeError') || 
            err.message?.includes('block height')) {
          console.warn('Block range error, trying individual calls:', err.message);
          name = await EUR.name().catch(() => 'Euro');
          symbol = await EUR.symbol().catch(() => 'EUR');
          decimals = await EUR.decimals().catch(() => 18);
          totalSupply = await EUR.totalSupply().catch(() => ethers.BigNumber.from(0));
        } else {
          throw err;
        }
      }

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

          try {
            const underlyingToken = await EURx.underlyingToken();
            EURxInfo.underlyingToken = underlyingToken;
          } catch {
            // Si no está disponible, usar el configurado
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
      });
    } catch (err: any) {
      console.error('Error loading contract info:', err);
      setError(err.message || 'Failed to load contract information');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContractInfo();
  }, [provider, account]);

  return { contractInfo, loading, error, refresh: loadContractInfo };
}

