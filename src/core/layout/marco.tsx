import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { esDisenoNuevo } from './navLateral';

// Marco nuevo: una sola barra de pestañas y un solo título. La pantalla entrega sus pestañas internas y sus controles de título al
// marco; con el diseño anterior (interruptor) cada pantalla los sigue pintando ella misma.
export const esMarcoNuevo = () => esDisenoNuevo(import.meta.env.VITE_DISENO_ANTERIOR, localStorage.getItem('ui_diseno_anterior'));

export interface PestanaPagina { id: string; label: string }
interface Estado {
  pagina: { items: PestanaPagina[]; activa: string; elegir: (id: string) => void } | null;
  acciones: HTMLElement | null;
}
export const useMarco = create<Estado>(() => ({ pagina: null, acciones: null }));

/** Sube las pestañas internas a la barra del marco. Devuelve false con el diseño anterior: entonces píntalas tú. */
export function usePestanasPagina(items: PestanaPagina[], activa: string, elegir: (id: string) => void): boolean {
  const nuevo = esMarcoNuevo();
  const elegirRef = useRef(elegir);
  elegirRef.current = elegir;
  const firma = JSON.stringify(items.map((i) => [i.id, i.label]));
  useEffect(() => {
    if (!nuevo) return;
    useMarco.setState({ pagina: { items, activa, elegir: (id) => elegirRef.current(id) } });
    return () => useMarco.setState({ pagina: null });
  }, [nuevo, firma, activa]); // eslint-disable-line react-hooks/exhaustive-deps
  return nuevo;
}

/** Controles que acompañaban al título (periodo, «+ Nuevo»…): con el marco nuevo viven en el encabezado. */
export function AccionesPagina({ children }: { children: React.ReactNode }) {
  const destino = useMarco((s) => s.acciones);
  return destino ? createPortal(children, destino) : null;
}

/** Fila de título de una pantalla. Con el marco nuevo desaparece (el título ya está en el encabezado) y solo suben sus controles. */
export function FilaTitulo({ titulo, children, className, style }: { titulo: React.ReactNode; children?: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const [nuevo] = useState(esMarcoNuevo);
  if (nuevo) return <><div className="titulo-pagina">{titulo}</div>{children ? <AccionesPagina>{children}</AccionesPagina> : null}</>;
  return <div className={className} style={style}>{titulo}{children}</div>;
}
