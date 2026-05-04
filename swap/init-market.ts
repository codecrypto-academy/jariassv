import * as anchor from "@coral-xyz/anchor";
import { PublicKey, Keypair } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const TOKEN_A_MINT = process.env.MINT_A;
  const TOKEN_B_MINT = process.env.MINT_B;
  const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8899";

  if (!TOKEN_A_MINT || !TOKEN_B_MINT) {
    console.error("Error: MINT_A y MINT_B deben estar definidos como variables de entorno");
    process.exit(1);
  }

  const mintA = new PublicKey(TOKEN_A_MINT);
  const mintB = new PublicKey(TOKEN_B_MINT);
  const price = new anchor.BN(1_000_000);
  const feeRate = 30;
  const decimalsA = 9;
  const decimalsB = 9;

  const connection = new anchor.web3.Connection(RPC_URL, "confirmed");

  const home = process.env.HOME || "~";
  const keypairData = JSON.parse(
    fs.readFileSync(path.join(home, ".config/solana/id.json"), "utf-8")
  );
  const wallet = Keypair.fromSecretKey(Uint8Array.from(keypairData));

  const idlPath = path.join(__dirname, "..", "frontend", "idl", "solana_swap.json");
  const idl = JSON.parse(fs.readFileSync(idlPath, "utf-8"));

  const provider = new anchor.AnchorProvider(
    connection,
    new anchor.Wallet(wallet),
    { commitment: "confirmed" }
  );
  const program = new anchor.Program(idl as any, provider);

  console.log("Program ID:", program.programId.toBase58());
  console.log("Authority:", wallet.publicKey.toBase58());
  console.log("Token A Mint:", mintA.toBase58());
  console.log("Token B Mint:", mintB.toBase58());
  console.log("RPC:", RPC_URL);

  const [market, bump] = PublicKey.findProgramAddressSync(
    [Buffer.from("market"), mintA.toBuffer(), mintB.toBuffer()],
    program.programId
  );

  const [vaultA] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault_a"), market.toBuffer()],
    program.programId
  );

  const [vaultB] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault_b"), market.toBuffer()],
    program.programId
  );

  console.log("");
  console.log("Market PDA:", market.toBase58());
  console.log("Vault A:", vaultA.toBase58());
  console.log("Vault B:", vaultB.toBase58());
  console.log("Bump:", bump);
  console.log("");

  console.log("Inicializando mercado...");
  const tx = await program.methods
    .initializeMarket(price, feeRate, decimalsA, decimalsB, bump)
    .accounts({
      market,
      tokenMintA: mintA,
      tokenMintB: mintB,
      vaultA,
      vaultB,
      authority: wallet.publicKey,
      systemProgram: anchor.web3.SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .signers([wallet])
    .rpc();

  console.log("Mercado inicializado!");
  console.log("Transaction:", tx);
  console.log("");
  console.log("MARKET=" + market.toBase58());
  console.log("VAULT_A=" + vaultA.toBase58());
  console.log("VAULT_B=" + vaultB.toBase58());
}

main().catch((err) => {
  console.error("Error:", err.message || err);
  process.exit(1);
});
