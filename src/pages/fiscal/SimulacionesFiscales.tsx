import { useEffect, useState } from 'react';
import { api } from '../../core/api/api';
import { fechaYmd } from '../../core/utils/tiempo';
import { mensajeErrorApi } from './fiscalLogic';

// Simulaciones SIN validez fiscal (todavía no hay PAC): factura global de público en general y CFDI de nómina. Calculan con datos reales,
// descargan un XML sin sello y no guardan nada.
const dinero = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
const campo = 'rounded border border-line bg-surface-1 px-2 py-1 text-xs text-content-1';
const boton = 'rounded border border-line px-3 py-1 text-xs font-semibold text-content-1 disabled:opacity-60';

function descargar(nombre: string, xml: string) {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function FacturaGlobalSimulada() {
  const hoy = fechaYmd();
  const [empresas, setEmpresas] = useState<Array<{ id: string; tradeName?: string; legalName?: string }>>([]);
  const [f, setF] = useState({ companyId: '', desde: `${hoy.slice(0, 7)}-01`, hasta: hoy, periodicidad: 'mensual' });
  const [r, setR] = useState<any>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    api.get('/companies').then((res) => {
      const lista = Array.isArray(res.data) ? res.data : [];
      setEmpresas(lista);
      setF((v) => ({ ...v, companyId: v.companyId || lista[0]?.id || '' }));
    }).catch(() => setEmpresas([]));
  }, []);

  async function simular() {
    setError(''); setR(null); setCargando(true);
    try { setR((await api.get('/facturacion/global/simulacion', { params: f })).data); }
    catch (e) { setError(mensajeErrorApi(e, 'No se pudo calcular la factura global.')); }
    finally { setCargando(false); }
  }

  return (
    <details className="rounded border border-line px-3 py-1.5">
      <summary className="cursor-pointer text-sm text-content-1">Factura global de público en general (simulación, sin validez fiscal)</summary>
      <div className="mt-2 flex flex-wrap items-end gap-2 text-xs text-content-3">
        <label>Empresa
          <select value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })} className={`${campo} mt-1 block w-52`}>
            {empresas.map((c) => <option key={c.id} value={c.id}>{c.tradeName || c.legalName}</option>)}
          </select>
        </label>
        <label>Desde<input type="date" value={f.desde} max={f.hasta} onChange={(e) => setF({ ...f, desde: e.target.value })} className={`${campo} mt-1 block`} /></label>
        <label>Hasta<input type="date" value={f.hasta} min={f.desde} onChange={(e) => setF({ ...f, hasta: e.target.value })} className={`${campo} mt-1 block`} /></label>
        <label>Periodicidad
          <select value={f.periodicidad} onChange={(e) => setF({ ...f, periodicidad: e.target.value })} className={`${campo} mt-1 block`}>
            <option value="diaria">Diaria</option><option value="semanal">Semanal</option><option value="quincenal">Quincenal</option><option value="mensual">Mensual</option>
          </select>
        </label>
        <button type="button" className={boton} onClick={() => void simular()} disabled={cargando || !f.companyId}>{cargando ? 'Calculando…' : 'Calcular simulación'}</button>
      </div>
      {error ? <p role="alert" className="mt-2 text-xs text-danger">{error}</p> : null}
      {r ? (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-content-1" data-testid="global-resultado">
          <span>{r.ventas} venta(s) · subtotal {dinero(r.totales.subtotal)} · IVA {dinero(r.totales.impuestos)} · <strong>total {dinero(r.totales.total)}</strong></span>
          {r.faltantes.length ? <span className="text-content-3">Falta para timbrar: {r.faltantes.join(', ')}</span> : null}
          <button type="button" className={boton} disabled={!r.ventas} onClick={() => descargar(`factura-global-SIMULADA-${r.desde}-a-${r.hasta}.xml`, r.xml)}>Descargar XML sin validez</button>
        </div>
      ) : null}
    </details>
  );
}

export function CfdiNominaSimulado({ runId }: { runId: string }) {
  const [r, setR] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { setR(null); setError(''); }, [runId]);
  async function simular() {
    setError('');
    try { setR((await api.get(`/payroll/runs/${runId}/cfdi-simulado`)).data); }
    catch (e) { setError(mensajeErrorApi(e, 'No se pudo generar la simulación.')); }
  }
  return (
    <div className="mt-3 text-xs text-content-1">
      <button type="button" className={boton} onClick={() => void simular()}>CFDI de nómina (simulación, sin validez fiscal)</button>
      {error ? <p role="alert" className="mt-1 text-danger">{error}</p> : null}
      {r ? (
        <ul className="mt-2 max-h-40 overflow-y-auto" data-testid="cfdi-nomina-resultado">
          {r.recibos.length === 0 ? <li className="text-content-3">La corrida no tiene personas.</li> : r.recibos.map((x: any) => (
            <li key={x.employeeId} className="flex flex-wrap items-center gap-2 border-b border-line py-1">
              <span className="min-w-0 flex-1">{x.empleado} · neto {dinero(x.neto)}{x.faltantes.length ? <span className="text-content-3"> · falta: {x.faltantes.join(', ')}</span> : null}</span>
              <button type="button" className={boton} onClick={() => descargar(`nomina-SIMULADA-${x.empleado.replace(/\s+/g, '-')}.xml`, x.xml)}>XML</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
