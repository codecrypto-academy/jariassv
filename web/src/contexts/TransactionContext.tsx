'use client';

import { createContext, useContext, useState, ReactNode } from 'react';
import { ethers } from 'ethers';

interface TransactionDetails {
  from?: string;
  to?: string;
  value?: string;
  data?: string;
  gasEstimate?: string;
}

interface TransactionConfirmation {
  title: string;
  description: string;
  details?: TransactionDetails;
  onConfirm: () => Promise<void>;
  onReject?: () => void;
}

interface TransactionContextType {
  requestConfirmation: (confirmation: TransactionConfirmation) => Promise<boolean>;
  isOpen: boolean;
  title: string;
  description: string;
  details?: TransactionDetails;
  loading: boolean;
  confirm: () => Promise<void>;
  reject: () => void;
}

const TransactionContext = createContext<TransactionContextType | undefined>(undefined);

export function TransactionProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [details, setDetails] = useState<TransactionDetails | undefined>();
  const [loading, setLoading] = useState(false);
  const [onConfirmCallback, setOnConfirmCallback] = useState<(() => Promise<void>) | null>(null);
  const [onRejectCallback, setOnRejectCallback] = useState<(() => void) | null>(null);
  const [resolvePromise, setResolvePromise] = useState<((value: boolean) => void) | null>(null);

  const requestConfirmation = async (confirmation: TransactionConfirmation): Promise<boolean> => {
    return new Promise((resolve) => {
      setTitle(confirmation.title);
      setDescription(confirmation.description);
      setDetails(confirmation.details);
      setOnConfirmCallback(() => confirmation.onConfirm);
      setOnRejectCallback(() => confirmation.onReject || (() => {}));
      setResolvePromise(() => resolve);
      setIsOpen(true);
    });
  };

  const confirm = async () => {
    if (!onConfirmCallback) return;
    
    try {
      setLoading(true);
      await onConfirmCallback();
      setIsOpen(false);
      if (resolvePromise) {
        resolvePromise(true);
        setResolvePromise(null);
      }
    } catch (error) {
      console.error('Error in transaction confirmation:', error);
      // No cerrar el modal si hay error, para que el usuario vea el error
    } finally {
      setLoading(false);
      // Limpiar callbacks después de un delay para permitir que el error se muestre
      setTimeout(() => {
        setOnConfirmCallback(null);
        setOnRejectCallback(null);
      }, 1000);
    }
  };

  const reject = () => {
    setIsOpen(false);
    if (onRejectCallback) {
      onRejectCallback();
    }
    if (resolvePromise) {
      resolvePromise(false);
      setResolvePromise(null);
    }
    setOnConfirmCallback(null);
    setOnRejectCallback(null);
  };

  return (
    <TransactionContext.Provider
      value={{
        requestConfirmation,
        isOpen,
        title,
        description,
        details,
        loading,
        confirm,
        reject,
      }}
    >
      {children}
    </TransactionContext.Provider>
  );
}

export function useTransaction() {
  const context = useContext(TransactionContext);
  if (context === undefined) {
    throw new Error('useTransaction must be used within a TransactionProvider');
  }
  return context;
}

