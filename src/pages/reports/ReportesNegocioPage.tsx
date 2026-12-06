import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import { useAlturaRestante } from '../../core/hooks/useAlturaRestante';
import { api } from '../../core/api/api';
import GraficaReporte from './GraficaReporte';
import { alternarFavorito, anotarUso, datosGrafica } from './centroLogic';
import { boton, botonPrincipal, campo, descargar, EncabezadoReportes, FORMAS_PAGO, mensajeDe, rotulo, useUsoReportes } from './marcoReportes';
import { formatearCelda, hoyYmd, restarDias, type ColumnaReporte, type FilaReporte } from './reportesNegocioLogic';

interface Definicion { clave: string; grupo: string; titulo: string; descripcion: string; agrupar?: Array<{ valor: string; etiqueta: string }>; comparable?: boolean; filtros?: string[] }
interface Resultado { clave: string; titulo: string; descripcion: string; periodo: { desde: string; hasta: string }; columnas: ColumnaReporte[]; filas: FilaReporte[]; totales?: FilaReporte; nota?: string }
interface Sucursal { id: string; name: string }
interface Persona { id: string; name?: string; email: string }

const MENSAJE_ERROR = 'No se pudo generar el reporte.';
const EN_EL_TIEMPO = ['ventas-periodo', 'utilidad', 'food-cost'];

// Reportes del negocio (restaurante, bar y comercio) ya abiertos: filtros en una franja, gráfica a la izquierda y tabla a la derecha
// (con muchas columnas, la tabla va debajo a lo ancho), totales siempre a la vista y las acciones juntas arriba a la derecha.
export default function ReportesNegocioPage() {
  const [params, setParams] = useSearchParams();
  const [uso, cambiarUso] = useUsoReportes();
  const [catalogo, setCatalogo] = useState<Definicion[]>([]);
  const clave = params.get('r') || 'ventas-periodo';
  const [desde, setDesde] = useState(() => restarDias(hoyYmd(), 29));
  const [hasta, setHasta] = useState(() => hoyYmd());
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [sucursalId, setSucursalId] = useState('');
  const [cajeroId, setCajeroId] = useState('');
  const [formaPago, setFormaPago] = useState('');
  const [agrupar, setAgrupar] = useState('');
  const [comparar, setComparar] = useState(false);
  const [res, setRes] = useState<Resultado | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [refPagina, alturaPagina] = useAlturaRestante<HTMLDivElement>();
  const movil = useEsMovil();

  const def = useMemo(() => catalogo.find((c) => c.clave === clave), [catalogo, clave]);
  const grupos = useMemo(() => [...new Set(catalogo.map((c) => c.grupo))], [catalogo]);
  const usa = (filtro: string) => !!def?.filtros?.includes(filtro);
  const favorito = uso.favoritos.includes(`negocio:${clave}`);

  useEffect(() => {
    api.get<Definicion[]>('/reports/negocio/catalogo').then((r) => setCatalogo(r.data)).catch(() => setError('No se pudo cargar la lista de reportes.'));
    api.get<Sucursal[]>('/branches').then((r) => setSucursales(Array.isArray(r.data) ? r.data : [])).catch(() => setSucursales([]));
    api.get<Persona[]>('/users').then((r) => setPersonas(Array.isArray(r.data) ? r.data : [])).catch(() => setPersonas([]));
  }, []);
  useEffect(() => { setAgrupar(def?.agrupar?.[0]?.valor ?? ''); if (!def?.comparable) setComparar(false); }, [def]);

  const parametros = useCallback((agrupacion: string) => ({
    desde, hasta, ...(sucursalId ? { sucursalId } : {}), ...(agrupacion ? { agrupar: agrupacion } : {}), ...(comparar && def?.comparable ? { comparar: 'si' } : {}),
    ...(cajeroId && def?.filtros?.includes('cajero') ? { cajeroId } : {}), ...(formaPago && def?.filtros?.includes('formaPago') ? { formaPago } : {}),
  }), [desde, hasta, sucursalId, comparar, cajeroId, formaPago, def]);

  const generar = useCallback(async (agrupacion: string) => {
    setCargando(true); setError('');
    try {
      setRes((await api.get<Resultado>(`/reports/negocio/${clave}`, { params: parametros(agrupacion) })).data);
      cambiarUso((u) => anotarUso(u, `negocio:${clave}`));
    } catch (e) { setRes(null); setError(mensajeDe(e, MENSAJE_ERROR)); }
    finally { setCargando(false); }
  }, [clave, parametros, cambiarUso]);
  // Al cambiar de reporte se genera solo; los filtros se aplican con el botón.
  useEffect(() => { if (def) void generar(def.agrupar?.[0]?.valor ?? ''); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [def]);
  // Elegir cajera, sucursal o forma de pago aplica el filtro al momento (antes había que pulsar «Generar» y parecía que no hacía nada).
  const primeraVez = useRef(true);
  useEffect(() => {
    if (primeraVez.current) { primeraVez.current = false; return; }
    if (def) void generar(agrupar);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [cajeroId, formaPago, sucursalId]);

  async function excel() {
    try {
      descargar((await api.get(`/reports/negocio/${clave}.xlsx`, { params: parametros(agrupar), responseType: 'blob' })).data, `${clave}-${desde}-a-${hasta}.xlsx`);
    } catch { setError('No se pudo descargar el Excel.'); }
  }

  const grafica = useMemo(() => (res && res.clave === clave ? datosGrafica(res.columnas, res.filas) : null), [res, clave]);
  const alLado = !!grafica && !!res && res.columnas.length <= 6;
  const alineada = (c: ColumnaReporte) => (c.tipo === 'texto' ? '' : 'text-right tabular-nums');

  return (
    <LayoutAdaptable titulo="Reportes del negocio">
      <style>{'@media print { body * { visibility: hidden } #reporte-imprimible, #reporte-imprimible * { visibility: visible } #reporte-imprimible { position: absolute; left: 0; top: 0; width: 100% } #reporte-imprimible .area-tabla { overflow: visible !important; max-height: none !important } .no-imprimir { display: none } }'}</style>
      <div ref={refPagina} className={`mx-auto flex w-full max-w-[1366px] flex-col gap-2 px-4 py-2 text-content-1 ${movil ? '' : 'overflow-hidden'}`} style={movil ? undefined : { height: alturaPagina ?? 'calc(100vh - 92px)' }}>
        <EncabezadoReportes titulo="Reportes del negocio">
          <button type="button" className={boton} aria-pressed={favorito} onClick={() => cambiarUso((u) => alternarFavorito(u, `negocio:${clave}`))}>{favorito ? '★ En favoritos' : '☆ Favorito'}</button>
          <button type="button" className={boton} onClick={() => void excel()} disabled={!res}>Excel</button>
          <button type="button" className={boton} onClick={() => window.print()} disabled={!res}>Imprimir / PDF</button>
        </EncabezadoReportes>

        <form className="no-imprimir flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void generar(agrupar); }} aria-label="Filtros del reporte">
          <label className={rotulo}>Reporte
            <select className={`${campo} mt-1 block w-64`} value={clave} onChange={(e) => setParams({ r: e.target.value }, { replace: true })}>
              {grupos.map((g) => <optgroup key={g} label={g}>{catalogo.filter((c) => c.grupo === g).map((c) => <option key={c.clave} value={c.clave}>{c.titulo}</option>)}</optgroup>)}
            </select>
          </label>
          <label className={rotulo}>Desde<input type="date" className={`${campo} mt-1 block`} value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></label>
          <label className={rotulo}>Hasta<input type="date" className={`${campo} mt-1 block`} value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} /></label>
          {sucursales.length > 1 ? (
            <label className={rotulo}>Sucursal
              <select className={`${campo} mt-1 block`} value={sucursalId} onChange={(e) => setSucursalId(e.target.value)}>
                <option value="">Todas</option>
                {sucursales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          ) : null}
          {usa('cajero') && personas.length > 0 ? (
            <label className={rotulo}>Mesero o cajera
              <select className={`${campo} mt-1 block max-w-[12rem]`} value={cajeroId} onChange={(e) => setCajeroId(e.target.value)}>
                <option value="">Todos</option>
                {personas.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}
              </select>
            </label>
          ) : null}
          {usa('formaPago') ? (
            <label className={rotulo}>Forma de pago
              <select className={`${campo} mt-1 block`} value={formaPago} onChange={(e) => setFormaPago(e.target.value)}>
                <option value="">Todas</option>
                {FORMAS_PAGO.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          ) : null}
          {def?.agrupar ? (
            <label className={rotulo}>Agrupar
              <select className={`${campo} mt-1 block`} value={agrupar} onChange={(e) => setAgrupar(e.target.value)}>
                {def.agrupar.map((a) => <option key={a.valor} value={a.valor}>{a.etiqueta}</option>)}
              </select>
            </label>
          ) : null}
          {def?.comparable ? <label className="flex items-center gap-1 pb-1 text-sm max-md:min-h-[44px]"><input type="checkbox" checked={comparar} onChange={(e) => setComparar(e.target.checked)} />Comparar con el periodo anterior</label> : null}
          <button type="submit" className={botonPrincipal} disabled={cargando}>{cargando ? 'Generando…' : 'Generar'}</button>
        </form>
        {error ? <p role="alert" className="no-imprimir rounded px-2 py-1 text-sm !text-danger">{error}</p> : null}

        <div id="reporte-imprimible" className="flex min-h-0 flex-1 flex-col" aria-live="polite">
          {res ? (
            <>
              <h2 className="text-base font-semibold">{res.titulo}</h2>
              <p className="text-xs text-content-2">Del {res.periodo.desde} al {res.periodo.hasta} · {def?.descripcion}</p>
              {res.nota ? <p className="text-xs text-content-2">{res.nota}</p> : null}
              {res.filas.length === 0 ? (
                <div className="mt-2 flex min-h-0 flex-1 flex-col rounded-xl border border-line bg-surface-1 p-4">
                  <p className="text-sm text-content-1">No hay datos en este periodo. Prueba con otras fechas o abre otro reporte:</p>
                  <div className="no-imprimir sin-barra mt-3 grid min-h-0 flex-1 content-start gap-2 overflow-auto md:grid-cols-3">
                    {catalogo.filter((c) => c.clave !== clave).map((c) => (
                      <button key={c.clave} type="button" className="rounded-lg border border-line p-3 text-left hover:border-accent" onClick={() => setParams({ r: c.clave }, { replace: true })}>
                        <span className="block text-sm font-semibold text-content-1">{c.titulo}</span>
                        <span className="block text-xs text-content-2">{c.descripcion}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className={`mt-2 grid min-h-0 flex-1 gap-3 ${movil ? '' : alLado ? 'grid-cols-2' : grafica ? 'grid-rows-[170px_minmax(0,1fr)]' : 'grid-rows-[minmax(0,1fr)]'}`}>
                  {grafica ? <div className="min-h-0 min-w-0 rounded-xl border border-line bg-surface-1 p-2"><GraficaReporte grafica={{ tipo: EN_EL_TIEMPO.includes(clave) ? 'linea' : 'barras', x: grafica.x, y: grafica.y }} filas={grafica.filas} etiquetaY={grafica.etiquetaY} alto={movil ? 200 : alLado ? '100%' : 170} /></div> : null}
                  <div className={`area-tabla sin-barra min-w-0 rounded-xl border border-line bg-surface-1 ${movil ? 'overflow-x-auto' : 'min-h-0 overflow-auto'}`} tabIndex={0} role="region" aria-label="Tabla del reporte">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">{res.titulo}</caption>
                      <thead className="sticky top-0 bg-surface-1 text-xs text-content-2"><tr>{res.columnas.map((c) => <th key={c.clave} scope="col" className={`px-2 py-1 ${alineada(c)}`}>{c.etiqueta}</th>)}</tr></thead>
                      <tbody>
                        {res.filas.map((f, i) => (
                          <tr key={i} className="border-t border-line">{res.columnas.map((c) => <td key={c.clave} className={`px-2 py-1 ${alineada(c)}`}>{formatearCelda(f[c.clave], c.tipo)}</td>)}</tr>
                        ))}
                      </tbody>
                      {res.totales ? <tfoot className="sticky bottom-0 bg-surface-2"><tr className="border-t-2 border-line font-semibold">{res.columnas.map((c) => <td key={c.clave} className={`px-2 py-1 ${alineada(c)}`}>{formatearCelda(res.totales![c.clave], c.tipo)}</td>)}</tr></tfoot> : null}
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : cargando ? <p className="text-sm text-content-2">Generando…</p> : null}
        </div>
      </div>
    </LayoutAdaptable>
  );
}
