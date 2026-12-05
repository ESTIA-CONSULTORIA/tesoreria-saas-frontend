import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../core/api/api';
import { dinero, duracion, entero, fechaCorta, nombreForma, NOMBRE_ESTADO_TICKET, textoVariacion, type AlertaVista } from './ejecutivoLogic';

// ── tipos del resumen (los datos salen del servidor, del negocio de la sesión) ──
export interface Resumen {
  generadoEn: string; fecha: string; hora: string; sucursalId: string | null; sucursales: Array<{ id: string; name: string }>;
  hoy: { ventas: number; tickets: number; ticketPromedio: number; devoluciones: number; neta: number; propinas: number; foodCost: { ingreso: number; costo: number; porcentaje: number }; formasPago: Array<{ forma: string; monto: number }> };
  comparativos: Array<{ clave: string; etiqueta: string; fecha: string; ventasDia: number; ventasHastaAhora: number; tickets: number; variacionPct: number | null }>;
  ranking: Array<{ sucursalId: string; nombre: string; ventas: number; tickets: number; ticketPromedio: number; turnosAbiertos: number; cuentasAbiertas: number }>;
  turnosAbiertos: Array<{ id: string; folio: string | null; cajera: string; sucursal: string; minutos: number; ventas: number }>;
  cuentasAbiertas: Array<{ id: string; folio: string; mesa: number | null; atiende: string; sucursal: string; total: number; minutos: number }>;
  cortesPendientes: Array<{ turnoId: string; folio: string | null; cajera: string; sucursal: string; fecha: string; estado: string; ventas: number; diferenciaTotal: number | null }>;
  alertas: AlertaVista[];
  inventario: { bajoMinimo: number; top: Array<{ nombre: string; existencia: number; minimo: number }> };
  facturacion: { modo: string; conValidezFiscal: boolean; pedirFacturaDisponible: boolean; facturasHoy: number };
  // Solo cuando hoy no hay ventas. Puede faltar si el servidor aún no lo envía.
  ultimoDia?: { fecha: string; neta: number; tickets: number } | null;
}

const tarjeta = 'min-w-0 break-words rounded-lg border border-line bg-surface-1 p-3';
const boton = 'min-h-[44px] rounded-lg border border-line bg-surface-1 px-4 text-sm font-semibold text-content-1 disabled:opacity-60';
const mensajeDe = (e: unknown, d: string) => { const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message; return typeof m === 'string' && m ? m : d; };

function Dato({ titulo, valor, sub }: { titulo: string; valor: string; sub?: string }) {
  return <div className="min-w-0 break-words rounded-lg border border-line bg-surface-1 px-3 py-2"><p className="text-xs text-content-3">{titulo}</p><p className="text-lg font-bold tabular-nums text-content-1">{valor}</p>{sub ? <p className="text-xs text-content-3">{sub}</p> : null}</div>;
}

// Para que una pantalla sin datos de hoy no quede vacía: el último día que sí hubo ventas y a dónde ir.
function UltimoDia({ r, alVerTickets }: { r: Resumen; alVerTickets: (fecha: string) => void }) {
  const u = r.ultimoDia;
  return (
    <section className={tarjeta} aria-label="Último día con ventas">
      <h2 className="mb-1 text-sm font-semibold">{u ? `Último día con ventas: ${fechaCorta(u.fecha)}` : 'Mientras tanto'}</h2>
      {u ? <p className="mb-2 text-sm"><strong className="text-lg tabular-nums">{dinero(u.neta)}</strong> en {entero(u.tickets)} ticket(s)</p> : null}
      <div className="grid grid-cols-1 gap-2">
        {u ? <button type="button" className={boton} onClick={() => alVerTickets(u.fecha)}>Ver tickets de ese día</button> : null}
        <Link className={`${boton} flex items-center justify-center`} to="/reports">Centro de reportes</Link>
      </div>
    </section>
  );
}

// ───────── HOY ─────────
export function VistaHoy({ r, alAlertas, alCortes, alVerTickets }: { r: Resumen; alAlertas: () => void; alCortes: () => void; alVerTickets: (fecha: string) => void }) {
  const maximo = Math.max(1, ...r.hoy.formasPago.map((f) => f.monto));
  return (
    <div className="grid grid-cols-1 gap-3">
      <p className="text-xs text-content-3">Hoy {fechaCorta(r.fecha)} · actualizado a las {r.hora}{r.sucursalId ? ` · ${r.sucursales.find((s) => s.id === r.sucursalId)?.name ?? ''}` : ' · todas las sucursales'}</p>
      {r.alertas.length > 0 ? <button type="button" onClick={alAlertas} className={`${tarjeta} text-left !border-danger`}><span className="font-semibold !text-danger">{r.alertas.length} alerta(s) que piden tu atención</span><span className="block text-xs text-content-3">{r.alertas[0].titulo}</span></button> : null}
      {r.cortesPendientes.length > 0 ? <button type="button" onClick={alCortes} className={`${tarjeta} min-h-[44px] text-left font-semibold`}>{r.cortesPendientes.length} corte(s) por aprobar →</button> : null}
      {r.hoy.tickets === 0 ? <UltimoDia r={r} alVerTickets={alVerTickets} /> : null}
      <div className="grid grid-cols-2 gap-2">
        <Dato titulo="Ventas netas" valor={dinero(r.hoy.neta)} sub={r.hoy.devoluciones ? `Devoluciones ${dinero(r.hoy.devoluciones)}` : undefined} />
        <Dato titulo="Tickets" valor={entero(r.hoy.tickets)} sub={`Promedio ${dinero(r.hoy.ticketPromedio)}`} />
        <Dato titulo="Propinas" valor={dinero(r.hoy.propinas)} />
        <Dato titulo="Costo de insumos hoy" valor={`${r.hoy.foodCost.porcentaje.toLocaleString('es-MX', { maximumFractionDigits: 1 })} %`} sub={`Costo ${dinero(r.hoy.foodCost.costo)}`} />
      </div>
      <section className={tarjeta} aria-label="Comparativos">
        <h2 className="mb-1 text-sm font-semibold">Comparado a esta misma hora</h2>
        <ul className="grid grid-cols-3 gap-2">
          {r.comparativos.map((c) => { const v = textoVariacion(c.variacionPct); return (
            <li key={c.clave} className="min-w-0" title={`Día completo ${dinero(c.ventasDia)}`}>
              <p className="text-xs text-content-2">{c.etiqueta}</p>
              <p className={`${v.sube === null ? 'text-xs text-content-3' : v.sube ? 'text-sm font-bold !text-ok' : 'text-sm font-bold !text-danger'}`}>{v.texto}</p>
              <p className="text-xs tabular-nums text-content-3">{fechaCorta(c.fecha)} · {dinero(c.ventasHastaAhora)}</p>
            </li>
          ); })}
        </ul>
      </section>
      <section className={tarjeta} aria-label="Formas de pago">
        <h2 className="mb-1 text-sm font-semibold">Por forma de pago</h2>
        {r.hoy.formasPago.length === 0 ? <p className="text-xs text-content-3">Todavía no hay ventas hoy.</p> : r.hoy.formasPago.map((f) => (
          <div key={f.forma} className="mb-1"><div className="flex justify-between text-sm"><span>{nombreForma(f.forma)}</span><span className="tabular-nums">{dinero(f.monto)}</span></div><div className="h-1.5 rounded bg-line"><div className="h-1.5 rounded bg-accent" style={{ width: `${Math.max(3, (f.monto / maximo) * 100)}%` }} /></div></div>
        ))}
      </section>
      <section className={tarjeta} aria-label="Turnos abiertos">
        <h2 className="mb-1 text-sm font-semibold">Turnos abiertos ({r.turnosAbiertos.length})</h2>
        {r.turnosAbiertos.length === 0 ? <p className="text-xs text-content-3">No hay turnos abiertos.</p> : r.turnosAbiertos.map((t) => <p key={t.id} className="flex justify-between gap-2 border-t border-line py-1 text-sm first:border-0"><span>{t.cajera}<span className="block text-xs text-content-3">{t.sucursal} · lleva {duracion(t.minutos)}</span></span><strong className="tabular-nums">{dinero(t.ventas)}</strong></p>)}
      </section>
      <section className={tarjeta} aria-label="Cuentas abiertas">
        <h2 className="mb-1 text-sm font-semibold">Cuentas abiertas ahora ({r.cuentasAbiertas.length})</h2>
        {r.cuentasAbiertas.length === 0 ? <p className="text-xs text-content-3">No hay cuentas abiertas.</p> : r.cuentasAbiertas.map((c) => <p key={c.id} className="flex justify-between gap-2 border-t border-line py-1 text-sm first:border-0"><span>{c.mesa ? `Mesa ${c.mesa}` : c.folio} · {c.atiende}<span className="block text-xs text-content-3">{c.sucursal} · hace {duracion(c.minutos)}</span></span><strong className="tabular-nums">{dinero(c.total)}</strong></p>)}
      </section>
    </div>
  );
}

// ───────── SUCURSALES ─────────
export function VistaSucursales({ r, alFiltrar, alVerTickets }: { r: Resumen; alFiltrar: (id: string) => void; alVerTickets: (fecha: string) => void }) {
  return (
    <div className="grid grid-cols-1 gap-3">
      {r.sucursales.length > 1 ? (
        <label className="text-xs text-content-3">Ver
          <select className="mt-1 block min-h-[44px] w-full rounded-lg border border-line bg-surface-1 px-2 text-sm text-content-1" value={r.sucursalId ?? ''} onChange={(e) => alFiltrar(e.target.value)}>
            <option value="">Todas las sucursales</option>{r.sucursales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      ) : null}
      <ol className="grid grid-cols-1 gap-2" aria-label="Ranking de sucursales">
        {r.ranking.map((s) => (
          <li key={s.sucursalId} className={tarjeta}>
            <div className="flex items-baseline justify-between gap-2"><span className="font-semibold">{s.nombre}</span><strong className="tabular-nums">{dinero(s.ventas)}</strong></div>
            <p className="text-xs text-content-3">{entero(s.tickets)} tickets · promedio {dinero(s.ticketPromedio)} · {s.turnosAbiertos} turno(s) abierto(s) · {s.cuentasAbiertas} cuenta(s) abierta(s)</p>
          </li>
        ))}
      </ol>
      {r.ranking.every((s) => s.tickets === 0) ? <UltimoDia r={r} alVerTickets={alVerTickets} /> : null}
    </div>
  );
}

// ───────── CORTES PENDIENTES (aprobar / pedir corrección / chat con evidencia) ─────────
interface Mensaje { id: string; userName?: string; role?: string; message: string; createdAt: string; adjuntoNombre?: string; adjuntoTipo?: string }
interface DetalleCorte { folioCorte?: string | null; esperado?: { total: number }; declarado?: { total: number } | null; diferencias?: { total: number } | null; revision?: { estado: string } }

export function VistaCortes({ r, puedeRevisar, alCambiar, alVerTickets }: { r: Resumen; puedeRevisar: boolean; alCambiar: () => void; alVerTickets: (fecha: string) => void }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  return (
    <div className="grid grid-cols-1 gap-2">
      {r.cortesPendientes.length === 0 ? <p className="text-sm text-content-3">No hay cortes pendientes de revisar. 👌</p> : null}
      {r.cortesPendientes.length === 0 ? <UltimoDia r={r} alVerTickets={alVerTickets} /> : null}
      {r.cortesPendientes.map((c) => (
        <div key={c.turnoId} className={tarjeta}>
          <button type="button" className="min-h-[44px] w-full text-left" onClick={() => setAbierto(abierto === c.turnoId ? null : c.turnoId)} aria-expanded={abierto === c.turnoId}>
            <span className="flex items-baseline justify-between gap-2"><span className="font-semibold">{c.folio ?? 'Corte'} · {c.cajera}</span><span className={`text-xs ${c.estado === 'CORRECCION' ? '!text-danger' : 'text-content-3'}`}>{c.estado === 'CORRECCION' ? 'En corrección' : 'Por revisar'}</span></span>
            <span className="block text-xs text-content-3">{c.sucursal} · {fechaCorta(c.fecha)} · ventas {dinero(c.ventas)}{c.diferenciaTotal !== null ? ` · diferencia ${dinero(c.diferenciaTotal)}` : ''}</span>
          </button>
          {abierto === c.turnoId ? <DetalleDeCorte turnoId={c.turnoId} puedeRevisar={puedeRevisar} alCambiar={alCambiar} /> : null}
        </div>
      ))}
    </div>
  );
}

function DetalleDeCorte({ turnoId, puedeRevisar, alCambiar }: { turnoId: string; puedeRevisar: boolean; alCambiar: () => void }) {
  const [d, setD] = useState<DetalleCorte | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => {
    api.get<DetalleCorte>(`/pos/cortes/${turnoId}`).then((x) => setD(x.data)).catch((e) => setMsg({ t: mensajeDe(e, 'No se pudo abrir el corte.'), ok: false }));
    api.get<Mensaje[]>(`/pos-chat/${turnoId}/messages`).then((x) => setMensajes(Array.isArray(x.data) ? x.data : [])).catch(() => setMensajes([]));
  }, [turnoId]);
  useEffect(() => { cargar(); }, [cargar]);

  async function revisar(accion: 'APROBAR' | 'CORRECCION') {
    if (accion === 'CORRECCION' && motivo.trim().length < 3) { setMsg({ t: 'Escribe qué hay que corregir.', ok: false }); return; }
    setOcupado(true); setMsg(null);
    try { await api.post(`/pos/cortes/${turnoId}/revision`, { accion, ...(accion === 'CORRECCION' ? { motivo: motivo.trim() } : {}) }); setMsg({ t: accion === 'APROBAR' ? 'Corte aprobado.' : 'Se pidió la corrección.', ok: true }); setPidiendo(false); setMotivo(''); cargar(); alCambiar(); }
    catch (e) { setMsg({ t: mensajeDe(e, 'No se pudo guardar.'), ok: false }); } finally { setOcupado(false); }
  }
  async function enviar() {
    if (!texto.trim()) return;
    setOcupado(true);
    try { await api.post(`/pos-chat/${turnoId}/messages`, { message: texto.trim() }); setTexto(''); cargar(); } catch (e) { setMsg({ t: mensajeDe(e, 'No se pudo enviar.'), ok: false }); } finally { setOcupado(false); }
  }
  async function verFoto(id: string) {
    try { const x = await api.get(`/pos-chat/${turnoId}/messages/${id}/adjunto`, { responseType: 'blob' }); setFoto(URL.createObjectURL(x.data)); } catch (e) { setMsg({ t: mensajeDe(e, 'No se pudo abrir la foto.'), ok: false }); }
  }

  return (
    <div className="mt-2 grid grid-cols-1 gap-2 border-t border-line pt-2">
      {d ? <p className="text-sm">Esperado {dinero(d.esperado?.total)} · declarado {d.declarado ? dinero(d.declarado.total) : '—'} · diferencia <strong className={d.diferencias && d.diferencias.total < 0 ? '!text-danger' : ''}>{d.diferencias ? dinero(d.diferencias.total) : '—'}</strong></p> : <p className="text-xs text-content-3">Cargando…</p>}
      <div className="max-h-44 overflow-auto rounded border border-line p-2" aria-label="Chat del corte">
        {mensajes.length === 0 ? <p className="text-xs text-content-3">Sin mensajes todavía.</p> : mensajes.map((m) => (
          <p key={m.id} className="mb-1 text-sm"><strong>{m.userName ?? 'Alguien'}</strong>: {m.message}{m.adjuntoNombre ? <> <button type="button" className="underline" onClick={() => void verFoto(m.id)}>Ver foto</button></> : null}</p>
        ))}
      </div>
      {foto ? <div><img src={foto} alt="Evidencia del corte" className="max-h-60 w-full rounded object-contain" /><button type="button" className={`${boton} mt-1`} onClick={() => setFoto(null)}>Cerrar foto</button></div> : null}
      <div className="flex gap-2"><input aria-label="Mensaje" className="min-h-[44px] flex-1 rounded-lg border border-line bg-surface-1 px-3 text-sm text-content-1" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un mensaje" /><button type="button" className={boton} disabled={ocupado || !texto.trim()} onClick={() => void enviar()}>Enviar</button></div>
      {puedeRevisar ? (
        pidiendo ? (
          <div className="grid grid-cols-1 gap-2"><textarea aria-label="Qué hay que corregir" className="rounded-lg border border-line bg-surface-1 p-2 text-sm text-content-1" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="¿Qué hay que corregir?" /><div className="flex gap-2"><button type="button" className={`${boton} flex-1`} disabled={ocupado} onClick={() => void revisar('CORRECCION')}>Enviar corrección</button><button type="button" className={boton} onClick={() => setPidiendo(false)}>Cancelar</button></div></div>
        ) : <div className="flex gap-2"><button type="button" className={`${boton} flex-1`} disabled={ocupado} onClick={() => void revisar('APROBAR')}>Aprobar</button><button type="button" className={`${boton} flex-1`} disabled={ocupado} onClick={() => setPidiendo(true)}>Pedir corrección</button></div>
      ) : <p className="text-xs text-content-3">Tu rol solo consulta los cortes.</p>}
      {msg ? <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? '!text-ok' : '!text-danger'}`}>{msg.t}</p> : null}
    </div>
  );
}

// ───────── TICKETS (solo lectura) ─────────
interface Ticket { id: string; folio: string; fecha: string; hora: string; estado: string; total: number; descuento: number; cortesia: number; propina: number; formaPago: string | null; atiende: string; sucursal: string; bitacora: Array<{ tipo: string; motivo: string; lo_hizo: string; autorizo: string; monto: number }> }
interface DetalleTicket extends Ticket { items: Array<{ nombre: string; cantidad: number; subtotal: number }>; pagos: Array<{ forma: string; monto: number; propina: number }>; motivoCancelacion: string | null }
const TIPOS = [['todos', 'Todos'], ['cancelada', 'Cancelados'], ['descuento', 'Con descuento'], ['cortesia', 'Cortesías'], ['devolucion', 'Devoluciones']];

export function VistaTickets({ r, fechaInicial = '' }: { r: Resumen; fechaInicial?: string }) {
  const { sucursalId, fecha: hoy } = r;
  const [tipo, setTipo] = useState('todos');
  const [q, setQ] = useState('');
  const [fecha, setFecha] = useState(fechaInicial);
  const [lista, setLista] = useState<Ticket[] | null>(null);
  const [det, setDet] = useState<DetalleTicket | null>(null);
  const [error, setError] = useState('');

  const cargar = useCallback(() => {
    setLista(null); setError('');
    api.get<{ tickets: Ticket[] }>('/ejecutivo/tickets', { params: { tipo, q: q || undefined, ...(fecha ? { desde: fecha, hasta: fecha } : {}), ...(sucursalId ? { sucursalId } : {}) } }).then((r) => setLista(r.data.tickets)).catch((e) => setError(mensajeDe(e, 'No se pudieron cargar los tickets.')));
  }, [tipo, q, fecha, sucursalId]);
  useEffect(() => { cargar(); }, [cargar]);

  async function abrir(id: string) { try { setDet((await api.get<DetalleTicket>(`/ejecutivo/tickets/${id}`)).data); } catch (e) { setError(mensajeDe(e, 'No se pudo abrir el ticket.')); } }

  if (det) {
    return (
      <div className="grid grid-cols-1 gap-2">
        <button type="button" className={boton} onClick={() => setDet(null)}>← Volver a la lista</button>
        <div className={tarjeta}>
          <p className="flex items-baseline justify-between"><strong>{det.folio}</strong><span className="text-xs text-content-3">{NOMBRE_ESTADO_TICKET[det.estado] ?? det.estado}</span></p>
          <p className="text-xs text-content-3">{fechaCorta(det.fecha)} {det.hora} · {det.sucursal} · atendió {det.atiende}</p>
          <ul className="mt-2 text-sm">{det.items.map((i, n) => <li key={n} className="flex justify-between gap-2"><span>{i.cantidad} × {i.nombre}</span><span className="tabular-nums">{dinero(i.subtotal)}</span></li>)}</ul>
          <p className="mt-2 flex justify-between border-t border-line pt-1 font-semibold"><span>Total</span><span className="tabular-nums">{dinero(det.total)}</span></p>
          {det.descuento > 0 ? <p className="text-xs text-content-3">Descuento {dinero(det.descuento)}</p> : null}
          {det.pagos.map((p, n) => <p key={n} className="text-xs text-content-3">{nombreForma(p.forma)} {dinero(p.monto)}{p.propina ? ` + propina ${dinero(p.propina)}` : ''}</p>)}
          {det.motivoCancelacion ? <p className="text-sm">Cancelado: {det.motivoCancelacion}</p> : null}
          {det.bitacora.map((b, n) => <p key={n} className="mt-1 rounded border border-line p-2 text-sm"><strong>{b.tipo}</strong> {dinero(b.monto)} · {b.motivo || 'sin motivo'}<span className="block text-xs text-content-3">Lo hizo {b.lo_hizo} · autorizó {b.autorizo}</span></p>)}
        </div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Tipo de ticket">{TIPOS.map(([k, v]) => <button key={k} type="button" aria-pressed={tipo === k} onClick={() => setTipo(k)} className={`min-h-[44px] rounded-full border px-3 text-sm ${tipo === k ? 'border-accent font-semibold' : 'border-line'}`}>{v}</button>)}</div>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 text-xs text-content-3">Folio<input aria-label="Buscar folio" className="mt-1 block min-h-[44px] w-full min-w-0 rounded-lg border border-line bg-surface-1 px-3 text-sm text-content-1" placeholder="Todos" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="min-w-0 text-xs text-content-3">Fecha<input aria-label="Fecha" type="date" className="mt-1 block min-h-[44px] w-full min-w-0 rounded-lg border border-line bg-surface-1 px-2 text-sm text-content-1" value={fecha || hoy} max={hoy} onChange={(e) => setFecha(e.target.value)} /></label>
      </div>
      {error ? <p role="alert" className="text-sm !text-danger">{error}</p> : null}
      {lista === null && !error ? <p className="text-sm text-content-3">Cargando…</p> : null}
      {lista?.length === 0 ? <div className={`${tarjeta} py-8 text-center`}><p className="font-semibold">{!fecha || fecha === hoy ? 'Ningún ticket hoy' : `Ningún ticket el ${fechaCorta(fecha)}`}{q || tipo !== 'todos' ? ' con ese filtro' : ''}</p><p className="mt-1 text-sm text-content-3">Cambia la fecha o el filtro de arriba.</p></div> : null}
      {lista?.length === 0 && (!fecha || fecha === hoy) && tipo === 'todos' && !q ? <UltimoDia r={r} alVerTickets={setFecha} /> : null}
      <ul className="grid grid-cols-1 gap-2">
        {(lista ?? []).map((t) => (
          <li key={t.id}><button type="button" onClick={() => void abrir(t.id)} className={`${tarjeta} min-h-[44px] w-full text-left`}>
            <span className="flex items-baseline justify-between gap-2"><span className="font-semibold">{t.folio} · {t.hora}</span><span className="tabular-nums">{dinero(t.total)}</span></span>
            <span className="block text-xs text-content-3">{NOMBRE_ESTADO_TICKET[t.estado] ?? t.estado} · {t.atiende}{t.descuento > 0 ? ` · descuento ${dinero(t.descuento)}` : ''}{t.cortesia > 0 ? ` · cortesía ${dinero(t.cortesia)}` : ''}{t.bitacora[0] ? ` · autorizó ${t.bitacora[0].autorizo}` : ''}</span>
          </button></li>
        ))}
      </ul>
    </div>
  );
}

// ───────── MÁS: alertas, inventario, facturación, reportes, IA ─────────
export function VistaMas({ r, notificaciones, alActivarAvisos }: { r: Resumen; notificaciones: 'activas' | 'inactivas' | 'no-disponibles' | 'bloqueadas'; alActivarAvisos: () => void }) {
  const [pregunta, setPregunta] = useState('');
  const [ia, setIa] = useState<{ titulo: string; filas: Array<{ etiqueta: string; valor: number }> } | null>(null);
  const [errorIa, setErrorIa] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function preguntar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setErrorIa(''); setIa(null);
    try { const x = (await api.post<{ reporte: { titulo: string; filas: Array<{ etiqueta: string; valor: number }> } }>('/reports/builder/ia', { pregunta })).data; setIa({ titulo: x.reporte.titulo, filas: x.reporte.filas }); }
    catch (err) { setErrorIa(mensajeDe(err, 'No se pudo responder.')); } finally { setOcupado(false); }
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <section className={tarjeta} aria-label="Alertas">
        <h2 className="mb-1 text-sm font-semibold">Alertas del negocio</h2>
        {r.alertas.length === 0 ? <p className="text-sm !text-ok">Todo en orden: no hay alertas.</p> : r.alertas.map((a) => <p key={a.clave} className="border-t border-line py-1 text-sm first:border-0"><span className={`mr-1 text-xs font-semibold ${a.severidad === 'alta' ? '!text-danger' : 'text-content-3'}`}>{a.severidad === 'alta' ? 'Urgente' : 'Atención'}</span><strong>{a.titulo}</strong><span className="block text-xs text-content-3">{a.detalle}</span></p>)}
        {notificaciones === 'inactivas' ? <button type="button" className={`${boton} mt-2 w-full`} onClick={alActivarAvisos}>Avisarme en este teléfono</button> : null}
        {notificaciones === 'activas' ? <p className="mt-2 text-xs text-content-3">Te avisaremos aquí cuando aparezca una alerta nueva mientras tengas la app abierta. Por correo te llegan aunque no la abras.</p> : null}
        {notificaciones === 'bloqueadas' ? <p className="mt-2 text-xs text-content-3">Los avisos están bloqueados en este navegador. Actívalos en su configuración.</p> : null}
        {notificaciones === 'no-disponibles' ? <p className="mt-2 text-xs text-content-3">Este navegador no permite avisos; te llegan por correo.</p> : null}
      </section>
      <section className={tarjeta} aria-label="Inventario">
        <h2 className="mb-1 text-sm font-semibold">Inventario bajo el mínimo ({r.inventario.bajoMinimo})</h2>
        {r.inventario.top.length === 0 ? <p className="text-xs text-content-3">Nada por debajo del mínimo.</p> : r.inventario.top.map((i) => <p key={i.nombre} className="flex justify-between text-sm"><span>{i.nombre}</span><span className="tabular-nums">{i.existencia} / {i.minimo}</span></p>)}
      </section>
      <section className={tarjeta} aria-label="Facturación">
        <h2 className="mb-1 text-sm font-semibold">Facturación</h2>
        <p className="text-sm">{r.facturacion.modo} · {r.facturacion.facturasHoy} factura(s) hoy</p>
        <p className="text-xs text-content-3">{r.facturacion.pedirFacturaDisponible ? 'Para pedir la factura de un ticket, ábrelo en Tickets desde una computadora.' : 'Pedir factura de un ticket se habilita cuando la facturación real esté activa (hoy es simulada).'}</p>
      </section>
      <section className={tarjeta} aria-label="Reportes">
        <h2 className="mb-1 text-sm font-semibold">Reportes</h2>
        <div className="grid grid-cols-1 gap-2">
          <Link className={`${boton} flex items-center`} to="/reports">Centro de reportes</Link>
          <Link className={`${boton} flex items-center`} to="/dashboard/mis-reportes">Mis reportes fijados</Link>
        </div>
      </section>
      <section className={tarjeta} aria-label="Pregúntale a la IA">
        <h2 className="mb-1 text-sm font-semibold">Pregúntale a la IA</h2>
        <form onSubmit={preguntar} className="flex gap-2"><input aria-label="Pregunta" className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-line bg-surface-1 px-3 text-sm text-content-1" value={pregunta} maxLength={400} onChange={(e) => setPregunta(e.target.value)} placeholder="Ej.: ventas del mes" /><button className={boton} disabled={ocupado || pregunta.trim().length < 5}>{ocupado ? '…' : 'Preguntar'}</button></form>
        {errorIa ? <p role="alert" className="mt-1 text-sm !text-danger">{errorIa}</p> : null}
        {ia ? <div className="mt-2"><p className="text-sm font-semibold">{ia.titulo}</p>{ia.filas.slice(0, 12).map((f) => <p key={f.etiqueta} className="flex justify-between text-sm"><span>{f.etiqueta}</span><span className="tabular-nums">{f.valor.toLocaleString('es-MX')}</span></p>)}</div> : null}
        <p className="mt-1 text-xs text-content-3">La IA solo arma el reporte con los datos permitidos de tu negocio; nunca ve otros negocios ni escribe consultas libres.</p>
      </section>
    </div>
  );
}
