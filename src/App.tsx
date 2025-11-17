/**
 * App.tsx - Componente principal del popup
 * Maneja la UI de la wallet y delega operaciones crypto al background
 */

import { useState, useEffect } from 'react'
import {
  MESSAGE_TYPES,
  DEFAULT_CONFIG,
  RPC_METHODS,
  NETWORKS
} from '@config/constants'
import * as storage from '@utils/storage'
import type { Log } from './types'
import './App.css'

/**
 * Helper para enviar RPC al background
 */
async function sendRPCToBackground(
  method: string,
  params: unknown[] = []
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { type: MESSAGE_TYPES.SAFEWALLET_RPC, method, params },
      (response: { result?: unknown; error?: string }) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
          return
        }
        if (response?.error) {
          reject(new Error(response.error))
          return
        }
        resolve(response?.result)
      }
    )
  })
}

function App() {
  const [mnemonic, setMnemonic] = useState('')
  const [isWalletLoaded, setIsWalletLoaded] = useState(false)
  const [accounts, setAccounts] = useState<string[]>([])
  const [currentAccountIndex, setCurrentAccountIndex] = useState(0)
  const [balance, setBalance] = useState('0')
  const [chainId, setChainId] = useState<string>(DEFAULT_CONFIG.CHAIN_ID)
  const [logs, setLogs] = useState<Log[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Transferencias internas
  const [transferFrom, setTransferFrom] = useState(0)
  const [transferTo, setTransferTo] = useState(1)
  const [transferAmount, setTransferAmount] = useState('')

  /**
   * Agregar log
   */
  function addLog(type: Log['type'], message: string, data?: unknown): void {
    const log: Log = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      type,
      message,
      data
    }
    setLogs((prev) => [log, ...prev].slice(0, 50)) // Mantener últimos 50
  }

  /**
   * Actualizar balance
   */
  async function updateBalance(): Promise<void> {
    if (!accounts[currentAccountIndex]) return

    try {
      const balanceHex = (await sendRPCToBackground(RPC_METHODS.ETH_GET_BALANCE, [
        accounts[currentAccountIndex],
        'latest'
      ])) as string

      const balanceBigInt = BigInt(balanceHex)
      const balanceEth = Number(balanceBigInt) / 1e18
      setBalance(balanceEth.toFixed(4))
      addLog('success', 'Balance actualizado', { balance: balanceEth })
    } catch (error) {
      addLog('error', 'Error actualizando balance', error)
    }
  }

  /**
   * Cargar wallet desde storage
   */
  useEffect(() => {
    async function loadWallet() {
      try {
        const walletData = await storage.getWalletStorage()
        if (walletData.mnemonic && walletData.accounts) {
          setMnemonic(walletData.mnemonic)
          setAccounts(walletData.accounts)
          setCurrentAccountIndex(
            parseInt(walletData.currentAccount || '0', 10)
          )
          setChainId(walletData.chainId || DEFAULT_CONFIG.CHAIN_ID)
          setIsWalletLoaded(true)
          addLog('success', 'Wallet cargada desde storage')
        }
      } catch (error) {
        addLog('error', 'Error cargando wallet', error)
      } finally {
        setIsLoading(false)
      }
    }

    loadWallet()
  }, [])

  /**
   * Actualizar balance periódicamente
   */
  useEffect(() => {
    if (!isWalletLoaded || !accounts[currentAccountIndex]) return

    updateBalance()
    const interval = setInterval(updateBalance, DEFAULT_CONFIG.BALANCE_POLL_INTERVAL)

    return () => clearInterval(interval)
  }, [isWalletLoaded, currentAccountIndex, accounts])

  /**
   * Cargar wallet desde mnemonic
   */
  async function handleLoadWallet(): Promise<void> {
    if (!mnemonic.trim()) {
      addLog('error', 'Mnemonic vacío')
      return
    }

    try {
      addLog('info', 'Derivando cuentas...')
      const derivedAccounts = (await sendRPCToBackground(
        RPC_METHODS.WALLET_DERIVE_ACCOUNTS,
        [mnemonic.trim(), DEFAULT_CONFIG.NUM_ACCOUNTS]
      )) as string[]

      setAccounts(derivedAccounts)
      setCurrentAccountIndex(0)
      setIsWalletLoaded(true)

      // Guardar en storage
      await storage.saveMnemonic(mnemonic.trim())
      await storage.saveAccounts(derivedAccounts)
      await storage.saveCurrentAccount(0)
      await storage.saveChainId(chainId)

      addLog('success', `Wallet cargada - ${derivedAccounts.length} cuentas`)
    } catch (error) {
      addLog('error', 'Error cargando wallet', error)
    }
  }

  /**
   * Cambiar cuenta activa
   */
  async function changeAccount(newIndex: number): Promise<void> {
    if (newIndex < 0 || newIndex >= accounts.length) return

    setCurrentAccountIndex(newIndex)
    await storage.saveCurrentAccount(newIndex)

    // Emitir evento (el background lo hace automáticamente)
    addLog('info', `Cuenta cambiada a índice ${newIndex}`)
    updateBalance()
  }

  /**
   * Cambiar red
   */
  async function changeChain(newChainId: string): Promise<void> {
    try {
      await sendRPCToBackground(RPC_METHODS.WALLET_SWITCH_ETHEREUM_CHAIN, [
        { chainId: newChainId }
      ])
      setChainId(newChainId)
      await storage.saveChainId(newChainId)
      addLog('success', `Red cambiada a ${newChainId}`)
    } catch (error) {
      addLog('error', 'Error cambiando red', error)
    }
  }

  /**
   * Transferir entre cuentas
   */
  async function handleTransfer(): Promise<void> {
    if (!transferAmount || parseFloat(transferAmount) <= 0) {
      addLog('error', 'Cantidad inválida')
      return
    }

    if (transferFrom === transferTo) {
      addLog('error', 'No puedes transferir a la misma cuenta')
      return
    }

    try {
      const valueHex = '0x' + (BigInt(Math.floor(parseFloat(transferAmount) * 1e18))).toString(16)

      const txHash = (await sendRPCToBackground(RPC_METHODS.ETH_SEND_TRANSACTION, [
        {
          from: accounts[transferFrom],
          to: accounts[transferTo],
          value: valueHex,
          data: '0x'
        }
      ])) as string

      addLog('success', `Transferencia enviada: ${txHash}`)
      setTransferAmount('')
      setTimeout(updateBalance, 2000) // Actualizar balance después de 2s
    } catch (error) {
      addLog('error', 'Error en transferencia', error)
    }
  }

  /**
   * Reset wallet
   */
  async function resetWallet(): Promise<void> {
    if (!confirm('¿Estás seguro de que quieres resetear la wallet?')) return

    await storage.clearWalletStorage()
    setMnemonic('')
    setAccounts([])
    setCurrentAccountIndex(0)
    setBalance('0')
    setIsWalletLoaded(false)
    addLog('info', 'Wallet reseteada')
  }

  if (isLoading) {
    return (
      <div className="app">
        <div className="loading">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="header">
        <h1>SafeWallet</h1>
        <p className="subtitle">Ethereum Wallet Extension</p>
      </header>

      {!isWalletLoaded ? (
        <div className="wallet-setup">
          <h2>Configurar Wallet</h2>
          <textarea
            value={mnemonic}
            onChange={(e) => setMnemonic(e.target.value)}
            placeholder="Ingresa tu mnemonic de 12 palabras"
            rows={3}
            className="mnemonic-input"
          />
          <button onClick={handleLoadWallet} className="btn btn-primary">
            Cargar Wallet
          </button>
          <p className="hint">
            Hint: Usa "test test test test test test test test test test test
            junk" para desarrollo
          </p>
        </div>
      ) : (
        <>
          <div className="account-section">
            <label>Cuenta:</label>
            <select
              value={currentAccountIndex}
              onChange={(e) => changeAccount(parseInt(e.target.value, 10))}
              className="select"
            >
              {accounts.map((account, index) => (
                <option key={account} value={index}>
                  Cuenta {index} - {account.slice(0, 6)}...{account.slice(-4)}
                </option>
              ))}
            </select>
            <div className="address">
              {accounts[currentAccountIndex]}
            </div>
            <div className="balance">
              {balance} <span>ETH</span>
            </div>
          </div>

          <div className="network-section">
            <label>Red:</label>
            <select
              value={chainId}
              onChange={(e) => changeChain(e.target.value)}
              className="select"
            >
              <option value={NETWORKS.ANVIL.chainId}>
                {NETWORKS.ANVIL.name} ({parseInt(NETWORKS.ANVIL.chainId, 16)})
              </option>
              <option value={NETWORKS.SEPOLIA.chainId}>
                {NETWORKS.SEPOLIA.name} ({parseInt(NETWORKS.SEPOLIA.chainId, 16)})
              </option>
            </select>
          </div>

          <div className="transfer-section">
            <h3>Transferir</h3>
            <div className="transfer-form">
              <div>
                <label>De:</label>
                <select
                  value={transferFrom}
                  onChange={(e) => setTransferFrom(parseInt(e.target.value, 10))}
                  className="select"
                >
                  {accounts.map((account, index) => (
                    <option key={account} value={index}>
                      Cuenta {index}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>A:</label>
                <select
                  value={transferTo}
                  onChange={(e) => setTransferTo(parseInt(e.target.value, 10))}
                  className="select"
                >
                  {accounts.map((account, index) => (
                    <option key={account} value={index}>
                      Cuenta {index}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Cantidad (ETH):</label>
                <input
                  type="number"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  placeholder="0.0"
                  step="0.001"
                  className="input"
                />
              </div>
              <button onClick={handleTransfer} className="btn btn-primary">
                Transferir
              </button>
            </div>
          </div>

          <div className="logs-section">
            <h3>📊 Logs</h3>
            <div className="logs">
              {logs.map((log) => (
                <div key={log.id} className={`log log-${log.type}`}>
                  <span className="log-time">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="log-message">{log.message}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="actions">
            <button onClick={resetWallet} className="btn btn-danger">
              🔄 Reset Wallet
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default App

