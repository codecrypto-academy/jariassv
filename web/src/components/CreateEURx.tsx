'use client';

import { useState } from 'react';
import { ethers } from 'ethers';
import { Framework } from '@superfluid-finance/sdk-core';
import { CONTRACT_ADDRESSES, SUPERFLUID_ADDRESSES, NETWORK_CONFIG } from '@/config/web3';

export default function CreateEURx() {
  const [loading, setLoading] = useState(false);
  const [eurxAddress, setEurxAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const createEURx = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!CONTRACT_ADDRESSES.EUR) {
        throw new Error('EUR contract address not configured');
      }

      // Conectar al provider
      let provider: ethers.providers.Provider;
      let signer: ethers.Signer;

      if (typeof window.ethereum !== 'undefined') {
        provider = new ethers.providers.Web3Provider(window.ethereum);
        signer = provider.getSigner();
      } else {
        provider = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
        // Para desarrollo local, usar la primera cuenta
        const accounts = await provider.listAccounts();
        if (accounts.length === 0) {
          throw new Error('No accounts available');
        }
        signer = provider.getSigner(accounts[0]);
      }

      // Crear instancia del Framework de Superfluid
      const sf = await Framework.create({
        chainId: NETWORK_CONFIG.chainId,
        provider,
        resolverAddress: SUPERFLUID_ADDRESSES.resolver,
        protocolReleaseVersion: 'v1',
      });

      // Obtener el SuperTokenFactory
      const factory = await sf.contracts.getSuperTokenFactory();

      // Crear el Super Token EURx
      console.log('Creating EURx Super Token...');
      const createTx = await factory.createERC20Wrapper({
        underlyingToken: CONTRACT_ADDRESSES.EUR,
        name: 'Super Euro',
        symbol: 'EURx',
        upgradability: 1, // Semi-upgradable
      });

      console.log('Transaction hash:', createTx.hash);
      const receipt = await createTx.wait();
      console.log('Transaction receipt:', receipt);

      // Buscar el evento SuperTokenCreated para obtener la dirección
      const event = receipt.events?.find(
        (e: any) => e.event === 'SuperTokenCreated' || e.eventSignature === 'SuperTokenCreated(address,address)'
      );

      let newEurxAddress: string | null = null;

      if (event && event.args) {
        newEurxAddress = event.args[0] || event.args.superToken;
      } else {
        // Si no encontramos el evento, intentar obtenerlo del SDK
        const superToken = await sf.loadSuperToken(
          await factory.getSuperTokenByUnderlyingToken(CONTRACT_ADDRESSES.EUR)
        );
        newEurxAddress = superToken.address;
      }

      if (newEurxAddress) {
        setEurxAddress(newEurxAddress);
        console.log('EURx created at:', newEurxAddress);
        
        // Actualizar el archivo .env.local (esto requeriría una API route)
        // Por ahora, solo mostramos la dirección
        alert(`EURx creado exitosamente en: ${newEurxAddress}\n\nCopia esta dirección a tu archivo .env.local como:\nNEXT_PUBLIC_EURX_ADDRESS=${newEurxAddress}`);
      } else {
        throw new Error('No se pudo obtener la dirección del EURx creado');
      }
    } catch (err: any) {
      console.error('Error creating EURx:', err);
      setError(err.message || 'Error al crear EURx');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Crear Super Token EURx</h2>
      
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {eurxAddress ? (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-green-800 font-medium mb-2">EURx creado exitosamente:</p>
          <p className="text-sm font-mono text-green-700 break-all">{eurxAddress}</p>
          <p className="text-sm text-green-600 mt-2">
            Copia esta dirección a tu archivo <code className="bg-green-100 px-1 rounded">.env.local</code>:
          </p>
          <code className="block bg-green-100 p-2 rounded mt-2 text-sm">
            NEXT_PUBLIC_EURX_ADDRESS={eurxAddress}
          </code>
        </div>
      ) : (
        <div>
          <p className="text-gray-600 mb-4">
            El Super Token EURx no se ha creado aún. Haz clic en el botón para crearlo usando el SuperTokenFactory de Superfluid.
          </p>
          <button
            onClick={createEURx}
            disabled={loading || !CONTRACT_ADDRESSES.EUR}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Creando EURx...' : 'Crear EURx Super Token'}
          </button>
        </div>
      )}
    </div>
  );
}

