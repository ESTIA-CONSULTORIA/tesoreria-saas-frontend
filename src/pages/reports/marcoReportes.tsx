import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../core/store/useAuthStore';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import { claveUso, leerUso, type Uso } from './centroLogic';
import { LogoNegocio, useNegocioActual } from '../../core/branding/LogoNegocio';
import { esMarcoNuevo } from '../../core/layout/marco';

// Piezas que comparten todas las pantallas de reportes: mismos controles, mismo encabezado y el mismo registro de uso.
export const campo = 'rounded border border-line bg-surface-1 px-2 py-1 text-sm text-content-1 max-md:min-h-[44px]';
export const boton = 'rounded border border-line bg-surface-1 px-3 py-1 text-sm font-semibold text-content-1 hover:border-accent disabled:opacity-60 max-md:min-h-[44px]';
export const botonPrincipal = 'rounded border border-accent bg-accent px-3 py-1 text-sm font-semibold text-on-accent disabled:opacity-60 max-md:min-h-[44px]';
export const rotulo = 'block text-xs font-medium text-content-2';
export const enlace = 'inline-flex items-center text-sm text-content-2 underline max-md:min-h-[44px]';
export const FORMAS_PAGO = [['EFECTIVO', 'Efectivo'], ['DEBITO', 'Débito'], ['CREDITO', 'Crédito'], ['TRANSFERENCIA', 'Transferencia'], ['CORTESIA', 'Cortesía'], ['DOLARES', 'Dólares']];

/** Título, regreso al centro y, a la derecha, las acciones de la pantalla. Los logos ya los pone el marco (barra lateral o celular). */
export function EncabezadoReportes({ titulo, centro = true, children }: { titulo: string; centro?: boolean; children?: ReactNode }) {
  const movil = useEsMovil();
  const tenantId = useNegocioActual();
  return (
    <header className="no-imprimir flex flex-wrap items-center gap-x-3 gap-y-1">
      {movil || esMarcoNuevo ? null : <LogoNegocio tenantId={tenantId} alto={28} />}
      <h1 className="text-lg font-bold leading-tight text-content-1">{titulo}</h1>
      {centro ? <Link to="/reports" className={enlace}>← Centro de reportes</Link> : null}
      {children ? <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{children}</div> : null}
    </header>
  );
}

/** Favoritos y última ejecución, guardados en este equipo por negocio y usuario. */
export function useUsoReportes(): [Uso, (cambio: (u: Uso) => Uso) => void] {
  const user = useAuthStore((s) => s.user) as { id?: string; sub?: string; tenantId?: string } | null;
  const tenantId = useAuthStore((s) => s.tenantId);
  const clave = claveUso(tenantId ?? user?.tenantId, user?.id ?? user?.sub);
  const leer = () => { try { return leerUso(localStorage.getItem(clave)); } catch { return leerUso(null); } };
  const [uso, setUso] = useState<Uso>(leer);
  const [cambiar] = useState(() => (cambio: (u: Uso) => Uso) => {
    // Se lee de nuevo antes de escribir: otra pantalla o pestaña pudo anotar algo.
    const nuevo = cambio(leer());
    try { localStorage.setItem(clave, JSON.stringify(nuevo)); } catch { /* sin almacenamiento: solo dura esta visita */ }
    setUso(nuevo);
  });
  return [uso, cambiar];
}

export function descargar(datos: Blob, archivo: string) {
  const url = URL.createObjectURL(datos);
  const a = document.createElement('a');
  a.href = url; a.download = archivo; a.click();
  URL.revokeObjectURL(url);
}
export const mensajeDe = (e: unknown, porDefecto: string) => { const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message; return typeof m === 'string' && m ? m : porDefecto; };
