'use client';

import { useState } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useProgram } from '@/lib/anchor';
import { getMarketAddress } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function MarketStats() {
  const program = useProgram();
  const [tokenMintA, setTokenMintA] = useState('');
  const [tokenMintB, setTokenMintB] = useState('');
  const [marketInfo, setMarketInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadStats = async () => {
    if (!program || !tokenMintA || !tokenMintB) {
      toast.error('Ingresa ambos tokens');
      return;
    }

    setLoading(true);
    try {
      const [market] = getMarketAddress(
        new PublicKey(tokenMintA),
        new PublicKey(tokenMintB)
      );
      const marketAccount = await program.account.marketAccount.fetch(market);
      setMarketInfo(marketAccount);
    } catch (error) {
      console.error('Error loading stats:', error);
      toast.error('Mercado no encontrado');
      setMarketInfo(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 shadow-2xl">
        <h2 className="text-2xl font-bold text-white mb-6">Estadísticas del Mercado</h2>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-gray-300 mb-2">Token Mint A</label>
            <input
              type="text"
              value={tokenMintA}
              onChange={(e) => setTokenMintA(e.target.value)}
              placeholder="Dirección del token A"
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-500"
            />
          </div>
          <div>
            <label className="block text-gray-300 mb-2">Token Mint B</label>
            <input
              type="text"
              value={tokenMintB}
              onChange={(e) => setTokenMintB(e.target.value)}
              placeholder="Dirección del token B"
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-500"
            />
          </div>
          <button
            onClick={loadStats}
            disabled={loading}
            className="w-full py-3 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-600 text-white font-bold rounded-lg"
          >
            {loading ? 'Cargando...' : 'Cargar Estadísticas'}
          </button>
        </div>

        {marketInfo && (
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-white/5 rounded-lg">
              <div className="text-gray-400 text-sm mb-1">Precio</div>
              <div className="text-2xl font-bold text-white">
                {(Number(marketInfo.price) / 1_000_000).toFixed(6)}
              </div>
            </div>
            <div className="p-4 bg-white/5 rounded-lg">
              <div className="text-gray-400 text-sm mb-1">Fee Rate</div>
              <div className="text-2xl font-bold text-white">
                {(marketInfo.feeRate / 100).toFixed(2)}%
              </div>
            </div>
            <div className="p-4 bg-white/5 rounded-lg">
              <div className="text-gray-400 text-sm mb-1">Total Swaps</div>
              <div className="text-2xl font-bold text-white">
                {marketInfo.totalSwaps.toString()}
              </div>
            </div>
            <div className="p-4 bg-white/5 rounded-lg">
              <div className="text-gray-400 text-sm mb-1">Estado</div>
              <div className={`text-2xl font-bold ${marketInfo.isPaused ? 'text-red-400' : 'text-green-400'}`}>
                {marketInfo.isPaused ? 'Pausado' : 'Activo'}
              </div>
            </div>
            <div className="p-4 bg-white/5 rounded-lg col-span-2">
              <div className="text-gray-400 text-sm mb-1">Volumen Total A</div>
              <div className="text-xl font-bold text-white">
                {(Number(marketInfo.totalVolumeA) / Math.pow(10, marketInfo.decimalsA)).toLocaleString()}
              </div>
            </div>
            <div className="p-4 bg-white/5 rounded-lg col-span-2">
              <div className="text-gray-400 text-sm mb-1">Volumen Total B</div>
              <div className="text-xl font-bold text-white">
                {(Number(marketInfo.totalVolumeB) / Math.pow(10, marketInfo.decimalsB)).toLocaleString()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

