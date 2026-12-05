import { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../core/layout/MainLayout';
import { api } from '../../core/api/api';

interface Config { correos: string[]; whatsapp: string[]; resumenDiario: boolean; alertas: boolean; hora: number; horasCorte: number; umbralFaltante: number }
interface Alerta { clave: string; severidad: 'alta' | 'media' | 'info'; titulo: string; detalle: string; sucursal?: string }
interface ResultadoEnvio { fecha: string; correos: Array<{ destino: string; enviado: boolean; motivo?: string }>; whatsapp: { enviado: boolean; motivo: string } | null }

const campo = 'w-full rounded border border-line bg-surface-1 px-2 py-1 text-sm text-content-1';
const boton = 'rounded border border-line bg-surface-1 px-3 py-1 text-sm font-semibold text-content-1 disabled:opacity-60';
const rotulo = 'mb-0.5 block text-xs text-content-3';
const ETIQUETA_SEVERIDAD = { alta: 'Urgente', media: 'Atención', info: 'Aviso' } as const;
const mensaje = (e: unknown, defecto: string) => (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message && typeof (e as any).response.data.message === 'string' ? (e as any).response.data.message : defecto;
const lista = (t: string) => t.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);

// Avisos al dueño: a quién se le manda, qué se manda (alertas y resumen del día) y a qué hora. El correo y el WhatsApp se activan en el servidor.
export default function AvisosPage() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [correos, setCorreos] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [alertas, setAlertas] = useState<Alerta[] | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [envio, setEnvio] = useState<ResultadoEnvio | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const c = (await api.get<Config>('/avisos/config')).data;
      setCfg(c); setCorreos(c.correos.join('\n')); setWhatsapp(c.whatsapp.join('\n'));
    } catch (e) { setMsg({ t: mensaje(e, 'No se pudo cargar la configuración.'), ok: false }); }
    api.get<{ alertas: Alerta[] }>('/avisos/alertas').then((r) => setAlertas(r.data.alertas)).catch(() => setAlertas([]));
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    setOcupado(true); setMsg(null);
    try {
      const c = (await api.put<Config>('/avisos/config', { ...cfg, correos: lista(correos), whatsapp: lista(whatsapp) })).data;
      setCfg(c); setCorreos(c.correos.join('\n')); setWhatsapp(c.whatsapp.join('\n'));
      setMsg({ t: 'Guardado.', ok: true });
    } catch (err) { setMsg({ t: mensaje(err, 'No se pudo guardar.'), ok: false }); }
    finally { setOcupado(false); }
  }

  async function enviar() {
    setOcupado(true); setMsg(null); setEnvio(null);
    try { setEnvio((await api.post<ResultadoEnvio>('/avisos/resumen/enviar', {})).data); }
    catch (err) { setMsg({ t: mensaje(err, 'No se pudo enviar el resumen.'), ok: false }); }
    finally { setOcupado(false); }
  }

  const cambia = (parcial: Partial<Config>) => setCfg((c) => (c ? { ...c, ...parcial } : c));

  return (
    <MainLayout>
      <div className="mx-auto grid w-full max-w-[1366px] gap-3 px-4 py-2 text-content-1 lg:grid-cols-2">
        <section aria-label="Configuración de avisos" className="rounded border border-line p-3">
          <h1 className="titulo-pagina text-lg font-bold">Avisos al dueño</h1>
          <p className="mb-2 text-xs text-content-3">Alertas de lo que pide tu atención y el resumen del día, directo a tu correo.</p>
          {cfg ? (
            <form onSubmit={guardar} className="grid gap-2">
              <label><span className={rotulo}>Correos (uno por línea)</span><textarea className={campo} rows={3} value={correos} onChange={(e) => setCorreos(e.target.value)} placeholder="dueno@tunegocio.mx" /></label>
              <label><span className={rotulo}>WhatsApp (uno por línea, con lada) — preparado, aún no se envía</span><textarea className={campo} rows={2} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+52 686 123 4567" /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.resumenDiario} onChange={(e) => cambia({ resumenDiario: e.target.checked })} />Mandar el resumen del día</label>
              <label><span className={rotulo}>Hora del resumen (hora local del negocio, 0 a 23)</span><input type="number" min={0} max={23} className={campo} value={cfg.hora} onChange={(e) => cambia({ hora: Number(e.target.value) })} /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.alertas} onChange={(e) => cambia({ alertas: e.target.checked })} />Mandar alertas cuando pase algo</label>
              <div className="grid grid-cols-2 gap-2">
                <label><span className={rotulo}>Avisar de un corte sin revisar después de (horas)</span><input type="number" min={1} max={72} className={campo} value={cfg.horasCorte} onChange={(e) => cambia({ horasCorte: Number(e.target.value) })} /></label>
                <label><span className={rotulo}>Faltante de caja que cuenta (pesos)</span><input type="number" min={1} className={campo} value={cfg.umbralFaltante} onChange={(e) => cambia({ umbralFaltante: Number(e.target.value) })} /></label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={boton} disabled={ocupado}>Guardar</button>
                <button type="button" className={boton} disabled={ocupado} onClick={() => void enviar()}>Enviar el resumen de hoy ahora</button>
              </div>
            </form>
          ) : <p className="text-sm text-content-3">Cargando…</p>}
          {msg ? <p role={msg.ok ? 'status' : 'alert'} className={`mt-2 text-sm ${msg.ok ? '!text-ok' : '!text-danger'}`}>{msg.t}</p> : null}
          {envio ? (
            <ul className="mt-2 space-y-1 text-sm" aria-label="Resultado del envío">
              {envio.correos.map((c) => <li key={c.destino} className={c.enviado ? '!text-ok' : '!text-danger'}>{c.destino}: {c.enviado ? 'enviado' : c.motivo}</li>)}
              {envio.whatsapp ? <li className="text-content-3">WhatsApp: {envio.whatsapp.motivo}</li> : null}
            </ul>
          ) : null}
        </section>

        <section aria-label="Alertas de ahora" className="rounded border border-line p-3">
          <h2 className="text-base font-semibold">Alertas de ahora</h2>
          <p className="mb-2 text-xs text-content-3">Faltantes repetidos, descuentos o cancelaciones raros, cortes sin revisar, inventario bajo mínimo y ventas por debajo de lo habitual.</p>
          {alertas === null ? <p className="text-sm text-content-3">Revisando…</p> : alertas.length === 0 ? <p className="text-sm !text-ok">Todo en orden: no hay alertas.</p> : (
            <ul className="space-y-2">
              {alertas.map((a) => (
                <li key={a.clave} className="rounded border border-line p-2 text-sm">
                  <span className={`mr-2 text-xs font-semibold ${a.severidad === 'alta' ? '!text-danger' : 'text-content-3'}`}>{ETIQUETA_SEVERIDAD[a.severidad]}</span>
                  <strong>{a.titulo}</strong>{a.sucursal ? <span className="text-content-3"> · {a.sucursal}</span> : null}
                  <p className="text-xs text-content-3">{a.detalle}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </MainLayout>
  );
}
