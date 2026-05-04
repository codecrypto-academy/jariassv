'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import {
  getAssociatedTokenAddress,
  getAccount,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import { useProgram } from '@/lib/anchor';
import {
  getMarketAddress,
  getVaultAddress,
  formatTokenAmount,
  parseTokenAmount,
  calculateSwapOutput,
} from '@/lib/utils';
import toast from 'react-hot-toast';
import { BN } from '@coral-xyz/anchor';

export default function SwapInterface() {
  const { publicKey } = useWallet();
  const { connection } = useConnection();
  const program = useProgram();

  const [tokenMintA, setTokenMintA] = useState('');
  const [tokenMintB, setTokenMintB] = useState('');
  const [amountIn, setAmountIn] = useState('');
  const [amountOut, setAmountOut] = useState('');
  const [slippage, setSlippage] = useState('1');
  const [direction, setDirection] = useState<'AtoB' | 'BtoA'>('AtoB');
  const [marketInfo, setMarketInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [userBalanceA, setUserBalanceA] = useState(0);
  const [userBalanceB, setUserBalanceB] = useState(0);

  useEffect(() => {
    if (tokenMintA && tokenMintB && program) {
      loadMarketInfo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenMintA, tokenMintB, program]);

  useEffect(() => {
    if (publicKey && tokenMintA && tokenMintB) {
      loadUserBalances();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey, tokenMintA, tokenMintB]);

  useEffect(() => {
    if (amountIn && marketInfo) {
      computeOutput();
    } else {
      setAmountOut('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountIn, direction, marketInfo, slippage]);

  const loadMarketInfo = async () => {
    try {
      const [market] = getMarketAddress(
        new PublicKey(tokenMintA),
        new PublicKey(tokenMintB)
      );
      const marketAccount = await program!.account.marketAccount.fetch(market);
      setMarketInfo(marketAccount);
    } catch (error) {
      console.error('Error loading market:', error);
      setMarketInfo(null);
    }
  };

  const loadUserBalances = async () => {
    if (!publicKey) return;

    try {
      const mintAPubkey = new PublicKey(tokenMintA);
      const mintBPubkey = new PublicKey(tokenMintB);

      const tokenAAccount = await getAssociatedTokenAddress(mintAPubkey, publicKey);
      const tokenBAccount = await getAssociatedTokenAddress(mintBPubkey, publicKey);

      try {
        const accountA = await getAccount(connection, tokenAAccount);
        setUserBalanceA(Number(accountA.amount));
      } catch {
        setUserBalanceA(0);
      }

      try {
        const accountB = await getAccount(connection, tokenBAccount);
        setUserBalanceB(Number(accountB.amount));
      } catch {
        setUserBalanceB(0);
      }
    } catch (error) {
      console.error('Error loading balances:', error);
    }
  };

  const computeOutput = () => {
    if (!amountIn || !marketInfo) return;

    try {
      const aToB = direction === 'AtoB';
      const inputDecimals = aToB ? marketInfo.decimalsA : marketInfo.decimalsB;
      const outputDecimals = aToB ? marketInfo.decimalsB : marketInfo.decimalsA;

      const amountInRaw = BigInt(parseTokenAmount(amountIn, inputDecimals));
      const price = BigInt(marketInfo.price.toString());
      const feeRate = Number(marketInfo.feeRate);

      const result = calculateSwapOutput(
        amountInRaw,
        price,
        feeRate,
        marketInfo.decimalsA,
        marketInfo.decimalsB,
        aToB
      );

      setAmountOut(formatTokenAmount(Number(result), outputDecimals));
    } catch (error) {
      console.error('Error calculating output:', error);
      setAmountOut('0');
    }
  };

  const handleSwap = async () => {
    if (!program || !publicKey || !marketInfo || !amountIn || !amountOut) {
      toast.error('Completa todos los campos');
      return;
    }

    setLoading(true);
    try {
      const mintA = new PublicKey(tokenMintA);
      const mintB = new PublicKey(tokenMintB);
      const [market] = getMarketAddress(mintA, mintB);
      const [vaultA] = getVaultAddress(market, true);
      const [vaultB] = getVaultAddress(market, false);

      const userTokenA = await getAssociatedTokenAddress(mintA, publicKey);
      const userTokenB = await getAssociatedTokenAddress(mintB, publicKey);

      const aToB = direction === 'AtoB';
      const inputDecimals = aToB ? marketInfo.decimalsA : marketInfo.decimalsB;
      const outputDecimals = aToB ? marketInfo.decimalsB : marketInfo.decimalsA;

      const amountInBN = new BN(parseTokenAmount(amountIn, inputDecimals));
      const slippageAmount = parseFloat(amountOut) * (1 - parseFloat(slippage) / 100);
      const minimumAmountOutBN = new BN(
        parseTokenAmount(slippageAmount.toString(), outputDecimals)
      );

      const tx = await program.methods
        .swap(amountInBN, minimumAmountOutBN, aToB)
        .accounts({
          market,
          tokenMintA: mintA,
          tokenMintB: mintB,
          vaultA,
          vaultB,
          userTokenA,
          userTokenB,
          user: publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      toast.success('Intercambio exitoso!');
      console.log('Transaction:', tx);

      await loadUserBalances();
      await loadMarketInfo();
      setAmountIn('');
      setAmountOut('');
    } catch (error: any) {
      console.error('Swap error:', error);
      toast.error(error.message || 'Error al realizar el intercambio');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 shadow-2xl">
        <h2 className="text-2xl font-bold text-white mb-6">Intercambiar Tokens</h2>

        {marketInfo && (
          <div className="mb-6 p-4 bg-white/5 rounded-lg">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-400">Precio:</span>
                <span className="text-white ml-2">
                  {(Number(marketInfo.price) / 1_000_000).toFixed(6)}
                </span>
              </div>
              <div>
                <span className="text-gray-400">Fee:</span>
                <span className="text-white ml-2">
                  {(marketInfo.feeRate / 100).toFixed(2)}%
                </span>
              </div>
              <div>
                <span className="text-gray-400">Estado:</span>
                <span className={`ml-2 ${marketInfo.isPaused ? 'text-red-400' : 'text-green-400'}`}>
                  {marketInfo.isPaused ? 'Pausado' : 'Activo'}
                </span>
              </div>
              <div>
                <span className="text-gray-400">Swaps Totales:</span>
                <span className="text-white ml-2">{marketInfo.totalSwaps.toString()}</span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-gray-300 mb-2">Token Mint A</label>
            <input
              type="text"
              value={tokenMintA}
              onChange={(e) => setTokenMintA(e.target.value)}
              placeholder="Dirección del token A"
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-gray-300 mb-2">Token Mint B</label>
            <input
              type="text"
              value={tokenMintB}
              onChange={(e) => setTokenMintB(e.target.value)}
              placeholder="Dirección del token B"
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => setDirection('AtoB')}
              className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
                direction === 'AtoB'
                  ? 'bg-primary-600 text-white'
                  : 'bg-white/10 text-gray-300'
              }`}
            >
              A → B
            </button>
            <button
              onClick={() => setDirection('BtoA')}
              className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
                direction === 'BtoA'
                  ? 'bg-primary-600 text-white'
                  : 'bg-white/10 text-gray-300'
              }`}
            >
              B → A
            </button>
          </div>

          <div>
            <div className="flex justify-between mb-2">
              <label className="text-gray-300">
                Cantidad {direction === 'AtoB' ? 'A' : 'B'}
              </label>
              <span className="text-gray-400 text-sm">
                Balance:{' '}
                {formatTokenAmount(
                  direction === 'AtoB' ? userBalanceA : userBalanceB,
                  direction === 'AtoB'
                    ? (marketInfo?.decimalsA || 9)
                    : (marketInfo?.decimalsB || 9)
                )}
              </span>
            </div>
            <input
              type="number"
              value={amountIn}
              onChange={(e) => setAmountIn(e.target.value)}
              placeholder="0.0"
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-gray-300 mb-2">
              Recibirás {direction === 'AtoB' ? 'B' : 'A'}
            </label>
            <div className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white">
              {amountOut || '0.0'}
            </div>
          </div>

          <div>
            <label className="block text-gray-300 mb-2">
              Slippage Tolerance (%)
            </label>
            <input
              type="number"
              value={slippage}
              onChange={(e) => setSlippage(e.target.value)}
              placeholder="1"
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <button
            onClick={handleSwap}
            disabled={loading || !marketInfo || marketInfo.isPaused}
            className="w-full py-4 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors"
          >
            {loading ? 'Procesando...' : 'Intercambiar'}
          </button>
        </div>
      </div>
    </div>
  );
}
