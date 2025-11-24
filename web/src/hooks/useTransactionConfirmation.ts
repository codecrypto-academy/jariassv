/**
 * @file useTransactionConfirmation.ts
 * @description Hook helper para facilitar el uso de confirmaciones de transacciones
 */

import { useTransaction } from '@/contexts/TransactionContext';
import { ethers } from 'ethers';

interface TransactionRequest {
  title: string;
  description: string;
  to?: string;
  value?: string;
  data?: string;
  gasEstimate?: string;
  executeTransaction: () => Promise<ethers.ContractTransaction>;
}

export function useTransactionConfirmation() {
  const { requestConfirmation } = useTransaction();

  const confirmAndExecute = async (request: TransactionRequest): Promise<ethers.ContractTransaction | null> => {
    const confirmed = await requestConfirmation({
      title: request.title,
      description: request.description,
      details: {
        to: request.to,
        value: request.value,
        data: request.data,
        gasEstimate: request.gasEstimate,
      },
      onConfirm: async () => {
        // La transacción se ejecutará cuando el usuario confirme
        await request.executeTransaction();
      },
    });

    if (confirmed) {
      // Si el usuario confirmó, ejecutar la transacción
      return await request.executeTransaction();
    }

    return null;
  };

  return { confirmAndExecute };
}

