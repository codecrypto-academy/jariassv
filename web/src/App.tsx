import { AnchorProvider, BN, Program } from '@coral-xyz/anchor'
import type { Subastas } from '../../target/types/subastas'
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom'
import {
  ConnectionProvider,
  useAnchorWallet,
  useConnection,
  useWallet,
  WalletProvider,
} from '@solana/wallet-adapter-react'
import {
  WalletModalProvider,
  WalletMultiButton,
} from '@solana/wallet-adapter-react-ui'
import { clusterApiUrl, PublicKey } from '@solana/web3.js'
import { useCallback, useEffect, useMemo, useState } from 'react'
import idlJson from './idl/subastas.json'
import {
  createReadOnlyProgram,
  estadoLabel,
  fetchPujasForSubasta,
  getDiscriminator,
  loadTxDetailsForSubasta,
  subastaPda,
  txExplorerUrl,
  type PujaRow,
  type TxLine,
} from './chain'
import '@solana/wallet-adapter-react-ui/styles.css'

const PROGRAM_ID = new PublicKey((idlJson as { address: string }).address)
const idl = idlJson as Subastas

const ENDPOINT_OPTIONS = [
  { label: 'Localhost (8899)', value: 'http://127.0.0.1:8899' },
  { label: 'Devnet', value: clusterApiUrl('devnet') },
  { label: 'Mainnet-beta', value: clusterApiUrl('mainnet-beta') },
] as const

type ActivityEntry = {
  id: string
  at: number
  kind: 'ok' | 'err' | 'info'
  title: string
  detail?: string
  signature?: string
}

type AuctionRow = {
  pda: string
  id: string
  nombre: string
  descripcion: string
  estadoRaw: number
  estadoTxt: string
  importeGanador: string
  importeMinimo: string
  fechaInicio: string
  fechaFin: string
  creador: string
}

function pujaAdvice(
  estadoRaw: number,
  fechaFinSec: bigint,
  walletConnected: boolean,
): { canTry: boolean; title: string; lines: string[] } {
  const now = BigInt(Math.floor(Date.now() / 1000))
  const closed = now >= fechaFinSec

  if (estadoRaw === 2) {
    return {
      canTry: false,
      title: 'Puja cerrada',
      lines: ['La subasta ya fue finalizada on-chain.', 'No puedes enviar nuevas pujas.'],
    }
  }
  if (estadoRaw === 0) {
    return {
      canTry: false,
      title: 'Aún no acepta pujas',
      lines: [
        'Está en estado “creada”.',
        'Hace falta que alguien ejecute iniciar_subasta antes de poder pujar.',
      ],
    }
  }
  if (estadoRaw === 1) {
    if (closed) {
      return {
        canTry: false,
        title: 'Fuera de plazo',
        lines: [
          'La fecha de fin ya pasó según tu reloj local.',
          'El programa comparará también el campo ts que envíes.',
        ],
      }
    }
    return {
      canTry: true,
      title: 'Puedes pujar',
      lines: [
        'Estado: en curso y plazo abierto.',
        walletConnected
          ? 'Phantom conectado: en el panel de abajo solo indica el monto.'
          : 'Conecta Phantom para firmar tu puja.',
        'La app usa un idPuja único por envío.',
      ],
    }
  }
  return {
    canTry: false,
    title: 'Estado desconocido',
    lines: [`estado=${estadoRaw}`],
  }
}

function badgeTone(estadoTxt: string): string {
  if (estadoTxt.includes('Finalizada')) return 'estado-2'
  if (estadoTxt.includes('curso')) return 'estado-1'
  return 'estado-0'
}

/** idPuja u64 aleatorio único por transacción (semilla de la cuenta Puja). */
function randomPujaIdBn(): BN {
  const buf = new Uint8Array(8)
  crypto.getRandomValues(buf)
  const v = new DataView(buf.buffer, buf.byteOffset, 8)
  return new BN(v.getBigUint64(0, true).toString())
}

function puedeFinalizarAhora(row: AuctionRow): boolean {
  const now = BigInt(Math.floor(Date.now() / 1000))
  const fin = BigInt(row.fechaFin)
  return row.estadoRaw === 1 && now >= fin
}

function useActivityLog() {
  const [items, setItems] = useState<ActivityEntry[]>([])

  const push = useCallback((e: Omit<ActivityEntry, 'id' | 'at'>) => {
    const entry: ActivityEntry = {
      ...e,
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      at: Date.now(),
    }
    setItems((prev) => [entry, ...prev].slice(0, 150))
  }, [])

  const clear = useCallback(() => setItems([]), [])

  return { items, push, clear }
}

function SubastaApp({ endpoint }: { endpoint: string }) {
  const { connection } = useConnection()
  const wallet = useWallet()
  const { connected: walletConnected } = wallet
  const anchorWallet = useAnchorWallet()
  const { items: activity, push: pushActivity, clear: clearActivity } =
    useActivityLog()

  const readOnlyProgram = useMemo(
    () => createReadOnlyProgram(connection, idl),
    [connection],
  )

  const program = useMemo(() => {
    if (!anchorWallet) return null
    const provider = new AnchorProvider(connection, anchorWallet, {
      commitment: 'confirmed',
    })
    return new Program(idl, provider) as Program<Subastas>
  }, [connection, anchorWallet])

  const pujaDisc = useMemo(() => getDiscriminator(idl, 'Puja'), [])

  const [modalOpen, setModalOpen] = useState(false)

  const [modalId, setModalId] = useState('1')
  const [nombre, setNombre] = useState('Subasta demo')
  const [descripcion, setDescripcion] = useState('Desde la web')
  const [minLamports, setMinLamports] = useState('100')
  const [duracionSeg, setDuracionSeg] = useState('120')

  const [auctionId, setAuctionId] = useState('')
  const [pujaLamports, setPujaLamports] = useState('150')

  const [listLoading, setListLoading] = useState(false)
  const [allRows, setAllRows] = useState<AuctionRow[]>([])

  const suggestedNextId = useMemo(() => {
    if (!allRows.length) return '1'
    const maxId = Math.max(...allRows.map((r) => Number(r.id) || 0))
    return String(maxId + 1)
  }, [allRows])

  useEffect(() => {
    if (modalOpen) setModalId(suggestedNextId)
  }, [modalOpen, suggestedNextId])

  const [pujas, setPujas] = useState<PujaRow[]>([])
  const [pujasLoading, setPujasLoading] = useState(false)
  const [txLines, setTxLines] = useState<TxLine[]>([])
  const [txLoading, setTxLoading] = useState(false)

  const [err, setErr] = useState<string | null>(null)
  const [detailJson, setDetailJson] = useState<string | null>(null)

  const selectedRow = useMemo(
    () => allRows.find((r) => r.id === auctionId),
    [allRows, auctionId],
  )

  const idBn = useCallback(() => new BN(auctionId || '0', 10), [auctionId])
  const selectedPda = useMemo(() => {
    if (!auctionId) return null
    return subastaPda(PROGRAM_ID, idBn())
  }, [auctionId])

  const refreshList = useCallback(async () => {
    setListLoading(true)
    setErr(null)
    try {
      const accs = await readOnlyProgram.account.subasta.all()
      const rows: AuctionRow[] = accs.map(({ publicKey, account }) => {
        const a = account as unknown as {
          id: BN
          nombre: string
          descripcion: string
          importeMinimo: BN
          fechaInicio: BN
          fechaFin: BN
          estado: BN
          creador: PublicKey
          importeGanador: BN
        }
        const est = new BN(a.estado.toString()).toNumber()
        const idStr = new BN(a.id.toString()).toString()
        return {
          pda: publicKey.toBase58(),
          id: idStr,
          nombre: a.nombre,
          descripcion: a.descripcion,
          estadoRaw: est,
          estadoTxt: estadoLabel(a.estado),
          importeGanador: new BN(a.importeGanador.toString()).toString(),
          importeMinimo: new BN(a.importeMinimo.toString()).toString(),
          fechaInicio: new BN(a.fechaInicio.toString()).toString(),
          fechaFin: new BN(a.fechaFin.toString()).toString(),
          creador: a.creador.toBase58(),
        }
      })
      rows.sort((x, y) => Number(x.id) - Number(y.id))
      setAllRows(rows)

      setAuctionId((prev) => {
        if (!rows.length) return ''
        if (prev && rows.some((r) => r.id === prev)) return prev
        return rows[0].id
      })
    } catch (e) {
      setErr(String(e))
      pushActivity({ kind: 'err', title: 'Error listando subastas', detail: String(e) })
    } finally {
      setListLoading(false)
    }
  }, [readOnlyProgram, pushActivity])

  const refreshAccountDetail = useCallback(async (idOverride?: string) => {
    setErr(null)
    const idUse = idOverride ?? auctionId
    if (!idUse) {
      setDetailJson(null)
      return
    }
    try {
      const pda = subastaPda(PROGRAM_ID, new BN(idUse, 10))
      const acc = await readOnlyProgram.account.subasta.fetchNullable(pda)
      setDetailJson(
        acc
          ? JSON.stringify(
              acc,
              (_, v) => {
                if (typeof v === 'bigint') return v.toString()
                if (v instanceof BN) return v.toString()
                if (v instanceof PublicKey) return v.toBase58()
                return v
              },
              2,
            )
          : null,
      )
    } catch (e) {
      setDetailJson(null)
      setErr(String(e))
    }
  }, [readOnlyProgram, auctionId])

  const refreshPujasAndTx = useCallback(async (idOverride?: string) => {
    const idUse = idOverride ?? auctionId
    if (!idUse) {
      setPujas([])
      setTxLines([])
      return
    }
    const pda = subastaPda(PROGRAM_ID, new BN(idUse, 10))
    setPujasLoading(true)
    setTxLoading(true)
    setErr(null)
    try {
      const [pj, txs] = await Promise.all([
        fetchPujasForSubasta(
          connection,
          PROGRAM_ID,
          pda,
          pujaDisc,
          idl,
        ),
        loadTxDetailsForSubasta(connection, PROGRAM_ID, idl, pda, 25),
      ])
      setPujas(pj)
      setTxLines(txs)
    } catch (e) {
      setErr(String(e))
      pushActivity({
        kind: 'err',
        title: 'Error cargando historial / pujas',
        detail: String(e),
      })
    } finally {
      setPujasLoading(false)
      setTxLoading(false)
    }
  }, [connection, auctionId, idl, pujaDisc, pushActivity])

  useEffect(() => {
    void refreshAccountDetail()
  }, [refreshAccountDetail, endpoint])

  useEffect(() => {
    void refreshPujasAndTx()
  }, [refreshPujasAndTx, endpoint])

  useEffect(() => {
    void refreshList()
  }, [refreshList, endpoint])

  useEffect(() => {
    if (!modalOpen) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false)
    }
    window.addEventListener('keydown', close)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', close)
      document.body.style.overflow = ''
    }
  }, [modalOpen])

  const runTxSubastaId = async (
    title: string,
    targetSubastaId: string,
    fn: (auctionBn: BN) => Promise<string>,
  ): Promise<void> => {
    if (!program || !wallet.publicKey) {
      pushActivity({ kind: 'err', title, detail: 'Conecta Phantom primero.' })
      return
    }
    setErr(null)
    const auctionBn = new BN(targetSubastaId, 10)
    try {
      const sig = await fn(auctionBn)
      pushActivity({ kind: 'ok', title, signature: sig, detail: sig })
      setAuctionId(targetSubastaId)
      await refreshAccountDetail(targetSubastaId)
      await refreshPujasAndTx(targetSubastaId)
      await refreshList()
    } catch (e) {
      const msg = String(e)
      setErr(msg)
      pushActivity({ kind: 'err', title: `${title} (falló)`, detail: msg })
    }
  }

  const onCrearSubmit = async () => {
    if (!program || !wallet.publicKey) {
      pushActivity({ kind: 'err', title: 'crear_subasta', detail: 'Conecta Phantom.' })
      return
    }
    setErr(null)
    try {
      const idStr = modalId.trim() || suggestedNextId
      const bnId = new BN(idStr, 10)
      const now = Math.floor(Date.now() / 1000)
      const fin = now + Math.max(1, Number(duracionSeg || '60'))
      const sig = await program.methods
        .crearSubasta(
          bnId,
          nombre,
          descripcion,
          new BN(minLamports, 10),
          new BN(now),
          new BN(fin),
        )
        .accounts({ user: wallet.publicKey })
        .rpc()
      pushActivity({ kind: 'ok', title: 'crear_subasta', signature: sig })
      setModalOpen(false)
      setAuctionId(idStr)
      await refreshList()
      await refreshAccountDetail()
      await refreshPujasAndTx()
    } catch (e) {
      setErr(String(e))
      pushActivity({ kind: 'err', title: 'crear_subasta (falló)', detail: String(e) })
    }
  }

  const onIniciarFor = (idStr: string) =>
    runTxSubastaId('iniciar_subasta', idStr, (auctionBn) =>
      program!.methods
        .iniciarSubasta(auctionBn)
        .accounts({ user: wallet.publicKey! })
        .rpc(),
    )

  const onFinalizarFor = (idStr: string) =>
    runTxSubastaId('finalizar_subasta', idStr, async (auctionBn) => {
      const subPk = subastaPda(PROGRAM_ID, auctionBn)
      const data = await program!.account.subasta.fetch(subPk)
      const tsFin = new BN(data.fechaFin.toString())
      return await program!.methods
        .finalizarSubasta(auctionBn, tsFin)
        .accounts({ user: wallet.publicKey! })
        .rpc()
    })

  const onPujaSeleccionada = () =>
    runTxSubastaId('crear_puja', auctionId, async (auctionBn) => {
      const idP = randomPujaIdBn()
      return await program!.methods
        .crearPuja(
          auctionBn,
          idP,
          new BN(pujaLamports, 10),
          new BN(Math.floor(Date.now() / 1000)),
        )
        .accounts({ user: wallet.publicKey! })
        .rpc()
    })

  const selectAuction = (idStr: string) => {
    setAuctionId(idStr)
    pushActivity({ kind: 'info', title: 'Opción marcada', detail: `Subasta #${idStr}` })
  }

  return (
    <div className="layout-grid">
      <div className="main-col">
        <p className="hint hint-bar">
          <span>
            Programa <code>{PROGRAM_ID.toBase58()}</code> ·{' '}
            <strong>lamports</strong>
          </span>
          <button
            type="button"
            className="btn-primary"
            disabled={listLoading && allRows.length === 0}
            onClick={() => setModalOpen(true)}
          >
            + Nueva subasta
          </button>
        </p>

        <section className="card catalog-head">
          <div className="card-head">
            <div>
              <h2>Todas las subastas</h2>
              <p className="micro no-margin">
                Dos columnas · en cada tarjeta: iniciar / finalizar según aplique · abajo puja sobre la seleccionada.
              </p>
            </div>
            <button
              type="button"
              className="ghost sm"
              disabled={listLoading}
              onClick={() => void refreshList()}
            >
              {listLoading ? 'Actualizando…' : 'Sincronizar'}
            </button>
          </div>

          {!listLoading && allRows.length === 0 ? (
            <div className="empty-canvas">
              <p>Aún no hay subastas en esta red.</p>
              <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
                Crear la primera
              </button>
            </div>
          ) : (
            <div className="auction-grid">
              {allRows.map((row) => {
                const fin = BigInt(row.fechaFin)
                const adv = pujaAdvice(
                  row.estadoRaw,
                  fin,
                  Boolean(walletConnected),
                )
                const selected = row.id === auctionId

                return (
                  <article
                    key={row.pda}
                    className={`auction-card ${selected ? 'auction-card-selected' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectAuction(row.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') selectAuction(row.id)
                    }}
                  >
                    <header className="auction-card-head">
                      <span className="auction-card-id mono">#{row.id}</span>
                      <span className={`badge ${badgeTone(row.estadoTxt)}`}>{row.estadoTxt}</span>
                    </header>
                    <h3 className="auction-card-title">{row.nombre}</h3>
                    <p className="auction-card-desc">{row.descripcion}</p>
                    <dl className="auction-metrics">
                      <div>
                        <dt>Puja máxima</dt>
                        <dd className="mono">{row.importeGanador}</dd>
                      </div>
                      <div>
                        <dt>Mínimo</dt>
                        <dd className="mono">{row.importeMinimo}</dd>
                      </div>
                      <div>
                        <dt>Fin (unix)</dt>
                        <dd className="mono">{row.fechaFin}</dd>
                      </div>
                    </dl>

                    <footer className="auction-card-actions" onClick={(e) => e.stopPropagation()}>
                      {row.estadoRaw === 0 ? (
                        <button
                          type="button"
                          className="btn-card btn-card-primary"
                          disabled={!program}
                          onClick={(e) => {
                            e.stopPropagation()
                            void onIniciarFor(row.id)
                          }}
                        >
                          Iniciar subasta
                        </button>
                      ) : null}

                      {row.estadoRaw === 1 ? (
                        puedeFinalizarAhora(row) ? (
                          <button
                            type="button"
                            className="btn-card btn-card-warn"
                            disabled={!program}
                            onClick={(e) => {
                              e.stopPropagation()
                              void onFinalizarFor(row.id)
                            }}
                          >
                            Finalizar subasta
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-card btn-card-disabled"
                            disabled
                            title={`Disponible desde unix ${row.fechaFin}`}
                          >
                            Finalizar (tras período · {row.fechaFin})
                          </button>
                        )
                      ) : null}

                      {row.estadoRaw === 2 ? (
                        <span className="card-done-label">Histórico · cerrada</span>
                      ) : null}
                    </footer>

                    <details className="bid-details" onClick={(e) => e.stopPropagation()}>
                      <summary className={`bid-summary ${adv.canTry ? 'bid-ok' : 'bid-no'}`}>
                        <span className="bid-chevron">▸</span>
                        ¿Puedo pujar? — <strong>{adv.title}</strong>
                      </summary>
                      <div className="bid-body">
                        <ul>
                          {adv.lines.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                        <p className="micro muted">
                          Creador · <span className="mono">{row.creador}</span>
                        </p>
                      </div>
                    </details>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {auctionId ? (
          <section className="card mgmt-panel ui-elevated">
            <div className="mgmt-bar">
              <div>
                <h2>Gestión de la subasta seleccionada</h2>
                <p className="micro no-margin mono">
                  {selectedRow?.nombre} · #{auctionId}{' '}
                  {selectedPda ? <>· {selectedPda.toBase58().slice(0, 14)}…</> : null}
                </p>
              </div>
              <button
                type="button"
                className="ghost sm"
                onClick={() => {
                  void refreshAccountDetail()
                  void refreshPujasAndTx()
                  void refreshList()
                }}
              >
                Actualizar todo
              </button>
            </div>

            {selectedRow ? (
              <div className="puja-focus">
                <h3 className="puja-focus-title">Pujar en la seleccionada</h3>
                <p className="micro mono no-margin puja-focus-id">
                  #{auctionId} · {selectedRow.nombre}
                </p>
                {(() => {
                  const fin = BigInt(selectedRow.fechaFin)
                  const selAdv = pujaAdvice(
                    selectedRow.estadoRaw,
                    fin,
                    Boolean(walletConnected),
                  )
                  if (!selAdv.canTry) {
                    return (
                      <p className="micro puja-focus-blocked">
                        No puedes pujar aquí todavía:{' '}
                        <strong>{selAdv.title}</strong>
                      </p>
                    )
                  }
                  return (
                    <div className="puja-focus-form">
                      <label className="puja-monto-label">
                        Importe en lamports
                        <input
                          inputMode="numeric"
                          type="number"
                          min={0}
                          placeholder="Ej. 150"
                          value={pujaLamports}
                          onChange={(e) => setPujaLamports(e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn-primary btn-puja-send"
                        disabled={!program}
                        onClick={() => void onPujaSeleccionada()}
                      >
                        Enviar puja
                      </button>
                      <p className="micro muted no-margin puja-micro-hint">
                        idPuja se asigna solo · mínimo on-chain{' '}
                        <span className="mono">{selectedRow.importeMinimo}</span>
                      </p>
                    </div>
                  )
                })()}
              </div>
            ) : null}

            <section className="nested-detail">
              <h3>Pujas on-chain ({pujasLoading ? '…' : pujas.length})</h3>
              <div className="table-wrap">
                <table className="data-table dense">
                  <thead>
                    <tr>
                      <th>Id</th>
                      <th>Lamports</th>
                      <th>ts</th>
                      <th>Postor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!pujas.length ? (
                      <tr>
                        <td colSpan={4}>{pujasLoading ? 'Cargando…' : 'Ninguna puja registrada.'}</td>
                      </tr>
                    ) : (
                      pujas.map((p) => (
                        <tr key={p.cuentaPda}>
                          <td>{p.idPuja}</td>
                          <td className="mono">{p.importeLamports}</td>
                          <td className="mono">{p.ts}</td>
                          <td className="mono truncate" title={p.postor}>{p.postor}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="nested-detail">
              <h3>JSON crudo (debug)</h3>
              <pre className="pre pre-tall">{detailJson ?? '—'}</pre>
            </section>
          </section>
        ) : null}

        {err ? <p className="err err-banner">{err}</p> : null}

        {modalOpen ? (
          <div
            className="modal-backdrop"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false)
            }}
          >
            <dialog className="modal-sheet" open aria-modal="true" aria-labelledby="modal-title">
              <header className="modal-head">
                <h2 id="modal-title">Nueva subasta</h2>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Cerrar"
                  onClick={() => setModalOpen(false)}
                >
                  ✕
                </button>
              </header>
              <p className="micro modal-lead">
                El ID debe ser único en la red para este programa. Sugerimos el siguiente disponible.
              </p>

              <div className="modal-fields">
                <label>
                  ID (u64 único)
                  <input value={modalId} onChange={(e) => setModalId(e.target.value)} />
                </label>
                <label>
                  Nombre
                  <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
                </label>
                <label>
                  Descripción
                  <textarea
                    rows={2}
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    className="input-area"
                  />
                </label>
                <label>
                  Puja mínima (lamports)
                  <input value={minLamports} onChange={(e) => setMinLamports(e.target.value)} />
                </label>
                <label>
                  Duración hasta el fin (segundos)
                  <input value={duracionSeg} onChange={(e) => setDuracionSeg(e.target.value)} />
                </label>
              </div>

              <footer className="modal-foot">
                <button type="button" className="ghost" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="button" className="btn-primary" disabled={!program} onClick={() => void onCrearSubmit()}>
                  Crear on-chain
                </button>
              </footer>
            </dialog>
          </div>
        ) : null}
      </div>

      <aside className="side-col">
        <div className="sticky-side">
          <section className="card side-section">
            <div className="card-head">
              <h3>Actividad</h3>
              <button type="button" className="ghost sm" onClick={clearActivity}>
                Limpiar
              </button>
            </div>
            <ul className="feed">
              {activity.length === 0 ? (
                <li className="micro">Las txs confirmadas aparecerán aquí.</li>
              ) : (
                activity.map((a) => (
                  <li key={a.id} className={`feed-item feed-${a.kind}`}>
                    <time>{new Date(a.at).toLocaleTimeString()}</time>
                    <strong>{a.title}</strong>
                    {a.signature ? (
                      <a
                        href={txExplorerUrl(endpoint, a.signature)}
                        target="_blank"
                        rel="noreferrer"
                        className="sig-link mono"
                      >
                        {a.signature.slice(0, 10)}…
                      </a>
                    ) : null}
                    {a.detail ? <span className="feed-detail">{a.detail}</span> : null}
                  </li>
                ))
              )}
            </ul>
          </section>

          <section className="card side-section">
            <div className="card-head">
              <h3>Tx de esta subasta</h3>
              <span className="micro">{txLoading ? '…' : `${txLines.length}`}</span>
            </div>
            {!auctionId ? (
              <p className="micro">Selecciona una tarjeta.</p>
            ) : (
              <ul className="feed tx-feed">
                {txLines.length === 0 && !txLoading ? (
                  <li className="micro">Sin firmas.</li>
                ) : (
                  txLines.map((t) => (
                    <li key={t.signature} className="tx-block">
                      <a
                        href={txExplorerUrl(endpoint, t.signature)}
                        target="_blank"
                        rel="noreferrer"
                        className="mono sig-link"
                      >
                        {t.signature.slice(0, 12)}…
                      </a>
                      {t.blockTime != null ? (
                        <span className="micro">
                          {' '}
                          · {new Date((t.blockTime ?? 0) * 1000).toLocaleString()}
                        </span>
                      ) : null}
                      {t.summaries.length ? (
                        <ul className="ix-list">
                          {t.summaries.map((line: string, i: number) => (
                            <li key={i} className="mono">
                              {line}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="micro">—</span>
                      )}
                    </li>
                  ))
                )}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  )
}

export default function App() {
  const [endpoint, setEndpoint] = useState<string>(ENDPOINT_OPTIONS[0].value)
  const wallets = useMemo(() => [new PhantomWalletAdapter()], [])

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <div className="app">
            <header className="top">
              <div>
                <h1>Subastas</h1>
                <p className="subtitle">Tarjetas · flujo guiado · Phantom</p>
              </div>
              <div className="top-actions">
                <select
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  aria-label="RPC"
                >
                  {ENDPOINT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <WalletMultiButton />
              </div>
            </header>
            <SubastaApp endpoint={endpoint} />
          </div>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  )
}
