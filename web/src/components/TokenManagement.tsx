'use client';

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { upgradeToEuroX, downgradeFromEuroX, getEURContract, getEURxSuperToken } from '@/lib/superfluid';
import { CONTRACT_ADDRESSES } from '@/config/web3';
import { useWeb3 } from '@/contexts/Web3Context';
import { useTransaction } from '@/contexts/TransactionContext';

interface TokenBalance {
  EUR: string;
  EURx: string;
}

export default function TokenManagement() {
  const { provider, signer, account } = useWeb3();
  const { requestConfirmation } = useTransaction();
  const [balances, setBalances] = useState<TokenBalance>({ EUR: '0', EURx: '0' });
  const [upgradeAmount, setUpgradeAmount] = useState('');
  const [downgradeAmount, setDowngradeAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [downgradeLoading, setDowngradeLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (provider && account) {
      loadBalances();
      // Actualizar balances cada 5 segundos
      const interval = setInterval(loadBalances, 5000);
      return () => clearInterval(interval);
    }
  }, [provider, account]);

  const loadBalances = async () => {
    if (!provider || !account) return;

    try {
      setLoading(true);

      // Obtener balance de EUR
      let eurBalance = '0';
      if (CONTRACT_ADDRESSES.EUR) {
        const EUR = getEURContract(provider);
        const balance = await EUR.balanceOf(account);
        eurBalance = ethers.utils.formatEther(balance);
      }

      // Obtener balance de EURx
      let eurxBalance = '0';
      if (CONTRACT_ADDRESSES.EURx) {
        try {
          const EURx = await getEURxSuperToken(provider);
          const balance = await EURx.balanceOf({
            account: account,
            providerOrSigner: provider,
          });
          eurxBalance = ethers.utils.formatEther(balance);
        } catch (err) {
          console.warn('EURx not available:', err);
        }
      }

      setBalances({ EUR: eurBalance, EURx: eurxBalance });
    } catch (err: any) {
      console.error('Error loading balances:', err);
      setError(err.message || 'Error al cargar balances');
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!upgradeAmount || parseFloat(upgradeAmount) <= 0) {
      setError('La cantidad debe ser mayor a 0');
      return;
    }

    if (parseFloat(upgradeAmount) > parseFloat(balances.EUR)) {
      setError('No tienes suficiente balance de EUR');
      return;
    }

    if (!signer) {
      setError('Por favor conecta tu wallet');
      return;
    }

    try {
      setUpgradeLoading(true);

      // Solicitar confirmación antes de ejecutar la transacción
      const confirmed = await requestConfirmation({
        title: 'Confirmar Upgrade: EUR → EURx',
        description: `Estás a punto de convertir ${upgradeAmount} EUR a EURx. Esta acción convertirá tus tokens EUR estándar en Super Tokens EURx que pueden usarse para streaming.`,
        details: {
          from: account || undefined,
          to: CONTRACT_ADDRESSES.EURx || undefined,
          value: `${upgradeAmount} EUR`,
        },
        onConfirm: async () => {
          const tx = await upgradeToEuroX(signer, upgradeAmount);
          console.log('Upgrade transaction hash:', tx.hash);
          await tx.wait();
          setSuccess(`Upgrade exitoso: ${upgradeAmount} EUR convertidos a EURx`);
          setUpgradeAmount('');
          await loadBalances();
        },
      });

      if (!confirmed) {
        setError('Transacción cancelada por el usuario');
      }
    } catch (err: any) {
      console.error('Error upgrading:', err);
      if (err.message?.includes('user rejected') || err.message?.includes('cancelada')) {
        setError('Transacción rechazada por el usuario');
      } else if (err.message?.includes('insufficient')) {
        setError('Balance insuficiente de EUR');
      } else {
        setError(err.message || 'Error al hacer upgrade');
      }
    } finally {
      setUpgradeLoading(false);
    }
  };

  const handleDowngrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!downgradeAmount || parseFloat(downgradeAmount) <= 0) {
      setError('La cantidad debe ser mayor a 0');
      return;
    }

    if (parseFloat(downgradeAmount) > parseFloat(balances.EURx)) {
      setError('No tienes suficiente balance de EURx');
      return;
    }

    if (!signer) {
      setError('Por favor conecta tu wallet');
      return;
    }

    try {
      setDowngradeLoading(true);

      // Solicitar confirmación antes de ejecutar la transacción
      const confirmed = await requestConfirmation({
        title: 'Confirmar Downgrade: EURx → EUR',
        description: `Estás a punto de convertir ${downgradeAmount} EURx de vuelta a EUR. Esta acción convertirá tus Super Tokens EURx en tokens EUR estándar.`,
        details: {
          from: account || undefined,
          to: CONTRACT_ADDRESSES.EUR || undefined,
          value: `${downgradeAmount} EURx`,
        },
        onConfirm: async () => {
          const tx = await downgradeFromEuroX(signer, downgradeAmount);
          console.log('Downgrade transaction hash:', tx.hash);
          await tx.wait();
          setSuccess(`Downgrade exitoso: ${downgradeAmount} EURx convertidos a EUR`);
          setDowngradeAmount('');
          await loadBalances();
        },
      });

      if (!confirmed) {
        setError('Transacción cancelada por el usuario');
      }
    } catch (err: any) {
      console.error('Error downgrading:', err);
      if (err.message?.includes('user rejected') || err.message?.includes('cancelada')) {
        setError('Transacción rechazada por el usuario');
      } else if (err.message?.includes('insufficient')) {
        setError('Balance insuficiente de EURx');
      } else {
        setError(err.message || 'Error al hacer downgrade');
      }
    } finally {
      setDowngradeLoading(false);
    }
  };

  const setMaxUpgrade = () => {
    setUpgradeAmount(balances.EUR);
  };

  const setMaxDowngrade = () => {
    setDowngradeAmount(balances.EURx);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-800">Gestión de Tokens</h1>
        <button
          onClick={loadBalances}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
        >
          {loading ? 'Actualizando...' : 'Actualizar'}
        </button>
      </div>

      {/* Balances */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Balance EUR</h2>
          <p className="text-3xl font-bold text-gray-900">
            {parseFloat(balances.EUR).toFixed(4)} EUR
          </p>
          <p className="text-sm text-gray-500 mt-2">Token ERC20 estándar</p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Balance EURx</h2>
          <p className="text-3xl font-bold text-gray-900">
            {parseFloat(balances.EURx).toFixed(4)} EURx
          </p>
          <p className="text-sm text-gray-500 mt-2">Super Token (para streaming)</p>
        </div>
      </div>

      {/* Error/Success Messages */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-green-800 font-medium">{success}</p>
        </div>
      )}

      {/* Upgrade Section */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Upgrade: EUR → EURx</h2>
        <p className="text-sm text-gray-600 mb-4">
          Convierte tus tokens EUR a EURx (Super Token) para poder crear streams
        </p>
        
        <form onSubmit={handleUpgrade} className="space-y-4">
          <div>
            <label htmlFor="upgradeAmount" className="block text-sm font-medium text-gray-700 mb-2">
              Cantidad a convertir (EUR)
            </label>
            <div className="flex space-x-2">
              <input
                type="number"
                id="upgradeAmount"
                value={upgradeAmount}
                onChange={(e) => setUpgradeAmount(e.target.value)}
                min="0"
                step="0.0001"
                max={balances.EUR}
                placeholder="0.0"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
              <button
                type="button"
                onClick={setMaxUpgrade}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Max
              </button>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              Disponible: {parseFloat(balances.EUR).toFixed(4)} EUR
            </p>
          </div>

          <button
            type="submit"
            disabled={upgradeLoading || !signer || !CONTRACT_ADDRESSES.EURx}
            className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {upgradeLoading ? 'Procesando...' : 'Upgrade a EURx'}
          </button>
        </form>
      </div>

      {/* Downgrade Section */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Downgrade: EURx → EUR</h2>
        <p className="text-sm text-gray-600 mb-4">
          Convierte tus tokens EURx de vuelta a EUR (tokens normales)
        </p>
        
        <form onSubmit={handleDowngrade} className="space-y-4">
          <div>
            <label htmlFor="downgradeAmount" className="block text-sm font-medium text-gray-700 mb-2">
              Cantidad a convertir (EURx)
            </label>
            <div className="flex space-x-2">
              <input
                type="number"
                id="downgradeAmount"
                value={downgradeAmount}
                onChange={(e) => setDowngradeAmount(e.target.value)}
                min="0"
                step="0.0001"
                max={balances.EURx}
                placeholder="0.0"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
              <button
                type="button"
                onClick={setMaxDowngrade}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Max
              </button>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              Disponible: {parseFloat(balances.EURx).toFixed(4)} EURx
            </p>
          </div>

          <button
            type="submit"
            disabled={downgradeLoading || !signer || !CONTRACT_ADDRESSES.EURx}
            className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {downgradeLoading ? 'Procesando...' : 'Downgrade a EUR'}
          </button>
        </form>
      </div>

      {/* Info */}
      {!CONTRACT_ADDRESSES.EURx && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <p className="text-yellow-800 text-sm">
            <strong>Nota:</strong> Necesitas crear el Super Token EURx primero para poder hacer upgrade/downgrade.
            Ve a la página <a href="/create-eurx" className="underline">Create EURx</a> para crearlo.
          </p>
        </div>
      )}
    </div>
  );
}

