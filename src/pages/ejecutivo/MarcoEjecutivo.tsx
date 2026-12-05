import type { ReactNode } from 'react';
import { useAuthStore } from '../../core/store/useAuthStore';
import { LogoNegocio, PieEstia, useNegocioActual } from '../../core/branding/LogoNegocio';
import { CLAVE_PIN_OK } from './PuertaPin';

// Marco de la Vista Ejecutiva: encabezado con el logo del cliente y salir, contenido que se desplaza por dentro y pestañas táctiles abajo.
export default function MarcoEjecutivo({ children, nombre, pestanas, activa, alElegir }: { children: ReactNode; nombre: string; pestanas: Array<[string, string]>; activa: string; alElegir: (clave: string) => void }) {
  const tenantId = useNegocioActual();
  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-bg text-content-1">
      <header style={{ paddingTop: 'env(safe-area-inset-top)' }} className="flex min-h-[48px] shrink-0 items-center justify-between gap-2 border-b border-line px-3">
        <LogoNegocio tenantId={tenantId} alto={28} anchoMax={120} />
        <span className="min-w-0 flex-1 truncate text-right text-xs text-content-3">{nombre}</span>
        <button type="button" className="min-h-[44px] shrink-0 rounded-lg border border-line bg-surface-1 px-4 text-sm font-semibold text-content-1" onClick={() => { sessionStorage.removeItem(CLAVE_PIN_OK); useAuthStore.getState().logout(); }}>Salir</button>
      </header>
      <main className="sin-barra min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}<PieEstia /></main>
      <nav aria-label="Secciones" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} className="grid shrink-0 grid-cols-5 border-t border-line">
        {pestanas.map(([k, v]) => <button key={k} type="button" aria-current={activa === k ? 'page' : undefined} onClick={() => alElegir(k)} className={`min-h-[52px] min-w-0 border-t-2 px-1 text-xs ${activa === k ? 'border-accent font-bold text-content-1' : 'border-transparent text-content-2'}`}>{v}</button>)}
      </nav>
    </div>
  );
}
