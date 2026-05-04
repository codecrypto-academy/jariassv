import {
  AnchorProvider,
  BN,
  BorshInstructionCoder,
  Program,
  type Idl,
  type Wallet,
} from '@coral-xyz/anchor'
import type { Subastas } from '../../target/types/subastas'
import bs58 from 'bs58'
import {
  Connection,
  Keypair,
  type ParsedTransactionWithMeta,
  PublicKey,
  type Transaction,
} from '@solana/web3.js'

export function subastaPda(programId: PublicKey, id: BN): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('subasta33'), id.toArrayLike(Buffer, 'le', 8)],
    programId,
  )[0]
}

export function pujaPda(
  programId: PublicKey,
  subastaPk: PublicKey,
  bidder: PublicKey,
  idPuja: BN,
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from('puja33'),
      subastaPk.toBuffer(),
      bidder.toBuffer(),
      idPuja.toArrayLike(Buffer, 'le', 8),
    ],
    programId,
  )[0]
}

export function estadoLabel(estado: BN | number | string): string {
  const n = BN.isBN(estado) ? estado.toNumber() : Number(estado)
  if (n === 0) return 'Creada (pendiente de iniciar)'
  if (n === 1) return 'En curso (acepta pujas)'
  if (n === 2) return 'Finalizada'
  return `Desconocido (${n})`
}

const noopWallet = {
  publicKey: Keypair.generate().publicKey,
  signTransaction: async (tx: Transaction) => tx,
  signAllTransactions: async (txs: Transaction[]) => txs,
} as Wallet

export function createReadOnlyProgram(
  connection: Connection,
  idl: Subastas,
): Program<Subastas> {
  const provider = new AnchorProvider(connection, noopWallet, {
    commitment: 'confirmed',
  })
  return new Program(idl, provider) as Program<Subastas>
}

export type PujaRow = {
  cuentaPda: string
  idPuja: string
  importeLamports: string
  ts: string
  postor: string
}

const PUJA_DATA_LEN = 64

/** Cuerpo Borsh: id(u64 LE), importe_puja(u64 LE), ts(u64 LE), pk(32) tras discriminador Anchor (8). */
export function decodePujaAccountRaw(
  raw: Uint8Array | Buffer,
  expectedDiscriminator?: Buffer,
): { idBn: BN; importePuja: BN; ts: BN; bidder: PublicKey } | null {
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
  if (buf.length < PUJA_DATA_LEN) return null
  if (
    expectedDiscriminator &&
    !buf.subarray(0, 8).equals(Buffer.from(expectedDiscriminator))
  ) {
    return null
  }
  const idBn = new BN(buf.subarray(8, 16), 'le')
  const importePuja = new BN(buf.subarray(16, 24), 'le')
  const ts = new BN(buf.subarray(24, 32), 'le')
  const bidder = new PublicKey(buf.subarray(32, 64))
  return { idBn, importePuja, ts, bidder }
}

function pujaRowsFromDecodedAccounts(
  programId: PublicKey,
  subastaPk: PublicKey,
  entries: { pubkey: PublicKey; data: Buffer }[],
  pujaDiscriminator: Buffer,
): PujaRow[] {
  const rows: PujaRow[] = []
  for (const { pubkey, data } of entries) {
    const dec = decodePujaAccountRaw(data, pujaDiscriminator)
    if (!dec) continue
    const expected = pujaPda(programId, subastaPk, dec.bidder, dec.idBn)
    if (!expected.equals(pubkey)) continue
    rows.push({
      cuentaPda: pubkey.toBase58(),
      idPuja: dec.idBn.toString(),
      importeLamports: dec.importePuja.toString(),
      ts: dec.ts.toString(),
      postor: dec.bidder.toBase58(),
    })
  }
  rows.sort((a, b) => Number(a.ts) - Number(b.ts))
  return rows
}

async function fetchPujasViaProgramAccounts(
  connection: Connection,
  programId: PublicKey,
  subastaPk: PublicKey,
  pujaDiscriminator: Buffer,
): Promise<PujaRow[]> {
  const baseFilter = [
    {
      memcmp: {
        offset: 0,
        bytes: bs58.encode(Buffer.from(pujaDiscriminator)),
      },
    },
  ] as const

  let res = await connection.getProgramAccounts(programId, {
    filters: [...baseFilter, { dataSize: PUJA_DATA_LEN }],
    commitment: 'confirmed',
  })

  if (res.length === 0) {
    res = await connection.getProgramAccounts(programId, {
      filters: [...baseFilter],
      commitment: 'confirmed',
    })
  }

  const entries = res.map(({ pubkey, account }) => ({
    pubkey,
    data: Buffer.from(account.data),
  }))
  const sized = entries.filter((e) => e.data.length === PUJA_DATA_LEN)
  return pujaRowsFromDecodedAccounts(
    programId,
    subastaPk,
    sized,
    pujaDiscriminator,
  )
}

/** Orden cuenta subasta · cuenta puja · … en la instrucción crear_puja (IDL Anchor). */
function collectPujaPkFromCrearPujaIx(
  ix: unknown,
  programId: PublicKey,
  ixCoder: BorshInstructionCoder,
): PublicKey | null {
  if (!ix || typeof ix !== 'object') return null
  const rec = ix as Record<string, unknown>
  if (!('programId' in rec)) return null
  const rawPid = rec.programId
  const pid =
    typeof rawPid === 'string'
      ? rawPid
      : (rawPid as PublicKey).toBase58()
  if (pid !== programId.toBase58()) return null
  if (typeof rec.data !== 'string') return null
  let buf: Buffer
  try {
    buf = Buffer.from(bs58.decode(rec.data))
  } catch {
    return null
  }
  const dec = ixCoder.decode(buf) as { name: string } | null
  if (!dec || (dec.name !== 'crear_puja' && dec.name !== 'crearPuja'))
    return null
  const accounts = rec.accounts as PublicKey[] | undefined
  if (!accounts?.[1]) return null
  return accounts[1]
}

function collectPujaKeysFromParsedTx(
  parsed: ParsedTransactionWithMeta,
  programId: PublicKey,
  ixCoder: BorshInstructionCoder,
): PublicKey[] {
  const out: PublicKey[] = []
  const msg = parsed.transaction?.message as
    | { instructions?: unknown[] }
    | undefined
  const top = msg?.instructions ?? []
  for (const ix of top) {
    const pk = collectPujaPkFromCrearPujaIx(ix, programId, ixCoder)
    if (pk) out.push(pk)
  }
  const inners = parsed.meta?.innerInstructions
  if (inners) {
    for (const group of inners) {
      for (const ix of group.instructions) {
        const pk = collectPujaPkFromCrearPujaIx(ix, programId, ixCoder)
        if (pk) out.push(pk)
      }
    }
  }
  return out
}

async function fetchPujasViaSubastaSignatures(
  connection: Connection,
  programId: PublicKey,
  subastaPk: PublicKey,
  pujaDiscriminator: Buffer,
  idl: Subastas,
): Promise<PujaRow[]> {
  const ixCoder = new BorshInstructionCoder(idl as Idl)
  const sigInfos = await connection.getSignaturesForAddress(subastaPk, {
    limit: 150,
  })
  const sigs = sigInfos.map((s) => s.signature)
  const seen = new Set<string>()

  const chunk = 25
  for (let i = 0; i < sigs.length; i += chunk) {
    const batch = sigs.slice(i, i + chunk)
    const parsedArr = await connection.getParsedTransactions(batch, {
      maxSupportedTransactionVersion: 0,
      commitment: 'confirmed',
    })
    for (const parsed of parsedArr) {
      if (!parsed?.meta || parsed.meta.err) continue
      for (const pk of collectPujaKeysFromParsedTx(
        parsed,
        programId,
        ixCoder,
      )) {
        seen.add(pk.toBase58())
      }
    }
  }

  const keys = [...seen].map((s) => new PublicKey(s))
  const entries: { pubkey: PublicKey; data: Buffer }[] = []
  for (let i = 0; i < keys.length; i += 100) {
    const slice = keys.slice(i, i + 100)
    const infos = await connection.getMultipleAccountsInfo(slice, 'confirmed')
    for (let j = 0; j < slice.length; j++) {
      const info = infos[j]
      if (!info || !info.owner.equals(programId)) continue
      const data = Buffer.from(info.data)
      if (data.length !== PUJA_DATA_LEN) continue
      entries.push({ pubkey: slice[j], data })
    }
  }

  return pujaRowsFromDecodedAccounts(
    programId,
    subastaPk,
    entries,
    pujaDiscriminator,
  )
}

export async function fetchPujasForSubasta(
  connection: Connection,
  programId: PublicKey,
  subastaPk: PublicKey,
  pujaDiscriminator: Buffer,
  idl: Subastas,
): Promise<PujaRow[]> {
  const fromGpa = await fetchPujasViaProgramAccounts(
    connection,
    programId,
    subastaPk,
    pujaDiscriminator,
  )
  if (fromGpa.length > 0) return fromGpa

  return fetchPujasViaSubastaSignatures(
    connection,
    programId,
    subastaPk,
    pujaDiscriminator,
    idl,
  )
}

export function txExplorerUrl(endpoint: string, sig: string): string {
  const enc = encodeURIComponent(endpoint)
  if (endpoint.includes('127.0.0.1') || endpoint.includes('localhost')) {
    return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${enc}`
  }
  if (endpoint.includes('devnet')) {
    return `https://explorer.solana.com/tx/${sig}?cluster=devnet`
  }
  return `https://explorer.solana.com/tx/${sig}`
}

export type TxLine = {
  signature: string
  blockTime: number | null | undefined
  summaries: string[]
}

export async function loadTxDetailsForSubasta(
  connection: Connection,
  programId: PublicKey,
  idl: Subastas,
  subastaPk: PublicKey,
  limit: number,
): Promise<TxLine[]> {
  const sigs = await connection.getSignaturesForAddress(subastaPk, { limit })
  const ixCoder = new BorshInstructionCoder(idl as Idl)
  const lines: TxLine[] = []

  for (const s of sigs) {
    const parsed = await connection.getParsedTransaction(s.signature, {
      maxSupportedTransactionVersion: 0,
      commitment: 'confirmed',
    })
    const summaries = extractIxSummaries(parsed, programId, ixCoder)
    lines.push({
      signature: s.signature,
      blockTime: s.blockTime,
      summaries,
    })
  }
  return lines
}

function extractIxSummaries(
  parsed: ParsedTransactionWithMeta | null,
  programId: PublicKey,
  ixCoder: BorshInstructionCoder,
): string[] {
  if (!parsed?.transaction?.message) return []
  const msg = parsed.transaction.message
  const ixs = 'instructions' in msg ? msg.instructions : []
  const want = programId.toBase58()
  const out: string[] = []

  for (const ix of ixs) {
    if (!('programId' in ix)) continue
    const pid =
      typeof ix.programId === 'string'
        ? ix.programId
        : (ix.programId as PublicKey).toBase58()
    if (pid !== want) continue
    if (!('data' in ix) || typeof ix.data !== 'string') continue
    let buf: Buffer
    try {
      buf = Buffer.from(bs58.decode(ix.data))
    } catch {
      continue
    }
    const dec = ixCoder.decode(buf)
    if (!dec) continue
    out.push(formatDecodedIx(dec as { name: string; data: object }))
  }
  return out
}

function formatDecodedIx(dec: { name: string; data: object }): string {
  const d = dec.data as Record<string, unknown>
  switch (dec.name) {
    case 'crearSubasta':
    case 'crear_subasta':
      return `crear_subasta · id=${d.id} · min=${d.importeMinimo ?? d.importe_minimo} · inicio=${d.fechaInicio ?? d.fecha_inicio} · fin=${d.fechaFin ?? d.fecha_fin} · "${d.nombre}"`
    case 'iniciarSubasta':
    case 'iniciar_subasta':
      return `iniciar_subasta · id=${d.id}`
    case 'crearPuja':
    case 'crear_puja':
      return `crear_puja · subasta=${d.idSubasta ?? d.id_subasta} · pujaId=${d.idPuja ?? d.id_puja} · importe=${d.importePuja ?? d.importe_puja} · ts=${d.ts}`
    case 'finalizarSubasta':
    case 'finalizar_subasta':
      return `finalizar_subasta · id=${d.id} · ts=${d.ts}`
    default:
      return `${dec.name} · ${JSON.stringify(d)}`
  }
}

export function getDiscriminator(idl: Subastas, accountName: string): Buffer {
  const acc = idl.accounts?.find(
    (a) => a.name.toLowerCase() === accountName.toLowerCase(),
  )
  if (!acc?.discriminator?.length) {
    throw new Error(`No discriminator for account ${accountName}`)
  }
  return Buffer.from(acc.discriminator)
}
