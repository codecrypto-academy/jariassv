import { useState, useEffect } from 'react';
import { getRealtimeBalance } from '@/lib/superfluid';
import { useWeb3 } from '@/contexts/Web3Context';
import type { RealtimeBalance } from '@/types/contracts';

export function useRealtimeBalance(account?: string) {
  const { provider, account: connectedAccount } = useWeb3();
  const [balance, setBalance] = useState<RealtimeBalance | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targetAccount = account || connectedAccount;

  useEffect(() => {
    if (!provider || !targetAccount) {
      setBalance(null);
      return;
    }

    const loadBalance = async () => {
      try {
        setLoading(true);
        setError(null);
        const realtimeBalance = await getRealtimeBalance(provider, targetAccount);
        setBalance(realtimeBalance);
      } catch (err: any) {
        console.error('Error loading realtime balance:', err);
        setError(err.message || 'Failed to load balance');
      } finally {
        setLoading(false);
      }
    };

    loadBalance();
    // Actualizar cada 5 segundos
    const interval = setInterval(loadBalance, 5000);
    return () => clearInterval(interval);
  }, [provider, targetAccount]);

  return { balance, loading, error };
}

