'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ethers } from 'ethers';
import { NETWORK_CONFIG } from '@/config/web3';

interface Web3ContextType {
  provider: ethers.providers.Provider | null;
  signer: ethers.Signer | null;
  account: string | null;
  isConnected: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  loading: boolean;
  error: string | null;
}

const Web3Context = createContext<Web3ContextType | undefined>(undefined);

export function Web3Provider({ children }: { children: ReactNode }) {
  const [provider, setProvider] = useState<ethers.providers.Provider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initializeProvider();
  }, []);

  const initializeProvider = async () => {
    try {
      setLoading(true);
      setError(null);

      let prov: ethers.providers.Provider;
      let sig: ethers.Signer | null = null;
      let acc: string | null = null;

      if (typeof window.ethereum !== 'undefined') {
        prov = new ethers.providers.Web3Provider(window.ethereum);
        const accounts = await (prov as ethers.providers.Web3Provider).listAccounts();
        if (accounts.length > 0) {
          sig = prov.getSigner();
          acc = accounts[0];
        }
      } else {
        // Fallback a provider local (Anvil)
        prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
        const accounts = await prov.listAccounts();
        if (accounts.length > 0) {
          sig = prov.getSigner(accounts[0]);
          acc = accounts[0];
        }
      }

      setProvider(prov);
      setSigner(sig);
      setAccount(acc);
    } catch (err: any) {
      console.error('Error initializing provider:', err);
      setError(err.message || 'Failed to initialize provider');
    } finally {
      setLoading(false);
    }
  };

  const connect = async () => {
    try {
      setLoading(true);
      setError(null);

      if (typeof window.ethereum === 'undefined') {
        throw new Error('MetaMask no está instalado');
      }

      const prov = new ethers.providers.Web3Provider(window.ethereum);
      const accounts = await prov.send('eth_requestAccounts', []);

      if (accounts.length === 0) {
        throw new Error('No se pudo conectar a la wallet');
      }

      const sig = prov.getSigner();
      const acc = accounts[0];

      setProvider(prov);
      setSigner(sig);
      setAccount(acc);

      // Escuchar cambios de cuenta
      window.ethereum.on('accountsChanged', (accounts: string[]) => {
        if (accounts.length === 0) {
          disconnect();
        } else {
          setAccount(accounts[0]);
          setSigner(prov.getSigner());
        }
      });

      // Escuchar cambios de red
      window.ethereum.on('chainChanged', () => {
        window.location.reload();
      });
    } catch (err: any) {
      console.error('Error connecting wallet:', err);
      setError(err.message || 'Failed to connect wallet');
    } finally {
      setLoading(false);
    }
  };

  const disconnect = () => {
    setProvider(null);
    setSigner(null);
    setAccount(null);
  };

  return (
    <Web3Context.Provider
      value={{
        provider,
        signer,
        account,
        isConnected: !!account && !!signer,
        connect,
        disconnect,
        loading,
        error,
      }}
    >
      {children}
    </Web3Context.Provider>
  );
}

export function useWeb3() {
  const context = useContext(Web3Context);
  if (context === undefined) {
    throw new Error('useWeb3 must be used within a Web3Provider');
  }
  return context;
}

