'use client';

import { Fragment } from 'react';

interface TransactionConfirmationModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onReject: () => void;
  title: string;
  description: string;
  details?: {
    from?: string;
    to?: string;
    value?: string;
    data?: string;
    gasEstimate?: string;
  };
  loading?: boolean;
}

export default function TransactionConfirmationModal({
  isOpen,
  onConfirm,
  onReject,
  title,
  description,
  details,
  loading = false,
}: TransactionConfirmationModalProps) {
  if (!isOpen) return null;

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 border border-gray-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
        </div>

        {/* Content */}
        <div className="px-6 py-4">
          <p className="text-sm text-gray-600 mb-4">{description}</p>

          {/* Details */}
          {details && (
            <div className="bg-gray-50 rounded-lg p-4 space-y-3 mb-4">
              {details.from && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">From:</span>
                  <span className="text-sm font-mono text-gray-800">{formatAddress(details.from)}</span>
                </div>
              )}
              {details.to && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">To:</span>
                  <span className="text-sm font-mono text-gray-800">{formatAddress(details.to)}</span>
                </div>
              )}
              {details.value && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Value:</span>
                  <span className="text-sm font-medium text-gray-800">{details.value}</span>
                </div>
              )}
              {details.gasEstimate && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Gas Estimate:</span>
                  <span className="text-sm text-gray-800">{details.gasEstimate}</span>
                </div>
              )}
            </div>
          )}

          {/* Warning */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
            <p className="text-xs text-yellow-800">
              ⚠️ Por favor revisa los detalles antes de confirmar. Esta acción no se puede deshacer.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex space-x-3">
          <button
            onClick={onReject}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            Rechazar
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            {loading ? 'Procesando...' : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}

