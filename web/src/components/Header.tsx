'use client';

import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '@/contexts/Web3Context';

export default function Header() {
  const { provider, account, isConnected, connect, loading } = useWeb3();
  const [balance, setBalance] = useState<string>('0');

  useEffect(() => {
    if (provider && account) {
      updateBalance();
    }
  }, [provider, account]);

  const updateBalance = async () => {
    if (!provider || !account) return;
    
    try {
      const balance = await provider.getBalance(account);
      setBalance(ethers.utils.formatEther(balance));
    } catch (error) {
      console.error('Error getting balance:', error);
    }
  };

  const handleConnect = async () => {
    try {
      await connect();
      // El balance se actualizará automáticamente cuando account cambie
    } catch (error) {
      console.error('Error connecting:', error);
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
