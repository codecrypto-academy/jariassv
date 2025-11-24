'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ethers } from 'ethers';
import { getFlow, getRealtimeBalance } from '@/lib/superfluid';
import { getAllFlowsFromEvents } from '@/lib/streams';
import { CONTRACT_ADDRESSES, NETWORK_CONFIG } from '@/config/web3';
import type { StreamData } from '@/types/contracts';
import { useWeb3 } from './Web3Context';

interface StreamsContextType {
  streams: StreamData[];
  loading: boolean;
  error: string | null;
  refreshStreams: () => Promise<void>;
  getStreamInfo: (receiver: string) => Promise<StreamData | null>;
}

const StreamsContext = createContext<StreamsContextType | undefined>(undefined);

export function StreamsProvider({ children }: { children: ReactNode }) {
  const { provider, account } = useWeb3();
  const [streams, setStreams] = useState<StreamData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshStreams = async () => {
    if (!provider || !account) {
      setStreams([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Obtener streams reales desde eventos del contrato CFA
      const activeStreams = await getAllFlowsFromEvents(provider, account);
      setStreams(activeStreams);
    } catch (err: any) {
      console.error('Error loading streams:', err);
      setError(err.message || 'Failed to load streams');
      // En caso de error, retornar array vacío en lugar de fallar completamente
      setStreams([]);
    } finally {
      setLoading(false);
    }
  };

  const getStreamInfo = async (receiver: string): Promise<StreamData | null> => {
    if (!provider || !account) return null;

    try {
      const flow = await getFlow(provider, account, receiver);
      if (!flow || flow.flowRate === '0') {
        return null;
      }

      const balance = await getRealtimeBalance(provider, receiver);
      return {
        receiver,
        flowRate: flow.flowRate,
        balance: balance.availableBalance,
        startTime: Date.now(),
        status: 'active',
      };
    } catch (err) {
      console.error('Error getting stream info:', err);
      return null;
    }
  };

  useEffect(() => {
    if (provider && account) {
      refreshStreams();
      // Actualizar cada 5 segundos
      const interval = setInterval(refreshStreams, 5000);
      return () => clearInterval(interval);
    }
  }, [provider, account]);

  return (
    <StreamsContext.Provider
      value={{
        streams,
        loading,
        error,
        refreshStreams,
        getStreamInfo,
      }}
    >
      {children}
    </StreamsContext.Provider>
  );
}

export function useStreams() {
  const context = useContext(StreamsContext);
  if (context === undefined) {
    throw new Error('useStreams must be used within a StreamsProvider');
  }
  return context;
}

