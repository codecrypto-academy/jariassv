/**
 * @file streams.ts
 * @description Funciones para obtener streams usando eventos del contrato CFA
 */

import { ethers } from 'ethers';
import { Framework } from '@superfluid-finance/sdk-core';
import { CONTRACT_ADDRESSES, SUPERFLUID_ADDRESSES, NETWORK_CONFIG } from '@/config/web3';
import type { StreamData } from '@/types/contracts';

/**
 * Verifica si el fork de mainnet está activo
 */
async function isForkActive(provider: ethers.providers.Provider): Promise<boolean> {
  try {
    const code = await provider.getCode(SUPERFLUID_ADDRESSES.resolver);
    return code !== '0x' && code !== '0x0';
  } catch {
    return false;
  }
}

/**
 * Obtiene todos los flows activos de un sender usando eventos del contrato CFA
 */
export async function getAllFlowsFromEvents(
  provider: ethers.providers.Provider,
  sender: string
): Promise<StreamData[]> {
  try {
    // Verificar si el fork está activo
    const forkActive = await isForkActive(provider);
    if (!forkActive) {
      console.warn('Fork de mainnet no está activo. No se pueden obtener streams.');
      return [];
    }

    const sf = await Framework.create({
      chainId: NETWORK_CONFIG.chainId,
      provider,
      resolverAddress: SUPERFLUID_ADDRESSES.resolver,
      protocolReleaseVersion: 'v1',
    });

    if (!CONTRACT_ADDRESSES.EURx) {
      return [];
    }

    // Verificar que el contrato EURx existe antes de intentar cargarlo
    try {
      const eurxCode = await provider.getCode(CONTRACT_ADDRESSES.EURx);
      if (eurxCode === '0x' || eurxCode === '0x0') {
        console.warn('EURx contract does not exist at address:', CONTRACT_ADDRESSES.EURx);
        return [];
      }
    } catch (err) {
      console.warn('Error checking EURx contract:', err);
      return [];
    }

    let EURx;
    try {
      EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);
    } catch (loadError: any) {
      // Manejar errores específicos de bloque fuera de rango
      if (loadError.message?.includes('BlockOutOfRangeError') || 
          loadError.message?.includes('block height') ||
          loadError.code === 'CALL_EXCEPTION') {
        console.warn('Error loading SuperToken (block out of range):', loadError.message);
        return [];
      }
      throw loadError;
    }

    // Acceder al CFA usando la API correcta del SDK
    // El Framework tiene cfaV1 directamente, no a través de contracts
    let cfaContract;
    try {
      // Usar la dirección del CFA directamente para crear el contrato
      const CFA_ABI = [
        'event FlowUpdated(address indexed token, address indexed sender, address indexed receiver, int96 flowRate, int256 totalSenderFlowRate, int256 totalReceiverFlowRate, bytes userData)',
        'function getFlow(address token, address sender, address receiver) external view returns (int96 flowRate, uint256 deposit, uint256 owedDeposit)',
      ];
      
      // Usar la dirección del CFA desde la configuración (ya importada arriba)
      cfaContract = new ethers.Contract(
        SUPERFLUID_ADDRESSES.cfaV1,
        CFA_ABI,
        provider
      );
    } catch (cfaError: any) {
      console.warn('Error getting CFA contract:', cfaError.message);
      return [];
    }

    // Obtener eventos FlowUpdated del contrato CFA
    // Buscamos eventos donde el sender es nuestra dirección
    const filter = cfaContract.filters.FlowUpdated(
      CONTRACT_ADDRESSES.EURx,
      sender,
      null // receiver puede ser cualquier dirección
    );

    // Obtener el bloque actual
    const currentBlock = await provider.getBlockNumber();
    console.log('Streams: Current block:', currentBlock);
    console.log('Streams: Searching for flows from sender:', sender);
    
    // Limitar el rango de búsqueda debido a las limitaciones de Alchemy Free tier
    // Alchemy Free tier solo permite rangos de hasta 10 bloques en eth_getLogs
    // Buscar solo los últimos 10 bloques para evitar errores
    const BLOCK_RANGE_LIMIT = 10;
    const fromBlock = Math.max(0, currentBlock - BLOCK_RANGE_LIMIT);
    const toBlock = currentBlock;
    
    console.log('Streams: Searching from block:', fromBlock, 'to', toBlock, `(range: ${toBlock - fromBlock} blocks)`);

    let events;
    try {
      events = await cfaContract.queryFilter(filter, fromBlock, toBlock);
    } catch (error: any) {
      // Si el error es por rango de bloques, intentar con un rango más pequeño
      if (error.message?.includes('block range') || error.code === -32603) {
        console.warn('Streams: Block range error, trying smaller range (last 5 blocks)');
        const smallerFromBlock = Math.max(0, currentBlock - 5);
        try {
          events = await cfaContract.queryFilter(filter, smallerFromBlock, toBlock);
        } catch (smallerError: any) {
          console.error('Streams: Error querying events even with smaller range:', smallerError);
          // Si aún falla, intentar solo el bloque actual
          try {
            events = await cfaContract.queryFilter(filter, currentBlock, currentBlock);
          } catch (currentError: any) {
            console.error('Streams: Error querying current block only:', currentError);
            return [];
          }
        }
      } else {
        console.error('Streams: Error querying events:', error);
        return [];
      }
    }
    console.log('Streams: Found', events.length, 'FlowUpdated events');

    const streams: StreamData[] = [];

    // Procesar eventos para obtener información de cada stream
    for (const event of events) {
      if (!event.args) {
        console.log('Streams: Event without args, skipping');
        continue;
      }

      const receiver = event.args.receiver;
      const flowRate = event.args.flowRate?.toString() || '0';
      
      console.log('Streams: Processing event - receiver:', receiver, 'flowRate:', flowRate);

      // Solo incluir streams activos (flowRate > 0)
      if (flowRate !== '0' && flowRate !== '') {
        try {
          // Obtener balance en tiempo real del receptor
          const balance = await getRealtimeBalance(provider, receiver);
          
          console.log('Streams: Adding stream - receiver:', receiver, 'flowRate:', flowRate, 'balance:', balance.availableBalance);
          
          streams.push({
            receiver,
            flowRate,
            balance: balance.availableBalance,
            startTime: event.blockNumber, // Usar block number como aproximación
            status: 'active',
          });
        } catch (err) {
          console.warn(`Error getting balance for ${receiver}:`, err);
          // Incluir el stream de todas formas
          console.log('Streams: Adding stream without balance - receiver:', receiver, 'flowRate:', flowRate);
          streams.push({
            receiver,
            flowRate,
            balance: '0',
            startTime: event.blockNumber,
            status: 'active',
          });
        }
      } else {
        console.log('Streams: Skipping event with flowRate 0 or empty');
      }
    }
    
    console.log('Streams: Total streams found before deduplication:', streams.length);

    // Eliminar duplicados (mismo receiver) y mantener solo el más reciente
    const uniqueStreams = streams.reduce((acc, stream) => {
      const existing = acc.find((s) => s.receiver.toLowerCase() === stream.receiver.toLowerCase());
      if (!existing) {
        acc.push(stream);
      } else {
        // Si existe, mantener el más reciente (mayor block number)
        if (stream.startTime > existing.startTime) {
          const index = acc.indexOf(existing);
          acc[index] = stream;
        }
      }
      return acc;
    }, [] as StreamData[]);

    console.log('Streams: Unique streams after deduplication:', uniqueStreams.length);
    uniqueStreams.forEach((stream, idx) => {
      console.log(`Streams: [${idx}] receiver: ${stream.receiver}, flowRate: ${stream.flowRate}, balance: ${stream.balance}`);
    });

    return uniqueStreams;
  } catch (error) {
    console.error('Error getting flows from events:', error);
    return [];
  }
}

/**
 * Helper para obtener balance en tiempo real
 */
async function getRealtimeBalance(
  provider: ethers.providers.Provider,
  account: string
): Promise<{ availableBalance: string }> {
  // Verificar si el fork está activo
  const forkActive = await isForkActive(provider);
  if (!forkActive) {
    return { availableBalance: '0' };
  }

  try {
    const sf = await Framework.create({
      chainId: NETWORK_CONFIG.chainId,
      provider,
      resolverAddress: SUPERFLUID_ADDRESSES.resolver,
      protocolReleaseVersion: 'v1',
    });

    if (!CONTRACT_ADDRESSES.EURx) {
      return { availableBalance: '0' };
    }

    // Verificar que el contrato EURx existe
    try {
      const eurxCode = await provider.getCode(CONTRACT_ADDRESSES.EURx);
      if (eurxCode === '0x' || eurxCode === '0x0') {
        return { availableBalance: '0' };
      }
    } catch (err) {
      console.warn('Error checking EURx contract:', err);
      return { availableBalance: '0' };
    }

    let EURx;
    try {
      EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);
    } catch (loadError: any) {
      // Manejar errores específicos de bloque fuera de rango
      if (loadError.message?.includes('BlockOutOfRangeError') || 
          loadError.message?.includes('block height') ||
          loadError.code === 'CALL_EXCEPTION') {
        console.warn('Error loading SuperToken (block out of range):', loadError.message);
        return { availableBalance: '0' };
      }
      throw loadError;
    }

    try {
      const balance = await EURx.realtimeBalanceOf({
        providerOrSigner: provider,
        account: account,
        timestamp: Date.now(),
      });

      return {
        availableBalance: balance.availableBalance,
      };
    } catch (error) {
      console.warn('Error getting realtime balance:', error);
      return { availableBalance: '0' };
    }
  } catch (error) {
    console.warn('Error getting realtime balance:', error);
    return { availableBalance: '0' };
  }
}

