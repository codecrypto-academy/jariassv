/**
 * Connect.tsx - Página de conexión
 * Permite al usuario seleccionar qué cuenta compartir con la dApp
 */

import { useState, useEffect } from 'react'
import { ethers } from 'ethers'
import { MESSAGE_TYPES, NETWORKS } from '@config/constants'
import * as storage from '@utils/storage'
import type { ConnectRequest } from './types'
import './Connect.css'

interface AccountWithBalance {
  address: string
  balance: string
}

function Connect() {
  const [data, setData] = useState<ConnectRequest | null>(null)
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadConnectRequest() {
      try {
        const connectRequest = await storage.getConnectRequest()
        if (!connectRequest) {
          window.close()
          return
        }

        setData(connectRequest)
        setSelectedIndex(connectRequest.currentAccountIndex)

        // Cargar balances de todas las cuentas
        const chainId = await storage.getChainId()
        const rpcUrl =
          chainId === NETWORKS.ANVIL.chainId
            ? NETWORKS.ANVIL.rpcUrl
            : NETWORKS.SEPOLIA.rpcUrl

        const provider = new ethers.JsonRpcProvider(rpcUrl)
        const accountsWithBalance: AccountWithBalance[] = []

        for (const account of connectRequest.accounts) {
          try {
            const balance = await provider.getBalance(account)
            const balanceEth = ethers.formatEther(balance)
            accountsWithBalance.push({
              address: account,
              balance: parseFloat(balanceEth).toFixed(4)
            })
          } catch (error) {
            accountsWithBalance.push({
              address: account,
              balance: '0.0000'
            })
          }
        }

        setAccounts(accountsWithBalance)
      } catch (error) {
        console.error('Error cargando solicitud de conexión:', error)
        window.close()
      } finally {
        setIsLoading(false)
      }
    }

    loadConnectRequest()
  }, [])

  async function handleConnect() {
    if (!data) return

    // Actualizar cuenta actual en storage
    await storage.saveCurrentAccount(selectedIndex)

    // Enviar respuesta al background
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.CONNECT_RESPONSE,
      success: true,
      account: accounts[selectedIndex].address,
      accountIndex: selectedIndex,
      requestId: data.requestId
    })

    window.close()
  }

  function handleCancel() {
    if (!data) return

    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.CONNECT_RESPONSE,
      success: false,
      error: 'User rejected',
      requestId: data.requestId
    })

    window.close()
  }

  if (isLoading || !data) {
    return (
      <div className="connect-container">
        <div className="loading">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="connect-container">
      <header className="connect-header">
        <h1>SafeWallet</h1>
        <h2>Conectar Wallet</h2>
      </header>

      <div className="connect-content">
        <div className="origin">
          <strong>Origen:</strong> {new URL(data.origin).hostname}
        </div>

        <div className="accounts-list">
          <h3>Selecciona una cuenta:</h3>
          {accounts.map((accountWithBalance, index) => (
            <div
              key={accountWithBalance.address}
              className={`account-item ${
                selectedIndex === index ? 'selected' : ''
              }`}
              onClick={() => setSelectedIndex(index)}
            >
              <input
                type="radio"
                name="account"
                value={index}
                checked={selectedIndex === index}
                onChange={() => setSelectedIndex(index)}
              />
              <div className="account-info">
                <div className="account-number">Cuenta {index}</div>
                <div className="account-address">
                  {accountWithBalance.address.slice(0, 6)}...
                  {accountWithBalance.address.slice(-4)}
                </div>
                <div className="account-balance">
                  {accountWithBalance.balance} ETH
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="selected-account">
          <strong>Cuenta seleccionada:</strong>
          <div className="full-address">{accounts[selectedIndex]?.address}</div>
        </div>

        <div className="connect-actions">
          <button onClick={handleCancel} className="btn btn-cancel">
            Cancelar
          </button>
          <button onClick={handleConnect} className="btn btn-connect">
            Conectar
          </button>
        </div>
      </div>
    </div>
  )
}

export default Connect

