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

      // Para desarrollo local, siempre usar Anvil directamente
      // Esto evita problemas con MetaMask que puede estar en otra red
      console.log('Web3Context: Initializing provider for Anvil...');
      prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
      
      // Verificar que Anvil está respondiendo
      try {
        const network = await prov.getNetwork();
        console.log('Web3Context: Anvil network:', {
          chainId: network.chainId,
          name: network.name,
          expectedChainId: NETWORK_CONFIG.chainId
        });
        
        if (network.chainId !== NETWORK_CONFIG.chainId) {
          console.warn(`Web3Context: Chain ID mismatch. Expected ${NETWORK_CONFIG.chainId}, got ${network.chainId}`);
        }
      } catch (err) {
        console.error('Web3Context: Error getting network from Anvil:', err);
        throw new Error(`Cannot connect to Anvil at ${NETWORK_CONFIG.rpcUrl}. Make sure Anvil is running.`);
      }
      
      const accounts = await prov.listAccounts();
      console.log('Web3Context: Anvil accounts:', accounts.length);
      if (accounts.length > 0) {
        sig = prov.getSigner(accounts[0]);
        acc = accounts[0];
        console.log('Web3Context: Using account:', acc);
      } else {
        console.warn('Web3Context: No accounts found in Anvil');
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

      // Para desarrollo local, siempre usar Anvil
      // No necesitamos MetaMask para desarrollo local
      console.log('Web3Context: connect() called - using Anvil');
      const prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
      
      // Verificar que Anvil está respondiendo
      const network = await prov.getNetwork();
      if (network.chainId !== NETWORK_CONFIG.chainId) {
        throw new Error(`Anvil is on wrong network. Expected ${NETWORK_CONFIG.chainId}, got ${network.chainId}`);
      }
      
      const accounts = await prov.listAccounts();
      if (accounts.length === 0) {
        throw new Error('No accounts found in Anvil');
      }

      const sig = prov.getSigner(accounts[0]);
      const acc = accounts[0];

      setProvider(prov);
      setSigner(sig);
      setAccount(acc);
      console.log('Web3Context: Connected to Anvil with account:', acc);
    } catch (err: any) {
      console.error('Error connecting to Anvil:', err);
      setError(err.message || 'Failed to connect to Anvil. Make sure Anvil is running.');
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

