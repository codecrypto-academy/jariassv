'use client';

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { Framework } from '@superfluid-finance/sdk-core';
import { CONTRACT_ADDRESSES, SUPERFLUID_ADDRESSES, NETWORK_CONFIG } from '@/config/web3';
import { useWeb3 } from '@/contexts/Web3Context';
import { useTransaction } from '@/contexts/TransactionContext';

export default function CreateEURx() {
  const { provider, signer, account, isConnected } = useWeb3();
  const { requestConfirmation } = useTransaction();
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

      // Leer la clave privada desde variable de entorno
      // Clave privada por defecto de Anvil para la cuenta 0 (solo si no está configurada)
      const ANVIL_PRIVATE_KEY = process.env.NEXT_PUBLIC_ANVIL_PRIVATE_KEY;
      
      if (!ANVIL_PRIVATE_KEY || !ANVIL_PRIVATE_KEY.startsWith('0x')) {
        throw new Error('ANVIL_PRIVATE_KEY no está configurada correctamente en .env.local');
      }
      
      console.log('Using Anvil provider with private key from environment');
      const prov = new ethers.providers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
      
      // Crear un Wallet con la clave privada de Anvil
      const wallet = new ethers.Wallet(ANVIL_PRIVATE_KEY, prov);
      const sig = wallet;
      
      const signerAddress = await sig.getAddress();
      console.log('Using Anvil account 0 address:', signerAddress);
      
      // Verificar que Anvil está corriendo
      try {
        const network = await prov.getNetwork();
        console.log('Connected to network:', network);
      } catch (err) {
        throw new Error('No se pudo conectar a Anvil. Asegúrate de que esté corriendo en ' + NETWORK_CONFIG.rpcUrl);
      }

      setStatus('Verificando fork de mainnet...');
      
      // Verificar si el resolver existe (solo existe con fork de mainnet)
      try {
        const resolverCode = await prov.getCode(SUPERFLUID_ADDRESSES.resolver);
        if (resolverCode === '0x' || resolverCode === '0x0') {
          throw new Error(
            'Fork de mainnet no está activo. El resolver de Superfluid no está disponible.\n\n' +
            'Para crear EURx necesitas:\n' +
            '1. Configurar ANVIL_FORK_URL en .env.anvil\n' +
            '2. Reiniciar Anvil con fork\n' +
            '3. O ejecutar: ./scripts/deploy.sh (configurará el fork automáticamente)'
          );
        }
      } catch (err: any) {
        if (err.message?.includes('Fork de mainnet')) {
          throw err;
        }
        console.warn('Could not verify resolver:', err);
      }

      setStatus('Creando Framework de Superfluid...');
      console.log('Creating Superfluid Framework...');
      console.log('Chain ID:', NETWORK_CONFIG.chainId);
      console.log('Resolver:', SUPERFLUID_ADDRESSES.resolver);

      // Crear instancia del Framework de Superfluid
      let sf: Framework;
      try {
        sf = await Framework.create({
          chainId: NETWORK_CONFIG.chainId,
          provider: prov,
          resolverAddress: SUPERFLUID_ADDRESSES.resolver,
          protocolReleaseVersion: 'v1',
        });
        console.log('Framework created successfully');
      } catch (frameworkError: any) {
        console.error('Framework creation error:', frameworkError);
        
        // Verificar si es un error de resolver no disponible
        if (frameworkError.message?.includes('CALL_EXCEPTION') || 
            frameworkError.code === 'CALL_EXCEPTION') {
          throw new Error(
            '❌ Fork de mainnet no está activo\n\n' +
            'El Framework de Superfluid requiere que Anvil esté corriendo con fork de mainnet.\n\n' +
            'Solución:\n' +
            '1. Detén Anvil actual (si está corriendo)\n' +
            '2. Ejecuta: ./scripts/deploy.sh\n' +
            '3. Cuando te pregunte, configura el fork con tu API key de Alchemy\n' +
            '4. O manualmente: export ANVIL_FORK_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"\n' +
            '5. Luego reinicia Anvil con fork'
          );
        }
        throw frameworkError;
      }

      setStatus('Obteniendo SuperTokenFactory desde el Host...');
      
      // Obtener el SuperTokenFactory desde el Host (forma recomendada)
      // El Host tiene un método getSuperTokenFactory() que devuelve la dirección del factory
      const HOST_ABI = [
        'function getSuperTokenFactory() external view returns (address)',
      ];
      
      const host = new ethers.Contract(
        SUPERFLUID_ADDRESSES.host,
        HOST_ABI,
        prov
      );
      
      let factoryAddress: string;
      try {
        factoryAddress = await host.getSuperTokenFactory();
        console.log('Factory address from Host:', factoryAddress);
      } catch (err) {
        console.warn('Could not get factory from Host, using configured address:', err);
        factoryAddress = SUPERFLUID_ADDRESSES.superTokenFactory;
      }
      
      // Crear instancia del contrato SuperTokenFactory
      // ABI del SuperTokenFactory - upgradability es un uint8 (0=None, 1=Semi, 2=Full)
      const SUPER_TOKEN_FACTORY_ABI = [
        'function createERC20Wrapper(address underlyingToken, uint8 underlyingDecimals, uint8 upgradability, string calldata name, string calldata symbol) external returns (address superToken)',
        'function createERC20Wrapper(address underlyingToken, uint8 underlyingDecimals, string calldata name, string calldata symbol) external returns (address superToken)',
        'event SuperTokenCreated(address indexed token, address indexed underlyingToken)',
        'function getSuperToken(address underlyingToken) external view returns (address)',
      ];
      
      const factory = new ethers.Contract(
        factoryAddress,
        SUPER_TOKEN_FACTORY_ABI,
        sig
      );
      
      console.log('Using Factory address:', factory.address);

      setStatus('Creando Super Token EURx...');
      console.log('Creating EURx with params:', {
        underlyingToken: CONTRACT_ADDRESSES.EUR,
        decimals: 18,
        name: 'Super Euro',
        symbol: 'EURx',
      });

      // Primero, aprobar tokens EUR al factory (si es necesario)
      // Nota: Esto puede no ser necesario dependiendo de la implementación
      try {
        setStatus('Aprobando tokens EUR al factory...');
        const EUR = new ethers.Contract(
          CONTRACT_ADDRESSES.EUR,
          ['function approve(address spender, uint256 amount) external returns (bool)'],
          sig
        );
        const approveTx = await EUR.approve(
          factoryAddress,
          ethers.constants.MaxUint256
        );
        await approveTx.wait();
        console.log('Tokens approved');
      } catch (approveErr) {
        console.warn('Approval may not be needed:', approveErr);
      }

      // Solicitar confirmación antes de crear el Super Token
      const confirmed = await requestConfirmation({
        title: 'Confirmar Creación de EURx Super Token',
        description: 'Estás a punto de crear el Super Token EURx a partir del token EUR. Esta operación creará un nuevo contrato Super Token que puede usarse para streaming de dinero.',
        details: {
          from: account || undefined,
          to: factoryAddress,
          value: '0 ETH (solo gas)',
        },
        onConfirm: async () => {
          // Intentar crear el Super Token
          // upgradability: 0=None, 1=Semi-upgradable, 2=Full-upgradable
          let createTx: ethers.ContractTransaction;
          let txHash: string;
          
          try {
            // Primero intentar con la firma completa (con upgradability)
            console.log('Attempting to create EURx with upgradability parameter...');
            const tx = await factory['createERC20Wrapper(address,uint8,uint8,string,string)'](
              CONTRACT_ADDRESSES.EUR,
              18, // decimals
              1,  // upgradability: 1 = Semi-upgradable
              'Super Euro', // name
              'EURx' // symbol
            );
            createTx = tx;
            txHash = tx.hash;
          } catch (err: any) {
            console.log('First attempt failed:', err.message);
            try {
              // Si falla, intentar sin el parámetro upgradability
              console.log('Attempting to create EURx without upgradability parameter...');
              const tx = await factory['createERC20Wrapper(address,uint8,string,string)'](
                CONTRACT_ADDRESSES.EUR,
                18, // decimals
                'Super Euro', // name
                'EURx' // symbol
              );
              createTx = tx;
              txHash = tx.hash;
            } catch (err2: any) {
              console.error('Both attempts failed:', err2);
              throw new Error(
                `Error al crear EURx: ${err2.message}\n\n` +
                `Verifica que:\n` +
                `1. El fork de mainnet está activo\n` +
                `2. El contrato EUR está desplegado y aprobado\n` +
                `3. Tienes suficiente ETH para gas`
              );
            }
          }

          console.log('Transaction sent, hash:', txHash);
          setStatus(`Transacción enviada: ${txHash}. Esperando confirmación...`);

          const receipt = await createTx.wait();
          console.log('Transaction receipt:', receipt);
          console.log('Transaction logs:', receipt.logs);

          setStatus('Buscando dirección del EURx creado...');

          // Buscar el evento SuperTokenCreated para obtener la dirección
          let newEurxAddress: string | null = null;

      // Método 1: Parsear logs usando la interfaz del factory
      try {
        const eventInterface = new ethers.utils.Interface([
          'event SuperTokenCreated(address indexed token, address indexed underlyingToken)',
        ]);
        
        for (const log of receipt.logs) {
          try {
            // Verificar si el log es del factory
            if (log.address.toLowerCase() === factoryAddress.toLowerCase()) {
              const parsedLog = eventInterface.parseLog(log);
              if (parsedLog && parsedLog.name === 'SuperTokenCreated') {
                newEurxAddress = parsedLog.args.token;
                console.log('Found EURx address from event (method 1):', newEurxAddress);
                break;
              }
            }
          } catch (parseErr) {
            // Continuar con el siguiente log
          }
        }
      } catch (err) {
        console.warn('Error parsing logs with event interface:', err);
      }

      // Método 2: Intentar parsear con la interfaz del factory contract
      if (!newEurxAddress) {
        try {
          for (const log of receipt.logs) {
            try {
              if (log.address.toLowerCase() === factoryAddress.toLowerCase()) {
                const parsedLog = factory.interface.parseLog(log);
                if (parsedLog && parsedLog.name === 'SuperTokenCreated') {
                  // El primer argumento es el token address
                  newEurxAddress = parsedLog.args.token || parsedLog.args[0];
                  console.log('Found EURx address from event (method 2):', newEurxAddress);
                  break;
                }
              }
            } catch (parseErr) {
              // Continuar con el siguiente log
            }
          }
        } catch (err) {
          console.warn('Error parsing logs with factory interface:', err);
        }
      }

      // Método 3: Buscar en receipt.events (si está disponible)
      if (!newEurxAddress && receipt.events) {
        for (const event of receipt.events) {
          console.log('Event:', event.event, event.eventSignature, event.args);
          if (event.event === 'SuperTokenCreated' || 
              event.eventSignature?.includes('SuperTokenCreated')) {
            console.log('Found SuperTokenCreated event:', event.args);
            if (event.args) {
              if (event.args.token) {
                newEurxAddress = event.args.token;
              } else if (Array.isArray(event.args) && event.args.length > 0) {
                newEurxAddress = event.args[0];
              } else if (typeof event.args === 'object') {
                // Intentar obtener el primer valor del objeto
                const values = Object.values(event.args);
                if (values.length > 0 && typeof values[0] === 'string') {
                  newEurxAddress = values[0];
                }
              }
              if (newEurxAddress) {
                console.log('Found EURx address from receipt.events:', newEurxAddress);
                break;
              }
            }
          }
        }
      }

      // Método 4: Intentar obtenerlo del contrato factory usando getSuperToken
      if (!newEurxAddress) {
        console.log('Event not found, trying to get from factory contract...');
        try {
          const GET_SUPER_TOKEN_ABI = [
            'function getSuperToken(address underlyingToken) external view returns (address)',
          ];
          const factoryView = new ethers.Contract(
            factoryAddress,
            GET_SUPER_TOKEN_ABI,
            prov
          );
          const superTokenAddress = await factoryView.getSuperToken(CONTRACT_ADDRESSES.EUR);
          console.log('SuperToken address from factory.getSuperToken:', superTokenAddress);
          if (superTokenAddress && superTokenAddress !== ethers.constants.AddressZero) {
            newEurxAddress = superTokenAddress;
          }
        } catch (err) {
          console.warn('Could not get superToken from factory:', err);
        }
      }

      // Método 5: Buscar en todos los logs por direcciones que no sean conocidas
      if (!newEurxAddress) {
        console.log('Trying to find new contract address in logs...');
        const knownAddresses = new Set([
          CONTRACT_ADDRESSES.EUR.toLowerCase(),
          factoryAddress.toLowerCase(),
          SUPERFLUID_ADDRESSES.resolver.toLowerCase(),
          SUPERFLUID_ADDRESSES.host.toLowerCase(),
        ]);
        
        for (const log of receipt.logs) {
          // Buscar direcciones en los topics (eventos indexados)
          for (const topic of log.topics) {
            if (topic && topic.length === 66) { // 0x + 64 caracteres
              const addr = '0x' + topic.slice(-40);
              if (!knownAddresses.has(addr.toLowerCase()) && addr !== ethers.constants.AddressZero) {
                // Verificar que sea un contrato válido
                try {
                  const code = await prov.getCode(addr);
                  if (code && code !== '0x' && code !== '0x0') {
                    newEurxAddress = addr;
                    console.log('Found potential EURx address from log topics:', newEurxAddress);
                    break;
                  }
                } catch {
                  // Continuar
                }
              }
            }
          }
          if (newEurxAddress) break;
        }
      }

          if (newEurxAddress && newEurxAddress !== ethers.constants.AddressZero) {
            setEurxAddress(newEurxAddress);
            setStatus('¡EURx creado exitosamente!');
            console.log('EURx created at:', newEurxAddress);
          } else {
            throw new Error('No se pudo obtener la dirección del EURx creado. Revisa la consola para más detalles.');
          }
        },
      });

      if (!confirmed) {
        setError('Creación de EURx cancelada por el usuario');
        setLoading(false);
        return;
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
          <strong>Modo:</strong> <span className="text-green-600 font-medium">🔧 Desarrollo (Anvil)</span>
        </p>
        <p className="text-sm text-gray-600 mt-1">
          <strong>Cuenta:</strong> Usará la cuenta 0 de Anvil (0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266)
        </p>
        {CONTRACT_ADDRESSES.EUR ? (
          <p className="text-sm text-gray-600 mt-1">
            <strong>EUR:</strong> {CONTRACT_ADDRESSES.EUR.slice(0, 6)}...{CONTRACT_ADDRESSES.EUR.slice(-4)}
          </p>
        ) : (
          <p className="text-sm text-red-600 mt-1">
            <strong>EUR:</strong> No configurado
          </p>
        )}
        <p className="text-sm text-gray-600 mt-1">
          <strong>RPC:</strong> {NETWORK_CONFIG.rpcUrl}
        </p>
        <p className="text-xs text-gray-500 mt-2 italic">
          Nota: Este componente usa directamente la clave privada de Anvil, no requiere MetaMask.
        </p>
      </div>

      {/* Advertencia sobre fork */}
      <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
        <p className="text-sm text-yellow-800">
          <strong>⚠️ Importante:</strong> Para crear EURx necesitas que Anvil esté corriendo con <strong>fork de mainnet</strong>.
        </p>
        <p className="text-xs text-yellow-700 mt-1">
          Si ves errores de "CALL_EXCEPTION", significa que el fork no está activo. 
          Ejecuta <code className="bg-yellow-100 px-1 rounded">./scripts/deploy.sh</code> para configurarlo.
        </p>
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

