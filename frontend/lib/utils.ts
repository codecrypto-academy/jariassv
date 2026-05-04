import { PublicKey } from '@solana/web3.js';
import { PROGRAM_ID } from './anchor';

export function getMarketAddress(
  tokenMintA: PublicKey,
  tokenMintB: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from('market'),
      tokenMintA.toBuffer(),
      tokenMintB.toBuffer(),
    ],
    PROGRAM_ID
  );
}

export function getVaultAddress(
  market: PublicKey,
  isVaultA: boolean
): [PublicKey, number] {
  const seed = isVaultA ? 'vault_a' : 'vault_b';
  return PublicKey.findProgramAddressSync(
    [Buffer.from(seed), market.toBuffer()],
    PROGRAM_ID
  );
}

export function formatTokenAmount(amount: number, decimals: number): string {
  return (amount / Math.pow(10, decimals)).toFixed(decimals);
}

export function parseTokenAmount(amount: string, decimals: number): number {
  return Math.floor(parseFloat(amount) * Math.pow(10, decimals));
}

const PRICE_DECIMAL_FACTOR = BigInt(1_000_000);

export function calculateSwapOutput(
  amountIn: bigint,
  price: bigint,
  feeRate: number,
  decimalsA: number,
  decimalsB: number,
  aToB: boolean
): bigint {
  const feeAmount = (amountIn * BigInt(feeRate)) / BigInt(10_000);
  const amountAfterFee = amountIn - feeAmount;

  if (aToB) {
    const numerator =
      amountAfterFee * price * BigInt(10 ** decimalsB);
    const denominator =
      PRICE_DECIMAL_FACTOR * BigInt(10 ** decimalsA);
    return numerator / denominator;
  } else {
    const numerator =
      amountAfterFee * PRICE_DECIMAL_FACTOR * BigInt(10 ** decimalsA);
    const denominator =
      price * BigInt(10 ** decimalsB);
    if (denominator === BigInt(0)) return BigInt(0);
    return numerator / denominator;
  }
}
