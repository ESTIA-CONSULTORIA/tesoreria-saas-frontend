import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../core/api/api';
import { formatoDiaYmd, formatoHora } from '../../core/utils/tiempo';
import { colorDiferencia, conSigno, ESTADOS_CORTE, money } from './cortes/tipos';

// «Historial de Turnos» del POS. ADMIN, GERENTE y SOPORTE ven TURNOS (con su diferencia y enlace al corte); la caja ve solo las ventas de
// SU turno abierto, sin diferencias.
interface Venta { id: string; folio?: string; total: number | string; status: string; createdAt?: string; items?: unknown[] }
const ESTADO_VENTA: Record<string, string> = { PAGADA: 'Pagada', ABIERTA: 'Abierta', CANCELADA: 'Cancelada', DEVUELTA: 'Devuelta', DEVOLUCION: 'Devolución' };

export function HistorialTurnos({ supervisor, turnoId, ventas }: { supervisor: boolean; turnoId?: string; ventas: Venta[] }) {
  const [turnos, setTurnos] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!supervisor) return;
    api.get('/pos/cortes')
      .then((r) => setTurnos(Array.isArray(r.data) ? r.data.slice(0, 30) : []))
      .catch((e) => { setTurnos([]); setError(e?.response?.data?.message || 'No se pudieron cargar los turnos.'); });
  }, [supervisor]);

  const th = 'px-4 py-2 text-left text-sm';
  const td = 'px-4 py-2 text-sm';
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{supervisor ? 'Historial de Turnos' : 'Ventas de tu turno'}</h3>
        {supervisor ? <Link to="/pos/cortes" className="text-sm underline !text-content-1">Abrir Cortes de caja</Link> : null}
      </div>
      {error ? <p role="alert" className="mb-2 text-sm !text-danger">{error}</p> : null}
      <div className="rounded-xl border !border-line !bg-nav overflow-hidden">
        {supervisor ? (
          <table className="w-full">
            <thead className="!bg-surface-1"><tr>{['Turno', 'Fecha', 'Cajera', 'Cierre', 'Estado', 'Ventas', 'Diferencia'].map((t) => <th key={t} scope="col" className={th}>{t}</th>)}</tr></thead>
            <tbody>
              {(turnos ?? []).map((t) => (
                <tr key={t.turnoId} className="border-t !border-line">
                  <td className={td}>{t.folio ?? '—'}</td>
                  <td className={td}>{formatoDiaYmd(t.fecha)}</td>
                  <td className={td}>{t.cajero}</td>
                  <td className={td}>{t.cerradoEn ? formatoHora(t.cerradoEn) : '—'}</td>
                  <td className={td}>{ESTADOS_CORTE[t.estado] ?? t.estado}</td>
                  <td className={td}>{t.estado === 'ABIERTO' ? '—' : money(t.totalVentas)}</td>
                  <td className={`${td} font-semibold ${t.diferencias ? colorDiferencia(t.diferencias.total) : ''}`}>{t.diferencias ? conSigno(t.diferencias.total) : '—'}</td>
                </tr>
              ))}
              {turnos && turnos.length === 0 ? <tr><td colSpan={7} className="px-4 py-8 text-center text-sm !text-content-3">No hay turnos.</td></tr> : null}
              {!turnos ? <tr><td colSpan={7} className="px-4 py-8 text-center text-sm !text-content-3">Cargando…</td></tr> : null}
            </tbody>
          </table>
        ) : (
          <table className="w-full">
            <thead className="!bg-surface-1"><tr>{['Folio', 'Hora', 'Artículos', 'Total', 'Estado'].map((t) => <th key={t} scope="col" className={th}>{t}</th>)}</tr></thead>
            <tbody>
              {(turnoId ? ventas : []).map((v) => (
                <tr key={v.id} className="border-t !border-line">
                  <td className={td}>{v.folio ?? '—'}</td>
                  <td className={td}>{v.createdAt ? formatoHora(v.createdAt) : '—'}</td>
                  <td className={td}>{v.items?.length ?? 0}</td>
                  <td className={td}>{money(v.total)}</td>
                  <td className={td}>{ESTADO_VENTA[v.status] ?? v.status}</td>
                </tr>
              ))}
              {!turnoId || ventas.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-sm !text-content-3">{turnoId ? 'Todavía no hay ventas en tu turno.' : 'Abre tu turno para ver tus ventas.'}</td></tr> : null}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
