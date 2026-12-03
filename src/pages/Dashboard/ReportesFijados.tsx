import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../core/api/api';
import GraficaReporte, { type DatosGrafica } from '../reports/GraficaReporte';
import { formatearCelda } from '../reports/reportesNegocioLogic';

interface Resultado { columnas: Array<{ clave: string; etiqueta: string; tipo: 'texto' | 'fecha' | 'numero' | 'dinero' | 'porcentaje' }>; filas: Array<Record<string, string | number | null>>; totales: Record<string, string | number | null> | null; definicion: { grafica: DatosGrafica } }
interface Fijado { id: string; nombre: string; resultado?: Resultado; error?: string }

// Los reportes que el cliente fijó desde el generador: tarjetas, gráficas o una tabla corta. Si no hay ninguno, no ocupa lugar.
export default function ReportesFijados() {
  const [lista, setLista] = useState<Fijado[]>([]);
  useEffect(() => { api.get<Fijado[]>('/reports/generador/fijados').then((r) => setLista(Array.isArray(r.data) ? r.data : [])).catch(() => setLista([])); }, []);
  if (lista.length === 0) return null;
  return (
    <section aria-label="Mis reportes fijados" className="mb-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {lista.map((f) => {
        const r = f.resultado;
        const g = r?.definicion.grafica;
        return (
          <article key={f.id} className="rounded border border-line p-3 text-content-1">
            <h3 className="mb-1 flex items-baseline justify-between gap-2 text-sm font-semibold"><span>{f.nombre}</span><Link to={`/reports/generador?id=${f.id}`} className="inline-flex items-center text-xs font-normal text-content-2 underline max-md:min-h-[44px]">Editar</Link></h3>
            {f.error ? <p className="text-xs !text-danger">{f.error}</p> : r ? (
              g && g.tipo !== 'ninguna' ? <GraficaReporte grafica={g} filas={r.filas} totales={r.totales} etiquetaY={r.columnas.find((c) => c.clave === g.y)?.etiqueta} alto={170} /> : (
                <table className="w-full text-left text-xs">
                  <thead className="text-content-2"><tr>{r.columnas.slice(0, 4).map((c) => <th key={c.clave} scope="col" className="py-0.5">{c.etiqueta}</th>)}</tr></thead>
                  <tbody>{r.filas.slice(0, 5).map((fila, i) => <tr key={i} className="border-t border-line">{r.columnas.slice(0, 4).map((c) => <td key={c.clave} className="py-0.5">{formatearCelda(fila[c.clave], c.tipo === 'fecha' ? 'texto' : c.tipo)}</td>)}</tr>)}</tbody>
                </table>
              )
            ) : null}
          </article>
        );
      })}
    </section>
  );
}
