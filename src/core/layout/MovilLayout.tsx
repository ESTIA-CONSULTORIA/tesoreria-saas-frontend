import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

// Marco de las pantallas que se abren en el celular (Reportes y Vista Ejecutiva): barra con el logo de ESTIA Systems y un botón para
// volver al inicio ejecutivo. La pantalla ocupa el alto del teléfono y solo el contenido se desplaza (nunca la página).
export default function MovilLayout({ children, titulo }: { children: ReactNode; titulo?: string }) {
  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-bg text-content-1">
      <header className="flex min-h-[48px] shrink-0 items-center gap-3 border-b border-line px-3">
        <Link to="/" aria-label="Volver al inicio" className="flex min-h-[44px] min-w-[44px] items-center justify-center text-lg">←</Link>
        <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" className="h-6 w-auto" />
        {titulo ? <span className="truncate text-sm text-content-3">{titulo}</span> : null}
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</main>
    </div>
  );
}
