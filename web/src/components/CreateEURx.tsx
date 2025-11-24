'use client';

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { Framework } from '@superfluid-finance/sdk-core';
import { CONTRACT_ADDRESSES, SUPERFLUID_ADDRESSES, NETWORK_CONFIG } from '@/config/web3';
import { useWeb3 } from '@/contexts/Web3Context';

export default function CreateEURx() {
  const { provider, signer, account, isConnected } = useWeb3();
  const [loading, setLoading] = useState(false);
  const [eurxAddress, setEurxAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    // Verificar si EURx ya existe
    if (CONTRACT_ADDRESSES.EURx) {
      setEurxAddress(CONTRACT_ADDRESSES.EURx);
    }
  }, []);

  const createEURx = async () => {
    console.log('createEURx called');
    
    try {
      setLoading(true);
      setError(null);
      setStatus('Inicializando...');

      if (!CONTRACT_ADDRESSES.EUR) {
        throw new Error('EUR contract address not configured. Please deploy the EUR contract first.');
      }

      console.log('EUR address:', CONTRACT_ADDRESSES.EUR);

      // Usar el provider y signer del contexto Web3 si están disponibles
      let prov: ethers.providers.Provider;
      let sig: ethers.Signer;

      if (provider && signer) {
        console.log('Using Web3 context provider and signer');
        prov = provider;
        sig = signer;
      } else if (typeof window.ethereum !== 'undefined') {
        console.log('Using window.ethereum');
        prov = new ethers.providers.Web3Provider(window.ethereum);
        sig = prov.getSigner();
      } else {
        console.log('Using local RPC provider');
        prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
        const accounts = await prov.listAccounts();
        if (accounts.length === 0) {
          throw new Error('No accounts available. Make sure Anvil is running.');
        }
        sig = prov.getSigner(accounts[0]);
      }

      const signerAddress = await sig.getAddress();
      console.log('Using signer address:', signerAddress);

      setStatus('Creando Framework de Superfluid...');
      console.log('Creating Superfluid Framework...');
      console.log('Chain ID:', NETWORK_CONFIG.chainId);
      console.log('Resolver:', SUPERFLUID_ADDRESSES.resolver);

      // Crear instancia del Framework de Superfluid
      const sf = await Framework.create({
        chainId: NETWORK_CONFIG.chainId,
        provider: prov,
        resolverAddress: SUPERFLUID_ADDRESSES.resolver,
        protocolReleaseVersion: 'v1',
      });

      console.log('Framework created successfully');

      setStatus('Obteniendo SuperTokenFactory...');
      // Obtener el SuperTokenFactory
      const factory = await sf.contracts.getSuperTokenFactory();
      console.log('Factory address:', factory.address);

      setStatus('Creando Super Token EURx...');
      console.log('Creating EURx with params:', {
        underlyingToken: CONTRACT_ADDRESSES.EUR,
        name: 'Super Euro',
        symbol: 'EURx',
        upgradability: 1,
      });

      // Crear el Super Token EURx
      const createTx = await factory.createERC20Wrapper({
        underlyingToken: CONTRACT_ADDRESSES.EUR,
        name: 'Super Euro',
        symbol: 'EURx',
        upgradability: 1, // Semi-upgradable
      });

      console.log('Transaction sent, hash:', createTx.hash);
      setStatus(`Transacción enviada: ${createTx.hash}. Esperando confirmación...`);

      const receipt = await createTx.wait();
      console.log('Transaction receipt:', receipt);

      setStatus('Buscando dirección del EURx creado...');

      // Buscar el evento SuperTokenCreated para obtener la dirección
      let newEurxAddress: string | null = null;

      // Intentar obtener del evento
      if (receipt.events) {
        for (const event of receipt.events) {
          console.log('Event:', event.event, event.eventSignature);
          if (event.event === 'SuperTokenCreated' || 
              event.eventSignature?.includes('SuperTokenCreated')) {
            console.log('Found SuperTokenCreated event:', event.args);
            if (event.args && event.args.length > 0) {
              newEurxAddress = event.args[0] || event.args.superToken;
              break;
            }
          }
        }
      }

      // Si no encontramos el evento, intentar obtenerlo del SDK
      if (!newEurxAddress) {
        console.log('Event not found, trying to get from SDK...');
        try {
          const superTokenAddress = await factory.getSuperTokenByUnderlyingToken(CONTRACT_ADDRESSES.EUR);
          console.log('SuperToken address from factory:', superTokenAddress);
          if (superTokenAddress && superTokenAddress !== ethers.constants.AddressZero) {
            newEurxAddress = superTokenAddress;
          }
        } catch (err) {
          console.warn('Could not get superToken from factory:', err);
        }
      }

      if (newEurxAddress && newEurxAddress !== ethers.constants.AddressZero) {
        setEurxAddress(newEurxAddress);
        setStatus('¡EURx creado exitosamente!');
        console.log('EURx created at:', newEurxAddress);
      } else {
        throw new Error('No se pudo obtener la dirección del EURx creado. Revisa la consola para más detalles.');
      }
    } catch (err: any) {
      console.error('Error creating EURx:', err);
      console.error('Error details:', {
        message: err.message,
        code: err.code,
        data: err.data,
        stack: err.stack,
      });
      
      let errorMessage = 'Error al crear EURx';
      if (err.message) {
        errorMessage = err.message;
      } else if (err.reason) {
        errorMessage = err.reason;
      }
      
      setError(errorMessage);
      setStatus('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Crear Super Token EURx</h2>
      
      {/* Información de conexión */}
      <div className="mb-4 p-3 bg-gray-50 rounded-lg">
        <p className="text-sm text-gray-600">
          <strong>Estado:</strong> {isConnected ? '✅ Conectado' : '❌ No conectado'}
        </p>
        {account && (
          <p className="text-sm text-gray-600 mt-1">
            <strong>Cuenta:</strong> {account.slice(0, 6)}...{account.slice(-4)}
          </p>
        )}
        {CONTRACT_ADDRESSES.EUR ? (
          <p className="text-sm text-gray-600 mt-1">
            <strong>EUR:</strong> {CONTRACT_ADDRESSES.EUR.slice(0, 6)}...{CONTRACT_ADDRESSES.EUR.slice(-4)}
          </p>
        ) : (
          <p className="text-sm text-red-600 mt-1">
            <strong>EUR:</strong> No configurado
          </p>
        )}
      </div>

      {/* Status message */}
      {status && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
          <p className="text-blue-800 text-sm">{status}</p>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <p className="text-red-800 font-medium mb-2">Error:</p>
          <p className="text-red-700 text-sm">{error}</p>
          <p className="text-red-600 text-xs mt-2">
            Revisa la consola del navegador (F12) para más detalles.
          </p>
        </div>
      )}

      {eurxAddress ? (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-green-800 font-medium mb-2">✅ EURx creado exitosamente:</p>
          <p className="text-sm font-mono text-green-700 break-all mb-2">{eurxAddress}</p>
          <p className="text-sm text-green-600 mb-2">
            Copia esta dirección a tu archivo <code className="bg-green-100 px-1 rounded">web/.env.local</code>:
          </p>
          <div className="bg-green-100 p-3 rounded mt-2">
            <code className="text-sm break-all">
              NEXT_PUBLIC_EURX_ADDRESS={eurxAddress}
            </code>
            <button
              onClick={() => {
                navigator.clipboard.writeText(`NEXT_PUBLIC_EURX_ADDRESS=${eurxAddress}`);
                alert('Copiado al portapapeles');
              }}
              className="ml-2 px-2 py-1 bg-green-200 text-green-800 rounded text-xs hover:bg-green-300"
            >
              Copiar
            </button>
          </div>
          <p className="text-xs text-green-600 mt-2">
            Después de actualizar .env.local, recarga la página para que los cambios surtan efecto.
          </p>
        </div>
      ) : (
        <div>
          <p className="text-gray-600 mb-4">
            El Super Token EURx no se ha creado aún. Haz clic en el botón para crearlo usando el SuperTokenFactory de Superfluid.
          </p>
          
          {!CONTRACT_ADDRESSES.EUR && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
              <p className="text-yellow-800 text-sm">
                <strong>⚠️ Advertencia:</strong> El contrato EUR no está configurado. 
                Ejecuta primero el script de deployment: <code className="bg-yellow-100 px-1 rounded">./scripts/deploy.sh</code>
              </p>
            </div>
          )}

          <button
            onClick={(e) => {
              e.preventDefault();
              console.log('Button clicked, calling createEURx');
              createEURx();
            }}
            disabled={loading || !CONTRACT_ADDRESSES.EUR}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {loading ? (
              <span className="flex items-center">
                <span className="animate-spin mr-2">⏳</span>
                Creando EURx...
              </span>
            ) : (
              'Crear EURx Super Token'
            )}
          </button>

          {loading && (
            <p className="text-sm text-gray-500 mt-2">
              Esto puede tomar unos momentos. Por favor, no cierres esta página.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

