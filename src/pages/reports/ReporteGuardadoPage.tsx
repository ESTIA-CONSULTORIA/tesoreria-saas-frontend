import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { api } from '../../core/api/api';
import { usePuede } from '../../core/hooks/usePuede';
import { useConfirm } from '../../core/components/confirmContext';
import GraficaReporte from './GraficaReporte';
import { anotarUso } from './centroLogic';
import { boton, EncabezadoReportes, mensajeDe, useUsoReportes } from './marcoReportes';
import { formatearCelda } from './reportesNegocioLogic';

interface Anterior { id: string; nombre: string; spec: Record<string, string> }
interface Resultado { titulo: string; periodo: { nombre: string; desde: string; hasta: string }; filas: Array<{ etiqueta: string; valor: number }>; esDinero: boolean }

// Reportes que se guardaron en «a la medida»: se siguen abriendo con las mismas reglas con las que se armaron. Los nuevos se hacen en el generador.
export default function ReporteGuardadoPage() {
  const [params] = useSearchParams();
  const id = params.get('id');
  const navegar = useNavigate();
  const confirmar = useConfirm();
  const puedeBorrar = usePuede('reportes', 'crear');
  const [, cambiarUso] = useUsoReportes();
  const [reporte, setReporte] = useState<Anterior | null>(null);
  const [res, setRes] = useState<Resultado | null>(null);
  const [error, setError] = useState('');
  const pedido = useRef('');

  useEffect(() => {
    if (!id || pedido.current === id) return;
    pedido.current = id;
    void (async () => {
      try {
        const lista = (await api.get<Anterior[]>('/reports/builder/plantillas')).data;
        const x = lista.find((p) => p.id === id);
        if (!x) { setError('Ese reporte ya no existe.'); return; }
        setReporte(x);
        setRes((await api.post<Resultado>('/reports/builder/ejecutar', x.spec)).data);
        cambiarUso((u) => anotarUso(u, `anterior:${id}`));
      } catch (e) { setError(mensajeDe(e, 'No se pudo generar el reporte.')); }
    })();
  }, [id, cambiarUso]);

  async function borrar() {
    if (!reporte || !(await confirmar({ titulo: 'Borrar reporte', mensaje: `¿Borrar «${reporte.nombre}»?`, textoConfirmar: 'Borrar', destructiva: true }))) return;
    try { await api.delete(`/reports/builder/plantillas/${reporte.id}`); navegar('/reports?c=Mis%20reportes'); } catch (e) { setError(mensajeDe(e, 'No se pudo borrar.')); }
  }

  const fmt = (n: number) => formatearCelda(n, res?.esDinero ? 'dinero' : 'numero');
  return (
    <LayoutAdaptable titulo="Reporte guardado">
      <div className="mx-auto flex w-full max-w-[1366px] flex-col gap-2 px-4 py-2 text-content-1">
        <EncabezadoReportes titulo={reporte?.nombre ?? 'Reporte guardado'}>
          <button type="button" className={boton} disabled={!res} onClick={() => window.print()}>Imprimir / PDF</button>
          {puedeBorrar ? <button type="button" className={boton} disabled={!reporte} onClick={() => void borrar()}>Borrar</button> : null}
        </EncabezadoReportes>
        {error ? <p role="alert" className="text-sm !text-danger">{error}</p> : null}
        {res ? (
          <>
            <p className="text-xs text-content-2">{res.titulo} · {res.periodo.nombre} ({res.periodo.desde} al {res.periodo.hasta})</p>
            {res.filas.length === 0 ? <p className="py-3 text-sm text-content-2">No hay datos en ese periodo.</p> : (
              <div className="grid gap-3 lg:grid-cols-2">
                <GraficaReporte grafica={{ tipo: 'barras', x: 'etiqueta', y: 'valor' }} filas={res.filas.map((f) => ({ ...f }))} etiquetaY="Valor" alto={320} />
                <div className="sin-barra max-h-[60vh] overflow-auto">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">{res.titulo}</caption>
                    <thead className="sticky top-0 bg-bg text-xs text-content-2"><tr><th scope="col" className="px-2 py-1">Grupo</th><th scope="col" className="px-2 py-1 text-right">Valor</th></tr></thead>
                    <tbody>{res.filas.map((f) => <tr key={f.etiqueta} className="border-t border-line"><td className="px-2 py-1">{f.etiqueta}</td><td className="px-2 py-1 text-right tabular-nums">{fmt(f.valor)}</td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : error ? null : <p className="text-sm text-content-2">{id ? 'Generando…' : 'No elegiste ningún reporte. Entra a «Centro de reportes» y abre uno de «Mis reportes».'}</p>}
      </div>
    </LayoutAdaptable>
  );
}
