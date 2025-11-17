/**
 * Notification.tsx - Página de confirmación
 * Muestra detalles de transacción o mensaje a firmar y permite aprobar/rechazar
 */

import { useState, useEffect } from 'react'
import { ethers } from 'ethers'
import { MESSAGE_TYPES, NETWORKS, RPC_METHODS } from '@config/constants'
import * as storage from '@utils/storage'
import type { PendingRequest, Transaction, TypedData } from './types'
import './Notification.css'

function Notification() {
  const [data, setData] = useState<PendingRequest | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [txDetails, setTxDetails] = useState<{
    to: string
    value: string
    chainId: string
  } | null>(null)
  const [typedData, setTypedData] = useState<TypedData | null>(null)

  useEffect(() => {
    async function loadPendingRequest() {
      try {
        const pendingRequest = await storage.getPendingRequest()
        if (!pendingRequest) {
          window.close()
          return
        }

        setData(pendingRequest)

        // Procesar según el método
        if (pendingRequest.method === RPC_METHODS.ETH_SEND_TRANSACTION) {
          const tx = pendingRequest.params[0] as Transaction
          const valueBigInt = tx.value ? BigInt(tx.value) : BigInt(0)
          const valueEth = ethers.formatEther(valueBigInt)

          setTxDetails({
            to: tx.to || '',
            value: parseFloat(valueEth).toFixed(6),
            chainId: pendingRequest.chainId
          })
        } else if (pendingRequest.method === RPC_METHODS.ETH_SIGN_TYPED_DATA_V4) {
          const typedDataJson = pendingRequest.params[1] as string
          setTypedData(JSON.parse(typedDataJson))
        }
      } catch (error) {
        console.error('Error cargando solicitud:', error)
        window.close()
      } finally {
        setIsLoading(false)
      }
    }

    loadPendingRequest()
  }, [])

  async function handleApprove() {
    if (!data) return

    // Enviar aprobación al background
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.SIGN_RESPONSE,
      success: true,
      approvalId: data.approvalId
    })

    window.close()
  }

  function handleReject() {
    if (!data) return

    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.SIGN_RESPONSE,
      success: false,
      error: 'User rejected',
      approvalId: data.approvalId
    })

    window.close()
  }

  function getNetworkName(chainId: string): string {
    if (chainId === NETWORKS.ANVIL.chainId) {
      return `${NETWORKS.ANVIL.name} (${parseInt(chainId, 16)})`
    }
    if (chainId === NETWORKS.SEPOLIA.chainId) {
      return `${NETWORKS.SEPOLIA.name} (${parseInt(chainId, 16)})`
    }
    return `Chain ${parseInt(chainId, 16)}`
  }

  if (isLoading || !data) {
    return (
      <div className="notification-container">
        <div className="loading">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="notification-container">
      <header className="notification-header">
        <h1>SafeWallet</h1>
        <h2>Solicitud de Firma</h2>
      </header>

      <div className="notification-content">
        {data.method === RPC_METHODS.ETH_SEND_TRANSACTION && txDetails && (
          <div className="tx-confirmation">
            <h3>Confirmar Transacción</h3>

            <div className="detail-box">
              <div className="detail-label">PARA:</div>
              <div className="detail-value">{txDetails.to}</div>
            </div>

            <div className="detail-box">
              <div className="detail-label">VALOR:</div>
              <div className="detail-value highlight">{txDetails.value} ETH</div>
            </div>

            <div className="detail-box">
              <div className="detail-label">RED:</div>
              <div className="detail-value">{getNetworkName(txDetails.chainId)}</div>
            </div>
          </div>
        )}

        {data.method === RPC_METHODS.ETH_SIGN_TYPED_DATA_V4 && typedData && (
          <div className="sign-confirmation">
            <h3>Firmar Mensaje EIP-712</h3>

            <div className="typed-data">
              <div className="typed-data-section">
                <strong>Domain:</strong>
                <pre>{JSON.stringify(typedData.domain, null, 2)}</pre>
              </div>

              <div className="typed-data-section">
                <strong>Types:</strong>
                <pre>{JSON.stringify(typedData.types, null, 2)}</pre>
              </div>

              <div className="typed-data-section">
                <strong>Message:</strong>
                <pre>{JSON.stringify(typedData.message, null, 2)}</pre>
              </div>
            </div>
          </div>
        )}

        <div className="notification-actions">
          <button onClick={handleReject} className="btn btn-reject">
            Rechazar
          </button>
          <button onClick={handleApprove} className="btn btn-approve">
            Aprobar
          </button>
        </div>
      </div>
    </div>
  )
}

export default Notification

