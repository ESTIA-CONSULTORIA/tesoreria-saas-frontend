import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../core/api/api';
import { useAuthStore } from '../../core/store/useAuthStore';
import MarcoEjecutivo from './MarcoEjecutivo';
import { VistaCortes, VistaHoy, VistaMas, VistaSucursales, VistaTickets, type Resumen } from './vistasEjecutivo';
import { alertasNuevas, puedeRevisarCortes } from './ejecutivoLogic';

type Pestana = 'hoy' | 'sucursales' | 'cortes' | 'tickets' | 'mas';
const REFRESCO_MS = 60_000;
const VISTAS = 'ejecutivo_alertas_vistas';

const soportaAvisos = typeof window !== 'undefined' && 'Notification' in window;
const estadoAvisos = (): 'activas' | 'inactivas' | 'no-disponibles' | 'bloqueadas' => (!soportaAvisos ? 'no-disponibles' : Notification.permission === 'granted' ? 'activas' : Notification.permission === 'denied' ? 'bloqueadas' : 'inactivas');

// Vista Ejecutiva del dueño (celular): ventas de hoy en vivo con comparativos, sucursales, cortes por aprobar con chat, tickets en solo lectura,
// alertas con aviso en el teléfono, inventario, facturación, reportes e IA. Se actualiza sola cada minuto.
export default function EjecutivoApp() {
  const user = useAuthStore((s) => s.user);
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [sucursalId, setSucursalId] = useState('');
  const [fechaTickets, setFechaTickets] = useState('');
  const [r, setR] = useState<Resumen | null>(null);
  const [error, setError] = useState('');
  const [avisos, setAvisos] = useState(estadoAvisos());
  const vistas = useRef<string[]>((() => { try { return JSON.parse(sessionStorage.getItem(VISTAS) ?? '[]'); } catch { return []; } })());

  const cargar = useCallback(async () => {
    try {
      const x = (await api.get<Resumen>('/ejecutivo/resumen', { params: sucursalId ? { sucursalId } : {} })).data;
      setR(x); setError('');
      if (soportaAvisos && Notification.permission === 'granted') {
        const nuevas = alertasNuevas(x.alertas, vistas.current);
        for (const a of nuevas.slice(0, 3)) { try { new Notification(a.titulo, { body: a.detalle, tag: a.clave }); } catch { /* algunos navegadores solo permiten avisos desde el service worker */ } }
        vistas.current = x.alertas.map((a) => a.clave);
        sessionStorage.setItem(VISTAS, JSON.stringify(vistas.current));
      }
    } catch (e) { setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudo actualizar. Reintentando…'); }
  }, [sucursalId]);

  useEffect(() => { void cargar(); const t = setInterval(() => void cargar(), REFRESCO_MS); return () => clearInterval(t); }, [cargar]);

  async function activarAvisos() {
    if (!soportaAvisos) return;
    const p = await Notification.requestPermission();
    setAvisos(p === 'granted' ? 'activas' : p === 'denied' ? 'bloqueadas' : 'inactivas');
    if (p === 'granted' && r) { vistas.current = r.alertas.map((a) => a.clave); sessionStorage.setItem(VISTAS, JSON.stringify(vistas.current)); }
  }

  const pestanas: Array<[Pestana, string]> = [['hoy', 'Hoy'], ['sucursales', 'Sucursales'], ['cortes', `Cortes${r?.cortesPendientes.length ? ` (${r.cortesPendientes.length})` : ''}`], ['tickets', 'Tickets'], ['mas', `Más${r?.alertas.length ? ` (${r.alertas.length})` : ''}`]];

  const verTickets = (fecha: string) => { setFechaTickets(fecha); setPestana('tickets'); };

  return (
    <MarcoEjecutivo nombre={user?.name ?? user?.email ?? ''} pestanas={pestanas} activa={pestana} alElegir={(p) => { setFechaTickets(''); setPestana(p as Pestana); }}>
      {error && !r ? <p role="alert" className="p-3 text-sm !text-danger">{error}</p> : null}
      {!r ? (error ? null : <p className="p-3 text-sm text-content-3">Cargando…</p>) : (
        <div className="p-3">
          {error ? <p role="alert" className="mb-2 text-xs !text-danger">{error}</p> : null}
          {pestana === 'hoy' ? <VistaHoy r={r} alAlertas={() => setPestana('mas')} alCortes={() => setPestana('cortes')} alVerTickets={verTickets} /> : null}
          {pestana === 'sucursales' ? <VistaSucursales r={r} alFiltrar={setSucursalId} alVerTickets={verTickets} /> : null}
          {pestana === 'cortes' ? <VistaCortes r={r} puedeRevisar={puedeRevisarCortes(user?.roleCode)} alCambiar={() => void cargar()} alVerTickets={verTickets} /> : null}
          {pestana === 'tickets' ? <VistaTickets r={r} fechaInicial={fechaTickets} /> : null}
          {pestana === 'mas' ? <VistaMas r={r} notificaciones={avisos} alActivarAvisos={() => void activarAvisos()} /> : null}
        </div>
      )}
    </MarcoEjecutivo>
  );
}
