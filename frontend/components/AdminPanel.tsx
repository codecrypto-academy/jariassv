'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { useProgram } from '@/lib/anchor';
import { getMarketAddress, getVaultAddress } from '@/lib/utils';
import {
  getAssociatedTokenAddress,
  getAccount,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import { useConnection } from '@solana/wallet-adapter-react';
import toast from 'react-hot-toast';
import { BN } from '@coral-xyz/anchor';

export default function AdminPanel() {
  const { publicKey } = useWallet();
  const { connection } = useConnection();
  const program = useProgram();

  const [tokenMintA, setTokenMintA] = useState('');
  const [tokenMintB, setTokenMintB] = useState('');
  const [marketInfo, setMarketInfo] = useState<any>(null);
  const [vaultBalanceA, setVaultBalanceA] = useState(0);
  const [vaultBalanceB, setVaultBalanceB] = useState(0);
  const [newPrice, setNewPrice] = useState('');
  const [newFeeRate, setNewFeeRate] = useState('');
  const [addLiquidityA, setAddLiquidityA] = useState('');
  const [addLiquidityB, setAddLiquidityB] = useState('');
  const [removeLiquidityA, setRemoveLiquidityA] = useState('');
  const [removeLiquidityB, setRemoveLiquidityB] = useState('');

  useEffect(() => {
    if (tokenMintA && tokenMintB && program) {
      loadMarketData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenMintA, tokenMintB, program]);

  const loadMarketData = async () => {
    try {
      const [market] = getMarketAddress(
        new PublicKey(tokenMintA),
        new PublicKey(tokenMintB)
      );
      const marketAccount = await program!.account.marketAccount.fetch(market);
      setMarketInfo(marketAccount);

      const [vaultA] = getVaultAddress(market, true);
      const [vaultB] = getVaultAddress(market, false);

      try {
        const vaultAAccount = await getAccount(connection, vaultA);
        setVaultBalanceA(Number(vaultAAccount.amount));
      } catch {
        setVaultBalanceA(0);
      }

      try {
        const vaultBAccount = await getAccount(connection, vaultB);
        setVaultBalanceB(Number(vaultBAccount.amount));
      } catch {
        setVaultBalanceB(0);
      }
    } catch (error) {
      console.error('Error loading market:', error);
      toast.error('Mercado no encontrado');
      setMarketInfo(null);
    }
  };

  const handleSetPrice = async () => {
    if (!program || !newPrice) return;

    try {
      const mintA = new PublicKey(tokenMintA);
      const mintB = new PublicKey(tokenMintB);
      const [market] = getMarketAddress(mintA, mintB);
      const priceBN = new BN(parseFloat(newPrice) * 1_000_000);

      await program.methods
        .setPrice(priceBN)
        .accounts({
          market,
          tokenMintA: mintA,
          tokenMintB: mintB,
          authority: publicKey!,
        })
        .rpc();

      toast.success('Precio actualizado');
      setNewPrice('');
      await loadMarketData();
    } catch (error: any) {
      toast.error(error.message || 'Error al actualizar precio');
    }
  };

  const handleSetFeeRate = async () => {
    if (!program || !newFeeRate) return;

    try {
      const mintA = new PublicKey(tokenMintA);
      const mintB = new PublicKey(tokenMintB);
      const [market] = getMarketAddress(mintA, mintB);
      const feeRate = parseInt(newFeeRate);

      await program.methods
        .setFeeRate(feeRate)
        .accounts({
          market,
          tokenMintA: mintA,
          tokenMintB: mintB,
          authority: publicKey!,
        })
        .rpc();

      toast.success('Fee rate actualizado');
      setNewFeeRate('');
      await loadMarketData();
    } catch (error: any) {
      toast.error(error.message || 'Error al actualizar fee rate');
    }
  };

  const handlePause = async (paused: boolean) => {
    if (!program) return;

    try {
      const mintA = new PublicKey(tokenMintA);
      const mintB = new PublicKey(tokenMintB);
      const [market] = getMarketAddress(mintA, mintB);

      await program.methods
        .setPaused(paused)
        .accounts({
          market,
          tokenMintA: mintA,
          tokenMintB: mintB,
          authority: publicKey!,
        })
        .rpc();

      toast.success(`Mercado ${paused ? 'pausado' : 'activado'}`);
      await loadMarketData();
    } catch (error: any) {
      toast.error(error.message || 'Error al cambiar estado');
    }
  };

  const handleAddLiquidity = async () => {
    if (!program || !publicKey || (!addLiquidityA && !addLiquidityB)) return;

    try {
      const mintA = new PublicKey(tokenMintA);
      const mintB = new PublicKey(tokenMintB);
      const [market] = getMarketAddress(mintA, mintB);
      const [vaultA] = getVaultAddress(market, true);
      const [vaultB] = getVaultAddress(market, false);

      const authorityTokenA = await getAssociatedTokenAddress(mintA, publicKey);
      const authorityTokenB = await getAssociatedTokenAddress(mintB, publicKey);

      const amountA = addLiquidityA
        ? new BN(parseFloat(addLiquidityA) * Math.pow(10, marketInfo.decimalsA))
        : new BN(0);
      const amountB = addLiquidityB
        ? new BN(parseFloat(addLiquidityB) * Math.pow(10, marketInfo.decimalsB))
        : new BN(0);

      await program.methods
        .addLiquidity(amountA, amountB)
        .accounts({
          tokenMintA: mintA,
          tokenMintB: mintB,
          market,
          vaultA,
          vaultB,
          authorityTokenA,
          authorityTokenB,
          authority: publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      toast.success('Liquidez agregada');
      setAddLiquidityA('');
      setAddLiquidityB('');
      await loadMarketData();
    } catch (error: any) {
      console.error('Add liquidity error:', error);
      toast.error(error.message || 'Error al agregar liquidez');
    }
  };

  const handleRemoveLiquidity = async () => {
    if (!program || !publicKey || (!removeLiquidityA && !removeLiquidityB)) return;

    try {
      const mintA = new PublicKey(tokenMintA);
      const mintB = new PublicKey(tokenMintB);
      const [market] = getMarketAddress(mintA, mintB);
      const [vaultA] = getVaultAddress(market, true);
      const [vaultB] = getVaultAddress(market, false);

      const authorityTokenA = await getAssociatedTokenAddress(mintA, publicKey);
      const authorityTokenB = await getAssociatedTokenAddress(mintB, publicKey);

      const amountA = removeLiquidityA
        ? new BN(parseFloat(removeLiquidityA) * Math.pow(10, marketInfo.decimalsA))
        : new BN(0);
      const amountB = removeLiquidityB
        ? new BN(parseFloat(removeLiquidityB) * Math.pow(10, marketInfo.decimalsB))
        : new BN(0);

      await program.methods
        .removeLiquidity(amountA, amountB)
        .accounts({
          tokenMintA: mintA,
          tokenMintB: mintB,
          market,
          vaultA,
          vaultB,
          authorityTokenA,
          authorityTokenB,
          authority: publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      toast.success('Liquidez removida');
      setRemoveLiquidityA('');
      setRemoveLiquidityB('');
      await loadMarketData();
    } catch (error: any) {
      console.error('Remove liquidity error:', error);
      toast.error(error.message || 'Error al remover liquidez');
    }
  };

  if (!marketInfo) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8">
          <h2 className="text-2xl font-bold text-white mb-6">Administración</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-gray-300 mb-2">Token Mint A</label>
              <input
                type="text"
                value={tokenMintA}
                onChange={(e) => setTokenMintA(e.target.value)}
                placeholder="Dirección del token A"
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-gray-300 mb-2">Token Mint B</label>
              <input
                type="text"
                value={tokenMintB}
                onChange={(e) => setTokenMintB(e.target.value)}
                placeholder="Dirección del token B"
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white"
              />
            </div>
            <button
              onClick={loadMarketData}
              className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-lg"
            >
              Cargar Mercado
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 shadow-2xl">
        <h2 className="text-2xl font-bold text-white mb-6">Panel de Administración</h2>

        {/* Market Status */}
        <div className="mb-8 p-4 bg-white/5 rounded-lg">
          <h3 className="text-lg font-semibold text-white mb-4">Estado del Mercado</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-400">Precio:</span>
              <span className="text-white ml-2">
                {(Number(marketInfo.price) / 1_000_000).toFixed(6)}
              </span>
            </div>
            <div>
              <span className="text-gray-400">Fee Rate:</span>
              <span className="text-white ml-2">
                {(marketInfo.feeRate / 100).toFixed(2)}%
              </span>
            </div>
            <div>
              <span className="text-gray-400">Vault A Balance:</span>
              <span className="text-white ml-2">
                {(vaultBalanceA / Math.pow(10, marketInfo.decimalsA)).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-gray-400">Vault B Balance:</span>
              <span className="text-white ml-2">
                {(vaultBalanceB / Math.pow(10, marketInfo.decimalsB)).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-gray-400">Total Swaps:</span>
              <span className="text-white ml-2">{marketInfo.totalSwaps.toString()}</span>
            </div>
            <div>
              <span className="text-gray-400">Estado:</span>
              <span className={`ml-2 ${marketInfo.isPaused ? 'text-red-400' : 'text-green-400'}`}>
                {marketInfo.isPaused ? 'Pausado' : 'Activo'}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Set Price */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Actualizar Precio</h3>
            <div className="flex gap-2">
              <input
                type="number"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                placeholder="Nuevo precio"
                step="0.000001"
                className="flex-1 px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white"
              />
              <button
                onClick={handleSetPrice}
                className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg"
              >
                Actualizar
              </button>
            </div>
          </div>

          {/* Set Fee Rate */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Actualizar Fee Rate (basis points)</h3>
            <div className="flex gap-2">
              <input
                type="number"
                value={newFeeRate}
                onChange={(e) => setNewFeeRate(e.target.value)}
                placeholder="Fee rate (ej: 30 = 0.3%)"
                className="flex-1 px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white"
              />
              <button
                onClick={handleSetFeeRate}
                className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg"
              >
                Actualizar
              </button>
            </div>
          </div>

          {/* Pause/Unpause */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Control de Mercado</h3>
            <div className="flex gap-2">
              <button
                onClick={() => handlePause(true)}
                disabled={marketInfo.isPaused}
                className="flex-1 px-6 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white rounded-lg"
              >
                Pausar
              </button>
              <button
                onClick={() => handlePause(false)}
                disabled={!marketInfo.isPaused}
                className="flex-1 px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded-lg"
              >
                Activar
              </button>
            </div>
          </div>

          {/* Add Liquidity */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Agregar Liquidez</h3>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <input
                type="number"
                value={addLiquidityA}
                onChange={(e) => setAddLiquidityA(e.target.value)}
                placeholder="Cantidad Token A"
                className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white"
              />
              <input
                type="number"
                value={addLiquidityB}
                onChange={(e) => setAddLiquidityB(e.target.value)}
                placeholder="Cantidad Token B"
                className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white"
              />
            </div>
            <button
              onClick={handleAddLiquidity}
              className="w-full py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg"
            >
              Agregar Liquidez
            </button>
          </div>

          {/* Remove Liquidity */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Remover Liquidez</h3>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <input
                type="number"
                value={removeLiquidityA}
                onChange={(e) => setRemoveLiquidityA(e.target.value)}
                placeholder="Cantidad Token A"
                className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white"
              />
              <input
                type="number"
                value={removeLiquidityB}
                onChange={(e) => setRemoveLiquidityB(e.target.value)}
                placeholder="Cantidad Token B"
                className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white"
              />
            </div>
            <button
              onClick={handleRemoveLiquidity}
              className="w-full py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg"
            >
              Remover Liquidez
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
