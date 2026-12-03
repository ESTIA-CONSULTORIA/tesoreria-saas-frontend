import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../../../core/api/api';
import { Boton } from '../../../core/components/Boton';
import { Impresion } from '../../../core/components/Impresion';
import { formatoDiaYmd, fechaYmd, sumarDiasYmd } from '../../../core/utils/tiempo';
import { money } from './tipos';

const VISTAS = [
  ['porDia', 'Por día'], ['porTurno', 'Por turno'], ['porSucursal', 'Por sucursal'], ['porProducto', 'Por producto'], ['porCategoria', 'Por categoría'],
  ['porHora', 'Por hora'], ['porCajera', 'Faltantes y sobrantes'], ['movimientos', 'Retiros y depósitos'], ['cancelaciones', 'Cancelaciones'],
] as const;
type Vista = (typeof VISTAS)[number][0];

type Columna = [string, (f: any) => ReactNode, boolean?];
const DINERO: Columna[] = [['Efectivo', (f) => money(f.efectivo), true], ['Débito', (f) => money(f.debito), true], ['Crédito', (f) => money(f.credito), true], ['Transferencia', (f) => money(f.transferencia), true], ['Total', (f) => money(f.total), true], ['Tickets', (f) => f.tickets, true]];
const COLUMNAS: Record<Vista, Columna[]> = {
  porDia: [['Fecha', (f) => formatoDiaYmd(f.fecha)], ...DINERO],
  porSucursal: [['Sucursal', (f) => f.sucursal], ...DINERO],
  porTurno: [['Turno', (f) => f.folio ?? '—'], ['Fecha', (f) => formatoDiaYmd(f.fecha)], ['Cajera', (f) => f.cajero], ...DINERO, ['Diferencia', (f) => (f.diferencia === null ? '—' : money(f.diferencia)), true]],
  porProducto: [['Producto', (f) => f.nombre], ['Categoría', (f) => f.categoria], ['Cantidad', (f) => f.cantidad, true], ['Importe sin IVA', (f) => money(f.importe), true]],
  porCategoria: [['Categoría', (f) => f.categoria], ['Cantidad', (f) => f.cantidad, true], ['Importe sin IVA', (f) => money(f.importe), true]],
  porHora: [['Hora', (f) => `${String(f.hora).padStart(2, '0')}:00`], ['Tickets', (f) => f.tickets, true], ['Total', (f) => money(f.total), true]],
  porCajera: [['Cajera', (f) => f.cajero], ['Cortes', (f) => f.cortes, true], ['Faltantes', (f) => money(f.faltantes), true], ['Sobrantes', (f) => money(f.sobrantes), true], ['Neto', (f) => money(f.neto), true]],
  movimientos: [['Fecha', (f) => formatoDiaYmd(f.fecha)], ['Turno', (f) => f.turno ?? '—'], ['Tipo', (f) => f.tipo], ['Monto', (f) => money(f.monto), true], ['Motivo', (f) => f.motivo], ['Cajera', (f) => f.cajero], ['Autorizó', (f) => f.autorizo || '—']],
  cancelaciones: [['Folio', (f) => f.folio], ['Fecha', (f) => formatoDiaYmd(f.fecha)], ['Turno', (f) => f.turno ?? '—'], ['Cajera', (f) => f.cajero], ['Total', (f) => money(f.total), true], ['Motivo', (f) => f.motivo || '—']],
};

// La columna de dólares (en pesos) solo aparece si el periodo los tuvo.
function Tabla({ vista, filas, conDolares }: { vista: Vista; filas: any[]; conDolares?: boolean }) {
  const base = COLUMNAS[vista];
  const i = base.findIndex(([t]) => t === 'Total');
  const columnas: Columna[] = conDolares && DINERO.every((c) => base.includes(c)) ? [...base.slice(0, i), ['Dólares', (f) => money(f.dolares), true], ...base.slice(i)] : base;
  return (
    <table className="w-full text-xs">
      <thead className="sticky top-0 bg-surface-1 text-content-3">
        <tr>{columnas.map(([t, , derecha]) => <th key={t} scope="col" className={`px-2 py-1.5 font-medium ${derecha ? 'text-right' : 'text-left'}`}>{t}</th>)}</tr>
      </thead>
      <tbody>
        {filas.map((f, i) => (
          <tr key={i} className="border-t border-line text-content-1">{columnas.map(([t, valor, derecha]) => <td key={t} className={`px-2 py-1 ${derecha ? 'text-right' : ''}`}>{valor(f)}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

export function ReportesCaja() {
  const hoy = fechaYmd();
  const [desde, setDesde] = useState(sumarDiasYmd(hoy, -30));
  const [hasta, setHasta] = useState(hoy);
  const [vista, setVista] = useState<Vista>('porDia');
  const [datos, setDatos] = useState<any>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [imprimir, setImprimir] = useState(false);

  useEffect(() => {
    setCargando(true);
    setError('');
    api.get('/pos/cortes/reporte', { params: { desde, hasta } })
      .then((r) => setDatos(r.data))
      .catch((e) => { setDatos(null); setError(e?.response?.data?.message || 'No se pudo cargar el reporte.'); })
      .finally(() => setCargando(false));
  }, [desde, hasta]);

  async function excel() {
    try {
      const r = await api.get('/pos/cortes/reporte.xlsx', { params: { desde, hasta }, responseType: 'blob' });
      const url = URL.createObjectURL(r.data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-caja-${desde}-a-${hasta}.xlsx`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      setError('No se pudo generar el archivo de Excel.');
    }
  }

  const filas: any[] = datos?.[vista] ?? [];
  const campo = 'rounded-md border border-line bg-surface-2 px-2 py-1 text-xs text-content-1';
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface-1">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 text-xs text-content-3">
        <label htmlFor="rep-desde">Desde</label>
        <input id="rep-desde" type="date" value={desde} max={hasta} onChange={(e) => e.target.value && setDesde(e.target.value)} className={campo} />
        <label htmlFor="rep-hasta">Hasta</label>
        <input id="rep-hasta" type="date" value={hasta} min={desde} onChange={(e) => e.target.value && setHasta(e.target.value)} className={campo} />
        <label htmlFor="rep-vista">Ver</label>
        <select id="rep-vista" value={vista} onChange={(e) => setVista(e.target.value as Vista)} className={campo}>
          {VISTAS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
        <span className="ml-auto flex gap-2">
          <Boton variante="secundario" tamano="sm" confirma={false} onClick={() => void excel()} disabled={!datos}>Descargar Excel</Boton>
          <Boton variante="secundario" tamano="sm" confirma={false} onClick={() => setImprimir(true)} disabled={!datos}>Imprimir / PDF</Boton>
        </span>
      </div>
      {datos ? (
        <div className="grid grid-cols-6 gap-2 border-b border-line px-3 py-2 text-xs">
          {([['Efectivo', money(datos.resumen.efectivo)], ['Débito', money(datos.resumen.debito)], ['Crédito', money(datos.resumen.credito)], ['Transferencia', money(datos.resumen.transferencia)], ...(datos.resumen.dolares ? [['Dólares (en pesos)', money(datos.resumen.dolares)]] : []), ['Total vendido', money(datos.resumen.total)], ['Tickets', datos.resumen.tickets]] as Array<[string, ReactNode]>).map(([t, v]) => (
            <div key={t}><div className="text-content-3">{t}</div><div className="text-sm font-semibold text-content-1">{v}</div></div>
          ))}
        </div>
      ) : null}
      {error ? <div role="alert" className="m-2 rounded-lg border border-danger px-3 py-2 text-xs text-danger">{error}</div> : null}
      <div className="min-h-0 flex-1 overflow-auto">
        {cargando ? <p className="p-4 text-xs text-content-2">Cargando…</p> : filas.length ? <Tabla vista={vista} filas={filas} conDolares={!!datos?.resumen?.dolares} /> : <p className="p-6 text-center text-xs text-content-2">Sin datos en el periodo.</p>}
      </div>
      {imprimir && datos ? (
        <Impresion formato="carta" onFin={() => setImprimir(false)}>
          <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" className="imp-logo" />
          <div className="imp-centro imp-negrita imp-titulo">Reporte de caja · {formatoDiaYmd(desde)} a {formatoDiaYmd(hasta)}</div>
          {VISTAS.filter(([v]) => (datos[v] ?? []).length).map(([v, n]) => (<div key={v}><div className="imp-seccion">{n}</div><Tabla vista={v} filas={datos[v]} conDolares={!!datos.resumen?.dolares} /></div>))}
          <div className="imp-centro imp-pie">Documento interno sin validez fiscal</div>
        </Impresion>
      ) : null}
    </div>
  );
}
