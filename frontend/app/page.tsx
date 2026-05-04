'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import dynamic from 'next/dynamic';
import SwapInterface from '@/components/SwapInterface';
import AdminPanel from '@/components/AdminPanel';
import MarketStats from '@/components/MarketStats';
import { useState } from 'react';

const WalletMultiButton = dynamic(
  () => import('@solana/wallet-adapter-react-ui').then((mod) => mod.WalletMultiButton),
  { ssr: false }
);

export default function Home() {
  const { connected, publicKey } = useWallet();
  const [activeTab, setActiveTab] = useState<'swap' | 'admin' | 'stats'>('swap');

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <header className="mb-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2">
                Solana Token Swap
              </h1>
              <p className="text-gray-300">
                Intercambio de tokens seguro y descentralizado
              </p>
            </div>
            <WalletMultiButton className="!bg-primary-600 hover:!bg-primary-700" />
          </div>

          {/* Navigation Tabs */}
          <div className="flex gap-4 border-b border-gray-700">
            <button
              onClick={() => setActiveTab('swap')}
              className={`px-6 py-3 font-semibold transition-colors ${
                activeTab === 'swap'
                  ? 'text-primary-400 border-b-2 border-primary-400'
                  : 'text-gray-400 hover:text-gray-300'
              }`}
            >
              Intercambiar
            </button>
            <button
              onClick={() => setActiveTab('stats')}
              className={`px-6 py-3 font-semibold transition-colors ${
                activeTab === 'stats'
                  ? 'text-primary-400 border-b-2 border-primary-400'
                  : 'text-gray-400 hover:text-gray-300'
              }`}
            >
              Estadísticas
            </button>
            {connected && (
              <button
                onClick={() => setActiveTab('admin')}
                className={`px-6 py-3 font-semibold transition-colors ${
                  activeTab === 'admin'
                    ? 'text-primary-400 border-b-2 border-primary-400'
                    : 'text-gray-400 hover:text-gray-300'
                }`}
              >
                Administración
              </button>
            )}
          </div>
        </header>

        {/* Content */}
        {!connected ? (
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 text-center">
            <p className="text-xl text-gray-300 mb-4">
              Conecta tu wallet para comenzar
            </p>
            <p className="text-gray-400">
              Necesitas conectar una wallet de Solana para realizar intercambios
            </p>
          </div>
        ) : (
          <div className="mt-8">
            {activeTab === 'swap' && <SwapInterface />}
            {activeTab === 'stats' && <MarketStats />}
            {activeTab === 'admin' && <AdminPanel />}
          </div>
        )}
      </div>
    </main>
  );
}

