/**
 * @file superfluid.ts
 * @description Funciones principales para interactuar con Superfluid
 */

import { ethers } from 'ethers';
import {
  Framework,
  SuperToken,
  ConstantFlowAgreementV1,
} from '@superfluid-finance/sdk-core';
import {
  CONTRACT_ADDRESSES,
  SUPERFLUID_ADDRESSES,
  NETWORK_CONFIG,
  DEFAULT_FLOW_RATE,
  EUR_ABI,
} from '@/config/web3';
import type { FlowInfo, RealtimeBalance, StreamData } from '@/types/contracts';

/**
 * Verifica si el fork de mainnet está activo
 */
export async function isForkActive(
  provider: ethers.providers.Provider
): Promise<boolean> {
  try {
    const code = await provider.getCode(SUPERFLUID_ADDRESSES.resolver);
    return code !== '0x' && code !== '0x0';
  } catch {
    return false;
  }
}

/**
 * Obtiene una instancia del Framework de Superfluid
 * @throws Error si el fork de mainnet no está activo
 */
export async function getSuperfluidFramework(
  provider: ethers.providers.Provider
): Promise<Framework> {
  // Verificar si el fork está activo antes de intentar crear el Framework
  const forkActive = await isForkActive(provider);
  if (!forkActive) {
    throw new Error(
      'Fork de mainnet no está activo. El Framework de Superfluid requiere que Anvil esté corriendo con fork de mainnet.\n\n' +
      'Solución:\n' +
      '1. Ejecuta: ./scripts/deploy.sh\n' +
      '2. Configura el fork cuando te lo solicite\n' +
      '3. O manualmente: export ANVIL_FORK_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"'
    );
  }

  try {
    return await Framework.create({
      chainId: NETWORK_CONFIG.chainId,
      provider,
      resolverAddress: SUPERFLUID_ADDRESSES.resolver,
      protocolReleaseVersion: 'v1',
    });
  } catch (error: any) {
    if (error.code === 'CALL_EXCEPTION' || error.message?.includes('CALL_EXCEPTION')) {
      throw new Error(
        'Fork de mainnet no está activo. El Framework de Superfluid requiere que Anvil esté corriendo con fork de mainnet.\n\n' +
        'Solución:\n' +
        '1. Ejecuta: ./scripts/deploy.sh\n' +
        '2. Configura el fork cuando te lo solicite\n' +
        '3. O manualmente: export ANVIL_FORK_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"'
      );
    }
    throw error;
  }
}

/**
 * Obtiene una instancia del Super Token EURx
 * @throws Error si el fork no está activo o si EURx no está desplegado
 */
export async function getEURxSuperToken(
  provider: ethers.providers.Provider,
  signer?: ethers.Signer
): Promise<SuperToken> {
  if (!CONTRACT_ADDRESSES.EURx) {
    throw new Error('EURx contract address not configured');
  }
  
  // Verificar que el contrato existe antes de intentar cargarlo
  try {
    const eurxCode = await provider.getCode(CONTRACT_ADDRESSES.EURx);
    if (eurxCode === '0x' || eurxCode === '0x0') {
      throw new Error(`EURx contract does not exist at address: ${CONTRACT_ADDRESSES.EURx}`);
    }
  } catch (err: any) {
    if (err.message?.includes('EURx contract does not exist')) {
      throw err;
    }
    console.warn('Error checking EURx contract:', err);
  }
  
  try {
    const sf = await getSuperfluidFramework(provider);
    const superToken = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);
    return superToken;
  } catch (error: any) {
    // Manejar errores específicos de bloque fuera de rango
    if (error.message?.includes('BlockOutOfRangeError') || 
        error.message?.includes('block height')) {
      throw new Error(
        `Error loading EURx: El SDK está intentando leer un bloque de mainnet que no existe en Anvil.\n` +
        `Esto puede ocurrir si el fork no está completamente sincronizado.\n` +
        `Intenta reiniciar Anvil con fork: ./scripts/deploy.sh`
      );
    }
    // Re-lanzar el error con contexto adicional
    if (error.message?.includes('Fork de mainnet')) {
      throw error;
    }
    throw new Error(`Error loading EURx Super Token: ${error.message}`);
  }
}

/**
 * Obtiene una instancia del contrato EUR
 */
export function getEURContract(
  provider: ethers.providers.Provider,
  signer?: ethers.Signer
): ethers.Contract {
  const contract = new ethers.Contract(
    CONTRACT_ADDRESSES.EUR,
    EUR_ABI,
    signer || provider
  );
  return contract;
}

/**
 * Convierte EUR a Super Token EURx (upgrade)
 */
export async function upgradeToEuroX(
  signer: ethers.Signer,
  amount: string
): Promise<ethers.ContractTransaction> {
  const provider = signer.provider!;
  const sf = await getSuperfluidFramework(provider);
  const EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);

  // Aprobar tokens EUR al contrato de upgrade
  const EUR = getEURContract(provider, signer);
  const upgradeAmount = ethers.utils.parseEther(amount);
  
  // Primero aprobamos
  const approveTx = await EUR.approve(
    CONTRACT_ADDRESSES.EURx,
    upgradeAmount
  );
  await approveTx.wait();

  // Luego hacemos el upgrade
  const upgradeOperation = EURx.upgrade({
    amount: upgradeAmount.toString(),
  });

  const upgradeTx = await upgradeOperation.exec(signer);
  return upgradeTx;
}

/**
 * Convierte Super Token EURx a EUR (downgrade)
 */
export async function downgradeFromEuroX(
  signer: ethers.Signer,
  amount: string
): Promise<ethers.ContractTransaction> {
  const provider = signer.provider!;
  const EURx = await getEURxSuperToken(provider, signer);

  const downgradeAmount = ethers.utils.parseEther(amount);
  const downgradeOperation = EURx.downgrade({
    amount: downgradeAmount.toString(),
  });

  const downgradeTx = await downgradeOperation.exec(signer);
  return downgradeTx;
}

/**
 * Calcula el flow rate en wei/segundo para una cantidad de EUR/mes
 * 
 * Fórmula: (EUR/mes * 10^18) / segundos_en_un_mes
 * Esto evita problemas de precisión con números decimales muy pequeños
 */
export function calculateFlowRate(EURPerMonth: number): string {
  // Segundos en un mes (30 días)
  const secondsInMonth = 30 * 24 * 60 * 60; // 2,592,000 segundos
  
  // Convertir EUR/mes a wei/mes (1 EUR = 10^18 wei)
  const weiPerMonth = ethers.utils.parseEther(EURPerMonth.toString());
  
  // Calcular wei/segundo: wei/mes / segundos/mes
  // Usamos BigNumber para evitar problemas de precisión
  const weiPerSecond = weiPerMonth.div(secondsInMonth);
  
  return weiPerSecond.toString();
}

/**
 * Crea un stream (flow) de EURx a una dirección
 */
export async function createFlow(
  signer: ethers.Signer,
  receiver: string,
  flowRate?: string
): Promise<ethers.ContractTransaction> {
  const provider = signer.provider!;
  const sf = await getSuperfluidFramework(provider);
  const EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);

  const flowRateWei = flowRate || DEFAULT_FLOW_RATE.WEI_PER_SECOND;
  const sender = await signer.getAddress();

  const createFlowOperation = sf.cfaV1.createFlow({
    superToken: EURx.address,
    sender: sender,
    receiver: receiver,
    flowRate: flowRateWei,
  });

  const createFlowTx = await createFlowOperation.exec(signer);
  return createFlowTx;
}

/**
 * Pausa/elimina un stream (flow)
 */
export async function deleteFlow(
  signer: ethers.Signer,
  receiver: string
): Promise<ethers.ContractTransaction> {
  const provider = signer.provider!;
  const sf = await getSuperfluidFramework(provider);
  const EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);

  const sender = await signer.getAddress();

  const deleteFlowOperation = sf.cfaV1.deleteFlow({
    superToken: EURx.address,
    sender: sender,
    receiver: receiver,
  });

  const deleteFlowTx = await deleteFlowOperation.exec(signer);
  return deleteFlowTx;
}

/**
 * Actualiza el flow rate de un stream existente
 */
export async function updateFlow(
  signer: ethers.Signer,
  receiver: string,
  newFlowRate: string
): Promise<ethers.ContractTransaction> {
  const provider = signer.provider!;
  const sf = await getSuperfluidFramework(provider);
  const EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);

  const sender = await signer.getAddress();

  const updateFlowOperation = sf.cfaV1.updateFlow({
    superToken: EURx.address,
    sender: sender,
    receiver: receiver,
    flowRate: newFlowRate,
  });

  const updateFlowTx = await updateFlowOperation.exec(signer);
  return updateFlowTx;
}

/**
 * Obtiene información de un flow
 */
export async function getFlow(
  provider: ethers.providers.Provider,
  sender: string,
  receiver: string
): Promise<FlowInfo | null> {
  try {
    // Verificar si el fork está activo
    const forkActive = await isForkActive(provider);
    if (!forkActive) {
      return null;
    }

    const sf = await getSuperfluidFramework(provider);
    const EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);

    const flow = await sf.cfaV1.getFlow({
      superToken: EURx.address,
      sender: sender,
      receiver: receiver,
      providerOrSigner: provider,
    });

    if (flow.flowRate === '0') {
      return null;
    }

    return {
      timestamp: Date.now(),
      flowRate: flow.flowRate,
      deposit: flow.deposit,
      owedDeposit: flow.owedDeposit,
    };
  } catch (error) {
    console.error('Error getting flow:', error);
    return null;
  }
}

/**
 * Obtiene el balance en tiempo real de una cuenta
 */
export async function getRealtimeBalance(
  provider: ethers.providers.Provider,
  account: string
): Promise<RealtimeBalance> {
  try {
    // Verificar si el fork está activo
    const forkActive = await isForkActive(provider);
    if (!forkActive) {
      return {
        availableBalance: '0',
        deposit: '0',
        owedDeposit: '0',
        timestamp: Date.now(),
      };
    }

    const sf = await getSuperfluidFramework(provider);
    const EURx = await sf.loadSuperToken(CONTRACT_ADDRESSES.EURx);

    const balance = await EURx.realtimeBalanceOf({
      providerOrSigner: provider,
      account: account,
      timestamp: Date.now(),
    });

    return {
      availableBalance: balance.availableBalance,
      deposit: balance.deposit,
      owedDeposit: balance.owedDeposit,
      timestamp: Date.now(),
    };
  } catch (error) {
    console.warn('Error getting realtime balance:', error);
    return {
      availableBalance: '0',
      deposit: '0',
      owedDeposit: '0',
      timestamp: Date.now(),
    };
  }
}

/**
 * Obtiene todos los flows activos de un sender
 */
export async function getAllFlows(
  provider: ethers.providers.Provider,
  sender: string
): Promise<StreamData[]> {
  // Nota: Esta función requeriría indexar eventos o usar un subgraph
  // Por ahora, retornamos un array vacío
  // En producción, usarías un servicio de indexación como The Graph
  return [];
}

