'use client';

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { createFlow, calculateFlowRate } from '@/lib/superfluid';
import { CONTRACT_ADDRESSES, NETWORK_CONFIG, DEFAULT_FLOW_RATE } from '@/config/web3';
import { useRouter } from 'next/navigation';

export default function CreateStream() {
  const router = useRouter();
  const [receiver, setReceiver] = useState('');
  const [flowRate, setFlowRate] = useState(DEFAULT_FLOW_RATE.EUR_PER_MONTH.toString());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [account, setAccount] = useState<string | null>(null);
  const [provider, setProvider] = useState<ethers.providers.Provider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);

  useEffect(() => {
    initializeProvider();
  }, []);

  const initializeProvider = async () => {
    try {
      let prov: ethers.providers.Provider;
      let sig: ethers.Signer | null = null;
      let acc: string | null = null;

      if (typeof window.ethereum !== 'undefined') {
        prov = new ethers.providers.Web3Provider(window.ethereum);
        const accounts = await (prov as ethers.providers.Web3Provider).send('eth_requestAccounts', []);
        if (accounts.length > 0) {
          sig = prov.getSigner();
          acc = accounts[0];
        }
      } else {
        prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
        const accounts = await prov.listAccounts();
        if (accounts.length > 0) {
          sig = prov.getSigner(accounts[0]);
          acc = accounts[0];
        }
      }

      setProvider(prov);
      setSigner(sig);
      setAccount(acc);
    } catch (err: any) {
      console.error('Error initializing provider:', err);
      setError(err.message || 'Failed to initialize provider');
    }
  };

  const validateAddress = (address: string): boolean => {
    try {
      return ethers.utils.isAddress(address);
    } catch {
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    // Validaciones
    if (!receiver || !validateAddress(receiver)) {
      setError('Por favor ingresa una dirección de Ethereum válida');
      return;
    }

    if (!flowRate || parseFloat(flowRate) <= 0) {
      setError('El flow rate debe ser mayor a 0');
      return;
    }

    if (!signer) {
      setError('Por favor conecta tu wallet');
      return;
    }

    if (!CONTRACT_ADDRESSES.EURx) {
      setError('EURx no está configurado. Por favor crea el Super Token EURx primero.');
      return;
    }

    try {
      setLoading(true);

      // Calcular flow rate en wei/segundo
      const flowRateWei = calculateFlowRate(parseFloat(flowRate));

      // Crear el stream
      const tx = await createFlow(signer, receiver, flowRateWei);
      
      console.log('Transaction hash:', tx.hash);
      
      // Esperar confirmación
      await tx.wait();
      
      setSuccess(true);
      
      // Redirigir a la página de streaming después de 2 segundos
      setTimeout(() => {
        router.push('/streaming');
      }, 2000);
    } catch (err: any) {
      console.error('Error creating stream:', err);
      
      // Mensajes de error más descriptivos
      if (err.message?.includes('user rejected')) {
        setError('Transacción rechazada por el usuario');
      } else if (err.message?.includes('insufficient')) {
        setError('Balance insuficiente de EURx para crear el stream');
      } else if (err.message?.includes('already exists')) {
        setError('Ya existe un stream activo para esta dirección');
      } else {
        setError(err.message || 'Error al crear el stream. Verifica que tengas suficiente balance de EURx.');
      }
    } finally {
      setLoading(false);
    }
  };

  const calculateMonthlyCost = (rate: string): string => {
    const rateNum = parseFloat(rate);
    if (isNaN(rateNum) || rateNum <= 0) return '0';
    return rateNum.toFixed(2);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-800">Crear Stream</h1>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Receiver Address */}
          <div>
            <label htmlFor="receiver" className="block text-sm font-medium text-gray-700 mb-2">
              Dirección del Receptor
            </label>
            <input
              type="text"
              id="receiver"
              value={receiver}
              onChange={(e) => setReceiver(e.target.value)}
              placeholder="0x..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
            <p className="mt-1 text-sm text-gray-500">
              Dirección de Ethereum que recibirá el stream
            </p>
          </div>

          {/* Flow Rate */}
          <div>
            <label htmlFor="flowRate" className="block text-sm font-medium text-gray-700 mb-2">
              Flow Rate (EUR/mes)
            </label>
            <input
              type="number"
              id="flowRate"
              value={flowRate}
              onChange={(e) => setFlowRate(e.target.value)}
              min="0.01"
              step="0.01"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
            <p className="mt-1 text-sm text-gray-500">
              Cantidad de EURx que se enviarán por mes (por defecto: {DEFAULT_FLOW_RATE.EUR_PER_MONTH} EUR/mes)
            </p>
          </div>

          {/* Cost Estimation */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-medium text-blue-800 mb-2">Estimación de Costo</h3>
            <div className="space-y-1">
              <p className="text-sm text-blue-700">
                <span className="font-medium">Costo mensual:</span> {calculateMonthlyCost(flowRate)} EURx
              </p>
              <p className="text-sm text-blue-700">
                <span className="font-medium">Costo por segundo:</span> {(parseFloat(flowRate) / (30 * 24 * 60 * 60)).toFixed(10)} EURx
              </p>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-green-800 font-medium">¡Stream creado exitosamente!</p>
              <p className="text-green-700 text-sm mt-1">Redirigiendo a la página de streams...</p>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex items-center space-x-4">
            <button
              type="submit"
              disabled={loading || !signer || !CONTRACT_ADDRESSES.EURx}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {loading ? 'Creando Stream...' : 'Crear Stream'}
            </button>
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Cancelar
            </button>
          </div>

          {/* Info */}
          {!CONTRACT_ADDRESSES.EURx && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800 text-sm">
                <strong>Nota:</strong> Necesitas crear el Super Token EURx primero. 
                Ve a la página <a href="/create-eurx" className="underline">Create EURx</a> para crearlo.
              </p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

