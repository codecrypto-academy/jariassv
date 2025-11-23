'use client';

import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { getFlow, getRealtimeBalance, deleteFlow, updateFlow } from '@/lib/superfluid';
import { CONTRACT_ADDRESSES, NETWORK_CONFIG, DEFAULT_FLOW_RATE } from '@/config/web3';
import type { StreamData } from '@/types/contracts';

export default function StreamingAccounts() {
  const [streams, setStreams] = useState<StreamData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [provider, setProvider] = useState<ethers.providers.Provider | null>(null);

  useEffect(() => {
    initializeProvider();
  }, []);

  useEffect(() => {
    if (provider && account) {
      loadStreams();
      // Actualizar cada 5 segundos
      const interval = setInterval(loadStreams, 5000);
      return () => clearInterval(interval);
    }
  }, [provider, account]);

  const initializeProvider = async () => {
    try {
      let prov: ethers.providers.Provider;
      let acc: string | null = null;

      if (typeof window.ethereum !== 'undefined') {
        prov = new ethers.providers.Web3Provider(window.ethereum);
        const accounts = await (prov as ethers.providers.Web3Provider).listAccounts();
        if (accounts.length > 0) {
          acc = accounts[0];
        }
      } else {
        prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
        const accounts = await prov.listAccounts();
        if (accounts.length > 0) {
          acc = accounts[0];
        }
      }

      setProvider(prov);
      setAccount(acc);
    } catch (err: any) {
      console.error('Error initializing provider:', err);
      setError(err.message || 'Failed to initialize provider');
    }
  };

  const loadStreams = async () => {
    if (!provider || !account) return;

    try {
      setLoading(true);
      setError(null);

      // Nota: En producción, esto requeriría indexar eventos o usar un subgraph
      // Por ahora, simulamos con una lista estática o obtenemos de eventos
      // Para este ejemplo, usaremos una lista mock que se puede expandir

      // Aquí deberías obtener los streams reales desde eventos o un subgraph
      // Por ahora, mostramos un ejemplo de cómo se vería
      const mockStreams: StreamData[] = [];

      // Si tienes una lista de receivers conocidos, puedes verificar sus flows
      // const receivers = ['0x...', '0x...']; // Lista de receivers
      // for (const receiver of receivers) {
      //   const flow = await getFlow(provider, account, receiver);
      //   if (flow && flow.flowRate !== '0') {
      //     const balance = await getRealtimeBalance(provider, receiver);
      //     mockStreams.push({
      //       receiver,
      //       flowRate: flow.flowRate,
      //       balance: balance.availableBalance,
      //       startTime: Date.now(), // En producción, obtener del evento
      //       status: 'active',
      //     });
      //   }
      // }

      setStreams(mockStreams);
    } catch (err: any) {
      console.error('Error loading streams:', err);
      setError(err.message || 'Failed to load streams');
    } finally {
      setLoading(false);
    }
  };

  const handlePauseStream = async (receiver: string) => {
    if (!provider || !account) return;

    try {
      if (typeof window.ethereum !== 'undefined') {
        const signer = new ethers.providers.Web3Provider(window.ethereum).getSigner();
        const tx = await deleteFlow(signer, receiver);
        await tx.wait();
        await loadStreams();
      } else {
        // Para desarrollo local, necesitarías un signer
        alert('Please connect a wallet to pause streams');
      }
    } catch (err: any) {
      console.error('Error pausing stream:', err);
      alert(`Error: ${err.message}`);
    }
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const formatFlowRate = (flowRateWei: string) => {
    const flowRateEth = ethers.utils.formatEther(flowRateWei);
    const flowRatePerMonth = parseFloat(flowRateEth) * 30 * 24 * 60 * 60;
    return flowRatePerMonth.toFixed(2);
  };

  const formatBalance = (balanceWei: string) => {
    return parseFloat(ethers.utils.formatEther(balanceWei)).toFixed(4);
  };

  if (loading && streams.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-800">Streaming Accounts</h1>
        <button
          onClick={loadStreams}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">Error: {error}</p>
        </div>
      )}

      {streams.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-12 border border-gray-200 text-center">
          <p className="text-gray-600 text-lg mb-4">No active streams found</p>
          <p className="text-gray-500 text-sm">
            Create a new stream from the "Create Stream" page to start streaming EURx
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Receiver
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Flow Rate
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Balance
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {streams.map((stream, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <span className="text-blue-600 font-medium">
                            {stream.receiver.slice(2, 4).toUpperCase()}
                          </span>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {formatAddress(stream.receiver)}
                          </div>
                          <div className="text-sm text-gray-500 font-mono">
                            {stream.receiver}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {formatFlowRate(stream.flowRate)} EURx/month
                      </div>
                      <div className="text-sm text-gray-500">
                        {formatBalance(stream.flowRate)} EURx/sec
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {formatBalance(stream.balance)} EURx
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          stream.status === 'active'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {stream.status === 'active' ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handlePauseStream(stream.receiver)}
                        className="text-red-600 hover:text-red-900 mr-4"
                      >
                        Pause
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Info Card */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <strong>Note:</strong> Streams update automatically every 5 seconds. Balances are shown in real-time.
        </p>
      </div>
    </div>
  );
}

