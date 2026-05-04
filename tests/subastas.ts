import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { assert } from "chai";
import { Subastas } from "../target/types/subastas";

describe("subastas", () => {
  anchor.setProvider(anchor.AnchorProvider.env());
  const program = anchor.workspace.subastas as Program<Subastas>;
  const provider = anchor.getProvider();

  const random = BigInt(Math.floor(Math.random() * 1_000_000_000));

  const subastaPda = PublicKey.findProgramAddressSync(
    [
      Buffer.from("subasta33"),
      Buffer.from(new anchor.BN(random).toArray("le", 8)),
    ],
    program.programId
  )[0];

  it("crear subasta", async () => {
    const now = Math.floor(Date.now() / 1000);
    const tx = await program.methods
      .crearSubasta(
        new anchor.BN(random.toString()),
        "Subasta 1",
        "Descripción de la subasta 1",
        new anchor.BN(100),
        new anchor.BN(now),
        new anchor.BN(now + 60)
      )
      .accountsStrict({
        subasta: subastaPda,
        user: provider.wallet.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    assert.ok(tx);

    const cuenta = await program.account.subasta.fetch(subastaPda);
    assert.equal(cuenta.estado.toNumber(), 0);
    assert.equal(cuenta.nombre, "Subasta 1");
  });

  it("iniciar subasta", async () => {
    const tx = await program.methods
      .iniciarSubasta(new anchor.BN(random.toString()))
      .accountsStrict({
        subasta: subastaPda,
        user: provider.wallet.publicKey,
      })
      .rpc();

    assert.ok(tx);
    const cuenta = await program.account.subasta.fetch(subastaPda);
    assert.equal(cuenta.estado.toNumber(), 1);
  });

  it("iniciar subasta de nuevo debe fallar", async () => {
    try {
      await program.methods
        .iniciarSubasta(new anchor.BN(random.toString()))
        .accountsStrict({
          subasta: subastaPda,
          user: provider.wallet.publicKey,
        })
        .rpc();
      assert.fail("debía fallar");
    } catch (e) {
      assert.ok(e);
    }
  });

  it("crear puja", async () => {
    const idPuja = BigInt(1);
    const pujaPda = PublicKey.findProgramAddressSync(
      [
        Buffer.from("puja33"),
        subastaPda.toBuffer(),
        provider.wallet.publicKey.toBuffer(),
        Buffer.from(new anchor.BN(idPuja.toString()).toArray("le", 8)),
      ],
      program.programId
    )[0];

    const now = Math.floor(Date.now() / 1000);
    const subasta = await program.account.subasta.fetch(subastaPda);

    const tx = await program.methods
      .crearPuja(
        new anchor.BN(random.toString()),
        new anchor.BN(idPuja.toString()),
        new anchor.BN(150),
        new anchor.BN(now)
      )
      .accountsStrict({
        subasta: subastaPda,
        puja: pujaPda,
        user: provider.wallet.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    assert.ok(tx);
    const s = await program.account.subasta.fetch(subastaPda);
    assert.equal(s.importeGanador.toNumber(), 150);
    assert.ok(s.ganador.equals(provider.wallet.publicKey));
  });

  it("finalizar subasta", async () => {
    const subasta = await program.account.subasta.fetch(subastaPda);
    const tsFin = subasta.fechaFin.toNumber();

    const tx = await program.methods
      .finalizarSubasta(new anchor.BN(random.toString()), new anchor.BN(tsFin))
      .accountsStrict({
        subasta: subastaPda,
        user: provider.wallet.publicKey,
      })
      .rpc();

    assert.ok(tx);
    const cuenta = await program.account.subasta.fetch(subastaPda);
    assert.equal(cuenta.estado.toNumber(), 2);
  });
});
