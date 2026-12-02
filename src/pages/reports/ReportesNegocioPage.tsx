import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import { useAlturaRestante } from '../../core/hooks/useAlturaRestante';
import { api } from '../../core/api/api';
import { formatearCelda, hoyYmd, restarDias, type ColumnaReporte, type FilaReporte } from './reportesNegocioLogic';

interface Definicion { clave: string; grupo: string; titulo: string; descripcion: string; agrupar?: Array<{ valor: string; etiqueta: string }>; comparable?: boolean }
interface Resultado { clave: string; titulo: string; descripcion: string; periodo: { desde: string; hasta: string }; columnas: ColumnaReporte[]; filas: FilaReporte[]; totales?: FilaReporte; nota?: string }
interface Sucursal { id: string; name: string }

const campo = 'rounded border border-line bg-surface-1 px-2 py-1 text-sm text-content-1 max-md:min-h-[44px]';
const boton = 'rounded border border-line bg-surface-1 px-3 py-1 text-sm font-semibold text-content-1 disabled:opacity-60 max-md:min-h-[44px]';
const MENSAJE_ERROR = 'No se pudo generar el reporte.';

// Reportes del negocio (restaurante, bar y comercio): ventas por hora/día/mesero/producto, formas de pago, descuentos y cancelaciones con
// quién autorizó, caja, propinas, costos, ingeniería de menú, consolidado y personal. Excel e impresión/PDF; se leen bien en el celular.
export default function ReportesNegocioPage() {
  const [catalogo, setCatalogo] = useState<Definicion[]>([]);
  const [clave, setClave] = useState('ventas-periodo');
  const [desde, setDesde] = useState(() => restarDias(hoyYmd(), 29));
  const [hasta, setHasta] = useState(() => hoyYmd());
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [sucursalId, setSucursalId] = useState('');
  const [agrupar, setAgrupar] = useState('');
  const [comparar, setComparar] = useState(false);
  const [res, setRes] = useState<Resultado | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [refPagina, alturaPagina] = useAlturaRestante<HTMLDivElement>();
  const movil = useEsMovil();

  const def = useMemo(() => catalogo.find((c) => c.clave === clave), [catalogo, clave]);
  const grupos = useMemo(() => [...new Set(catalogo.map((c) => c.grupo))], [catalogo]);

  useEffect(() => {
    api.get<Definicion[]>('/reports/negocio/catalogo').then((r) => setCatalogo(r.data)).catch(() => setError('No se pudo cargar la lista de reportes.'));
    api.get<Sucursal[]>('/branches').then((r) => setSucursales(Array.isArray(r.data) ? r.data : [])).catch(() => setSucursales([]));
  }, []);
  useEffect(() => { setAgrupar(def?.agrupar?.[0]?.valor ?? ''); if (!def?.comparable) setComparar(false); }, [def]);

  const parametros = useCallback(() => ({ desde, hasta, ...(sucursalId ? { sucursalId } : {}), ...(agrupar ? { agrupar } : {}), ...(comparar ? { comparar: 'si' } : {}) }), [desde, hasta, sucursalId, agrupar, comparar]);

  const generar = useCallback(async () => {
    setCargando(true); setError('');
    try { setRes((await api.get<Resultado>(`/reports/negocio/${clave}`, { params: parametros() })).data); }
    catch (e) { setRes(null); setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || MENSAJE_ERROR); }
    finally { setCargando(false); }
  }, [clave, parametros]);
  // Al cambiar de reporte se genera solo; los filtros se aplican con el botón.
  useEffect(() => { if (catalogo.length) void generar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [clave, catalogo.length]);

  async function excel() {
    try {
      const r = await api.get(`/reports/negocio/${clave}.xlsx`, { params: parametros(), responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = `${clave}-${desde}-a-${hasta}.xlsx`; a.click();
      URL.revokeObjectURL(url);
    } catch { setError('No se pudo descargar el Excel.'); }
  }

  return (
    <LayoutAdaptable titulo="Reportes del negocio">
      <style>{'@media print { body * { visibility: hidden } #reporte-imprimible, #reporte-imprimible * { visibility: visible } #reporte-imprimible { position: absolute; left: 0; top: 0; width: 100% } .no-imprimir { display: none } }'}</style>
      <div ref={refPagina} className={`mx-auto flex w-full max-w-[1366px] flex-col gap-2 px-4 py-2 text-content-1 ${movil ? '' : 'overflow-hidden'}`} style={movil ? undefined : { height: alturaPagina ?? 'calc(100vh - 92px)' }}>
        <div className="no-imprimir flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-lg font-bold leading-tight">Reportes del negocio</h1>
          <span className="flex flex-wrap gap-x-3 text-sm text-content-3"><Link to="/reports/generador" className="inline-flex items-center underline max-md:min-h-[44px]">Armar el mío</Link><Link to="/reports" className="inline-flex items-center underline max-md:min-h-[44px]">Reportes financieros y «a la medida»</Link></span>
        </div>

        <form className="no-imprimir flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void generar(); }} aria-label="Filtros del reporte">
          <label className="text-xs text-content-3">Reporte
            <select className={`${campo} mt-1 block w-64`} value={clave} onChange={(e) => setClave(e.target.value)}>
              {grupos.map((g) => <optgroup key={g} label={g}>{catalogo.filter((c) => c.grupo === g).map((c) => <option key={c.clave} value={c.clave}>{c.titulo}</option>)}</optgroup>)}
            </select>
          </label>
          <label className="text-xs text-content-3">Desde<input type="date" className={`${campo} mt-1 block`} value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></label>
          <label className="text-xs text-content-3">Hasta<input type="date" className={`${campo} mt-1 block`} value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} /></label>
          {sucursales.length > 1 ? (
            <label className="text-xs text-content-3">Sucursal
              <select className={`${campo} mt-1 block`} value={sucursalId} onChange={(e) => setSucursalId(e.target.value)}>
                <option value="">Todas</option>
                {sucursales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          ) : null}
          {def?.agrupar ? (
            <label className="text-xs text-content-3">Agrupar
              <select className={`${campo} mt-1 block`} value={agrupar} onChange={(e) => setAgrupar(e.target.value)}>
                {def.agrupar.map((a) => <option key={a.valor} value={a.valor}>{a.etiqueta}</option>)}
              </select>
            </label>
          ) : null}
          {def?.comparable ? <label className="flex items-center gap-1 pb-1 text-sm max-md:min-h-[44px]"><input type="checkbox" checked={comparar} onChange={(e) => setComparar(e.target.checked)} />Comparar con el periodo anterior</label> : null}
          <button type="submit" className={boton} disabled={cargando}>{cargando ? 'Generando…' : 'Generar'}</button>
          <button type="button" className={boton} onClick={() => void excel()} disabled={!res}>Excel</button>
          <button type="button" className={boton} onClick={() => window.print()} disabled={!res}>Imprimir / PDF</button>
        </form>
        {def ? <p className="no-imprimir text-xs text-content-3">{def.descripcion}</p> : null}
        {error ? <p role="alert" className="no-imprimir rounded px-2 py-1 text-sm !text-danger">{error}</p> : null}

        <div id="reporte-imprimible" className={`min-h-0 flex-1 ${movil ? 'overflow-x-auto' : 'overflow-auto'}`} aria-live="polite">
          {res ? (
            <>
              <h2 className="text-base font-semibold">{res.titulo}</h2>
              <p className="mb-1 text-xs text-content-3">Del {res.periodo.desde} al {res.periodo.hasta}</p>
              {res.nota ? <p className="mb-2 text-xs text-content-3">{res.nota}</p> : null}
              {res.filas.length === 0 ? <p className="py-4 text-sm text-content-3">No hay datos en este periodo.</p> : (
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">{res.titulo}</caption>
                  <thead className="text-xs text-content-3"><tr>{res.columnas.map((c) => <th key={c.clave} scope="col" className={`px-2 py-1 ${c.tipo === 'texto' ? '' : 'text-right'}`}>{c.etiqueta}</th>)}</tr></thead>
                  <tbody>
                    {res.filas.map((f, i) => (
                      <tr key={i} className="border-t border-line">{res.columnas.map((c) => <td key={c.clave} className={`px-2 py-1 ${c.tipo === 'texto' ? '' : 'text-right tabular-nums'}`}>{formatearCelda(f[c.clave], c.tipo)}</td>)}</tr>
                    ))}
                  </tbody>
                  {res.totales ? <tfoot><tr className="border-t-2 border-line font-semibold">{res.columnas.map((c) => <td key={c.clave} className={`px-2 py-1 ${c.tipo === 'texto' ? '' : 'text-right tabular-nums'}`}>{formatearCelda(res.totales![c.clave], c.tipo)}</td>)}</tr></tfoot> : null}
                </table>
              )}
            </>
          ) : cargando ? <p className="text-sm text-content-3">Generando…</p> : null}
        </div>
      </div>
    </LayoutAdaptable>
  );
}
