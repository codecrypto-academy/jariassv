'use client';

import { useEffect, useState } from 'react';
import { ethers } from 'ethers';

export default function Header() {
  const [account, setAccount] = useState<string | null>(null);
  const [balance, setBalance] = useState<string>('0');
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    connectWallet();
  }, []);

  const connectWallet = async () => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const accounts = await provider.send('eth_requestAccounts', []);
        
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          setIsConnected(true);
          
          // Obtener balance
          const balance = await provider.getBalance(accounts[0]);
          setBalance(ethers.utils.formatEther(balance));
        }
      } catch (error) {
        console.error('Error connecting wallet:', error);
      }
    } else {
      // Para desarrollo local con Anvil, usar provider directo
      try {
        const provider = new ethers.providers.JsonRpcProvider('http://127.0.0.1:8545');
        const accounts = await provider.listAccounts();
        
        if (accounts.length > 0) {
          const defaultAccount = accounts[0];
          setAccount(defaultAccount);
          setIsConnected(true);
          
          const balance = await provider.getBalance(defaultAccount);
          setBalance(ethers.utils.formatEther(balance));
        }
      } catch (error) {
        console.error('Error connecting to local node:', error);
      }
    }
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      <div className="flex items-center space-x-4">
        <h2 className="text-lg font-semibold text-gray-800">EUR Streaming Dashboard</h2>
      </div>

      <div className="flex items-center space-x-4">
        {loading ? (
          <div className="px-4 py-2 text-gray-600">Connecting...</div>
        ) : isConnected && account ? (
          <>
            <div className="flex items-center space-x-2 px-4 py-2 bg-gray-100 rounded-lg">
              <span className="text-sm text-gray-600">Balance:</span>
              <span className="text-sm font-medium text-gray-800">
                {parseFloat(balance).toFixed(4)} ETH
              </span>
            </div>
            <div className="flex items-center space-x-2 px-4 py-2 bg-blue-50 rounded-lg">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span className="text-sm font-medium text-gray-800">
                {formatAddress(account)}
              </span>
            </div>
          </>
        ) : (
          <button
            onClick={handleConnect}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={loading}
          >
            {loading ? 'Connecting...' : 'Connect Wallet'}
          </button>
        )}
      </div>
    </header>
  );
}

