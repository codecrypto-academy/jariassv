'use client';

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { NETWORK_CONFIG, SUPERFLUID_ADDRESSES } from '@/config/web3';
import { useWeb3 } from '@/contexts/Web3Context';

export default function ForkWarning() {
  const { provider } = useWeb3();
  const [showWarning, setShowWarning] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkFork = async () => {
      if (!provider) {
        setIsChecking(false);
        return;
      }

      try {
        const code = await provider.getCode(SUPERFLUID_ADDRESSES.resolver);
        const forkActive = code !== '0x' && code !== '0x0';
        setShowWarning(!forkActive);
      } catch (error) {
        console.error('Error checking fork:', error);
        setShowWarning(true);
      } finally {
        setIsChecking(false);
      }
    };

    checkFork();
    // Verificar cada 10 segundos
    const interval = setInterval(checkFork, 10000);
    return () => clearInterval(interval);
  }, [provider]);

  if (isChecking || !showWarning) {
    return null;
  }

  return (
    <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4">
      <div className="flex items-start">
        <div className="flex-shrink-0">
          <svg
            className="h-5 w-5 text-yellow-400"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
        </div>
        <div className="ml-3 flex-1">
          <h3 className="text-sm font-medium text-yellow-800">
            Fork de mainnet no está activo
          </h3>
          <div className="mt-2 text-sm text-yellow-700">
            <p>
              Para usar las funcionalidades de Superfluid, necesitas que Anvil esté corriendo con fork de mainnet.
            </p>
            <div className="mt-2">
              <p className="font-medium">Solución:</p>
              <ol className="list-decimal list-inside mt-1 space-y-1">
                <li>Ejecuta: <code className="bg-yellow-100 px-1 rounded">./scripts/deploy.sh</code></li>
                <li>Configura el fork cuando te lo solicite</li>
                <li>O manualmente: <code className="bg-yellow-100 px-1 rounded">export ANVIL_FORK_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"</code></li>
              </ol>
            </div>
          </div>
        </div>
        <div className="ml-auto pl-3">
          <button
            onClick={() => setShowWarning(false)}
            className="text-yellow-400 hover:text-yellow-600"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

