import { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../core/layout/MainLayout';
import { api } from '../../core/api/api';
import { useAuthStore } from '../../core/store/useAuthStore';
import { activarConTeclado } from '../../core/utils/accesoTeclado';
import { formatoDiaYmd, formatoHora } from '../../core/utils/tiempo';
import { TiraCorte, type AccionRevision } from './cortes/TiraCorte';
import { ReportesCaja } from './cortes/ReportesCaja';
import { colorDiferencia, conSigno, ESTADOS_CORTE, money, type DetalleCorte } from './cortes/tipos';
import { useAlturaRestante } from '../../core/hooks/useAlturaRestante';
import { Panel, Renglon } from '../../core/layout/relleno';

// «Cortes de caja»: la tira Z de cada turno cerrado (y el corte X del turno abierto) para ADMIN, GERENTE y SOPORTE, ordenados por fecha
// local, con filtros, revisión (aprobar / pedir corrección), chat como evidencia y reportes. El candado real está en el servidor.
interface Fila {
  turnoId: string; folio: string | null; folioCorte: string | null; fecha: string; abiertoEn: string; cerradoEn: string | null;
  cajeroId: string; cajero: string; sucursal: string; totalVentas: number; diferencias: { total: number } | null; estado: string;
}
const motivoDe = (e: any, porDefecto: string) => e?.response?.data?.message || porDefecto;

export default function CortesCajaPage() {
  const [refPagina, alturaPagina] = useAlturaRestante<HTMLDivElement>();
  const rol = useAuthStore((s) => s.user?.roleCode);
  const autorizado = rol === 'ADMIN' || rol === 'GERENTE' || rol === 'SOPORTE';
  const [pestana, setPestana] = useState<'cortes' | 'reportes'>('cortes');
  const [filtros, setFiltros] = useState({ desde: '', hasta: '', cajeroId: '', estado: '', diferencia: '' });
  const [filas, setFilas] = useState<Fila[]>([]);
  const [cajeras, setCajeras] = useState<Array<[string, string]>>([]);
  const [avisos, setAvisos] = useState<{ nuevos: string[]; mensajes: string[] }>({ nuevos: [], mensajes: [] });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<DetalleCorte | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  const cargar = useCallback(() => {
    if (!autorizado) return;
    setError('');
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v));
    Promise.all([
      api.get('/pos/cortes', { params }),
      api.get('/pos/cortes/avisos').catch(() => ({ data: { nuevos: [], mensajes: [] } })),
    ])
      .then(([l, a]) => {
        const lista: Fila[] = Array.isArray(l.data) ? l.data : [];
        setFilas(lista);
        setAvisos(a.data?.nuevos ? a.data : { nuevos: [], mensajes: [] });
        // El selector de cajeras se llena con las que han tenido turnos (sin filtros aplicados).
        if (!filtros.cajeroId) setCajeras([...new Map(lista.map((f) => [f.cajeroId, f.cajero] as [string, string])).entries()].sort((x, y) => x[1].localeCompare(y[1], 'es')));
      })
      .catch((e) => setError(motivoDe(e, 'No se pudieron cargar los cortes.')))
      .finally(() => setCargando(false));
  }, [autorizado, filtros]);

  useEffect(() => { cargar(); }, [cargar]);

  const abrir = useCallback((turnoId: string) => {
    setSel(turnoId);
    setDetalle(null);
    setCargandoDetalle(true);
    api.get(`/pos/cortes/${turnoId}`)
      .then((r) => {
        setDetalle(r.data);
        setAvisos((a) => ({ nuevos: a.nuevos.filter((x) => x !== turnoId), mensajes: a.mensajes.filter((x) => x !== turnoId) }));
      })
      .catch((e) => setError(motivoDe(e, 'No se pudo cargar el corte de este turno.')))
      .finally(() => setCargandoDetalle(false));
  }, []);

  async function revisar(accion: AccionRevision, motivo: string) {
    if (!sel) return;
    await api.post(`/pos/cortes/${sel}/revision`, { accion, motivo });
    const r = await api.get(`/pos/cortes/${sel}`);
    setDetalle(r.data);
    cargar();
  }

  async function reabrir(motivo: string) {
    if (!sel) return;
    await api.post(`/pos/shifts/${sel}/reabrir`, { motivo });
    const r = await api.get(`/pos/cortes/${sel}`);
    setDetalle(r.data);
    cargar();
  }

  const campo = 'rounded-md border border-line bg-surface-2 px-2 py-1 text-xs text-content-1';
  const pon = (k: keyof typeof filtros, v: string) => { setSel(null); setDetalle(null); setFiltros((f) => ({ ...f, [k]: v })); };

  return (
    <MainLayout>
      <div ref={refPagina} className="flex flex-col" style={{ padding: '0 24px 12px', height: alturaPagina ?? 'calc(100vh - 112px)', minHeight: 420, boxSizing: 'border-box', paddingTop: 8 }}>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div className="titulo-pagina">
            <h2 className="text-content-1" style={{ fontSize: 16, fontWeight: 600, marginBottom: 0 }}>Cortes de caja</h2>
            <p className="text-content-2" style={{ fontSize: 12 }}>Esperado, declarado y diferencia por turno. Solo para administradores, gerentes y soporte.</p>
          </div>
          {autorizado ? (
            <div role="tablist" aria-label="Sección" className="flex gap-1">
              {([['cortes', 'Cortes'], ['reportes', 'Reportes de caja']] as const).map(([k, n]) => (
                <button key={k} type="button" role="tab" aria-selected={pestana === k} onClick={() => setPestana(k)}
                  className={`rounded-md border border-line px-3 py-1 text-xs ${pestana === k ? 'bg-surface-2 font-semibold text-content-1' : 'text-content-2'}`}>{n}</button>
              ))}
            </div>
          ) : null}
        </div>
        {!autorizado ? (
          <div className="rounded-xl border border-line bg-surface-1 p-6 text-sm text-content-2" role="alert">
            Solo un administrador, un gerente o soporte pueden ver los cortes de caja.
          </div>
        ) : pestana === 'reportes' ? <ReportesCaja /> : (
          <>
            {error && <div role="alert" className="mb-2 rounded-lg border border-danger px-3 py-2 text-xs text-danger">{error}</div>}
            {(avisos.nuevos.length > 0 || avisos.mensajes.length > 0) && (
              <div role="status" className="mb-2 rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-xs text-content-1">
                {avisos.nuevos.length > 0 ? `${avisos.nuevos.length} corte(s) sin revisar. ` : ''}{avisos.mensajes.length > 0 ? `${avisos.mensajes.length} con mensajes nuevos de la caja.` : ''}
              </div>
            )}
            <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-line">
              <div className="flex min-w-0 flex-1 flex-col bg-surface-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line px-3 py-2 text-xs text-content-3">
                  <label htmlFor="cortes-desde">Desde</label>
                  <input id="cortes-desde" type="date" value={filtros.desde} onChange={(e) => pon('desde', e.target.value)} className={campo} />
                  <label htmlFor="cortes-hasta">Hasta</label>
                  <input id="cortes-hasta" type="date" value={filtros.hasta} onChange={(e) => pon('hasta', e.target.value)} className={campo} />
                  <label htmlFor="cortes-cajera">Cajera</label>
                  <select id="cortes-cajera" value={filtros.cajeroId} onChange={(e) => pon('cajeroId', e.target.value)} className={campo}>
                    <option value="">Todas</option>
                    {cajeras.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
                  </select>
                  <label htmlFor="cortes-estado">Estado</label>
                  <select id="cortes-estado" value={filtros.estado} onChange={(e) => pon('estado', e.target.value)} className={campo}>
                    <option value="">Todos</option>
                    {Object.entries(ESTADOS_CORTE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                  <label htmlFor="cortes-diferencia">Con diferencia</label>
                  <select id="cortes-diferencia" value={filtros.diferencia} onChange={(e) => pon('diferencia', e.target.value)} className={campo}>
                    <option value="">Todos</option>
                    <option value="si">Sí</option>
                    <option value="no">No</option>
                  </select>
                  <span className="ml-auto">{filas.length} turno{filas.length === 1 ? '' : 's'}</span>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {cargando ? <p className="p-4 text-xs text-content-2">Cargando…</p> : (
                    <table className="w-full text-xs" style={{ tableLayout: 'fixed' }}>
                      <thead className="sticky top-0 bg-surface-1 text-content-3">
                        <tr className="text-left">
                          <th scope="col" className="px-3 py-1.5 font-medium">Turno</th>
                          <th scope="col" className="px-2 py-1.5 font-medium">Cajera</th>
                          <th scope="col" className="px-2 py-1.5 font-medium">Fecha</th>
                          <th scope="col" className="px-2 py-1.5 font-medium">Estado</th>
                          <th scope="col" className="px-2 py-1.5 text-right font-medium">Ventas</th>
                          <th scope="col" className="px-3 py-1.5 text-right font-medium">Diferencia</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filas.map((f) => {
                          const activo = sel === f.turnoId;
                          const elegir = () => abrir(f.turnoId);
                          const nuevo = avisos.nuevos.includes(f.turnoId);
                          const mensaje = avisos.mensajes.includes(f.turnoId);
                          return (
                            <tr key={f.turnoId} onClick={elegir} {...activarConTeclado(elegir)} aria-pressed={activo} className={`cursor-pointer border-t border-line text-content-1 ${activo ? 'bg-surface-2' : ''}`}>
                              <td className="truncate px-3 py-1.5">
                                {f.folio ?? '—'}
                                {nuevo ? <span className="ml-1 rounded bg-surface-2 px-1 font-semibold">Nuevo</span> : null}
                                {mensaje ? <span className="ml-1" title="Mensaje nuevo de la caja" aria-label="Mensaje nuevo de la caja">💬</span> : null}
                              </td>
                              <td className="truncate px-2 py-1.5" title={`${f.cajero} · ${f.sucursal}`}>{f.cajero}</td>
                              <td className="truncate px-2 py-1.5">{formatoDiaYmd(f.fecha)} {f.cerradoEn ? formatoHora(f.cerradoEn) : ''}</td>
                              <td className="truncate px-2 py-1.5" title={ESTADOS_CORTE[f.estado]}>{ESTADOS_CORTE[f.estado] ?? f.estado}</td>
                              <td className="px-2 py-1.5 text-right">{f.estado === 'ABIERTO' ? '—' : money(f.totalVentas)}</td>
                              <td className={`px-3 py-1.5 text-right font-semibold ${f.diferencias ? colorDiferencia(f.diferencias.total) : ''}`}>{f.diferencias ? conSigno(f.diferencias.total) : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                  {!cargando && filas.length === 0 && <p className="p-6 text-center text-xs text-content-2">No hay turnos con ese filtro.</p>}
                </div>
              </div>
              <div className="w-[520px] max-w-[55%] shrink-0 overflow-y-auto border-l border-line bg-surface-2 p-4">
                {!sel ? (
                  <div className="text-content-1">
                    <p className="mb-3 text-sm text-content-2">Elige un turno para ver su corte Z. Un turno abierto muestra su corte X (parcial, sin cerrarlo).</p>
                    <Panel titulo="Resumen de la lista">
                      <Renglon etiqueta="Turnos" valor={filas.length} />
                      <Renglon etiqueta="Abiertos ahora" valor={filas.filter((f) => f.estado === 'ABIERTO').length} />
                      <Renglon etiqueta="Ventas de turnos cerrados" valor={money(filas.reduce((n, f) => n + (f.estado === 'ABIERTO' ? 0 : Number(f.totalVentas) || 0), 0))} />
                      <Renglon etiqueta="Con faltante" valor={filas.filter((f) => (f.diferencias?.total ?? 0) < 0).length} />
                      <Renglon etiqueta="Con sobrante" valor={filas.filter((f) => (f.diferencias?.total ?? 0) > 0).length} />
                      <Renglon etiqueta="Diferencia acumulada" valor={conSigno(filas.reduce((n, f) => n + (Number(f.diferencias?.total) || 0), 0))} />
                    </Panel>
                  </div>
                ) : cargandoDetalle || !detalle ? (
                  <p className="text-sm text-content-2">{cargandoDetalle ? 'Cargando corte…' : 'No se pudo cargar el corte.'}</p>
                ) : (
                  <TiraCorte d={detalle} rol={rol} onRevisar={revisar} onReabrir={reabrir} />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </MainLayout>
  );
}
