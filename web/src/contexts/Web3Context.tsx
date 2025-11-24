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

      // Para desarrollo local, usar Anvil con Wallet (firmante) de la clave privada
      // Esto evita problemas con MetaMask y permite firmar transacciones directamente
      console.log('Web3Context: Initializing provider for Anvil with Wallet signer...');
      
      // Obtener la clave privada de Anvil desde variables de entorno
      // Por defecto, usar la clave privada de la cuenta 0 de Anvil
      const anvilPrivateKey = process.env.NEXT_PUBLIC_ANVIL_PRIVATE_KEY || 
        '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
      
      // Crear provider de Anvil
      const prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
      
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
      
      // Crear Wallet (firmante) con la clave privada de Anvil
      const wallet = new ethers.Wallet(anvilPrivateKey, prov);
      const acc = wallet.address;
      
      console.log('Web3Context: Using Wallet signer with account:', acc);
      console.log('Web3Context: Wallet can sign transactions without MetaMask');

      setProvider(prov);
      setSigner(wallet);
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

      // Para desarrollo local, usar Anvil con Wallet (firmante)
      // No necesitamos MetaMask, usamos la clave privada directamente
      console.log('Web3Context: connect() called - using Anvil with Wallet signer');
      
      // Obtener la clave privada de Anvil desde variables de entorno
      const anvilPrivateKey = process.env.NEXT_PUBLIC_ANVIL_PRIVATE_KEY || 
        '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
      
      const prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
      
      // Verificar que Anvil está respondiendo
      const network = await prov.getNetwork();
      if (network.chainId !== NETWORK_CONFIG.chainId) {
        throw new Error(`Anvil is on wrong network. Expected ${NETWORK_CONFIG.chainId}, got ${network.chainId}`);
      }
      
      // Crear Wallet (firmante) con la clave privada
      const wallet = new ethers.Wallet(anvilPrivateKey, prov);
      const acc = wallet.address;

      setProvider(prov);
      setSigner(wallet);
      setAccount(acc);
      console.log('Web3Context: Connected to Anvil with Wallet signer, account:', acc);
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

