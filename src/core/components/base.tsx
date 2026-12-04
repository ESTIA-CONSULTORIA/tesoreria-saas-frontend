// Piezas base del diseño nuevo. Menos cajas y más estructura: líneas finas, cifra grande, y tarjeta solo donde algo se toca.
// Botón, campo y diálogo ya existen (Boton, InputBusqueda, Modal): aquí está lo que faltaba.
import type { ReactNode } from 'react';

/** Encabezado de pantalla: un solo título, mismo tamaño y posición, con las acciones a la derecha. */
export function Encabezado({ titulo, detalle, acciones }: { titulo: string; detalle?: string; acciones?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 pb-3">
      <div className="min-w-0"><h1 className="text-xl font-bold text-content-1">{titulo}</h1>{detalle ? <p className="text-sm text-content-2">{detalle}</p> : null}</div>
      {acciones ? <div className="flex flex-wrap gap-2">{acciones}</div> : null}
    </header>
  );
}

export function Pestanas({ opciones, activa, alElegir, etiqueta }: { opciones: [string, string][]; activa: string; alElegir: (clave: string) => void; etiqueta: string }) {
  return (
    <div className="pestanas" role="tablist" aria-label={etiqueta}>
      {opciones.map(([k, v]) => <button key={k} type="button" role="tab" aria-selected={activa === k} onClick={() => alElegir(k)}>{v}</button>)}
    </div>
  );
}

/** Cifra principal enorme, apoyo discreto pero legible. */
export function Dato({ titulo, valor, apoyo }: { titulo: string; valor: string; apoyo?: string }) {
  return <div className="min-w-0 border-l-2 border-accent pl-3"><p className="text-xs font-medium text-content-2">{titulo}</p><p className="truncate text-3xl font-bold tabular-nums text-content-1">{valor}</p>{apoyo ? <p className="text-xs text-content-3">{apoyo}</p> : null}</div>;
}

export function Panel({ titulo, children, className = '' }: { titulo?: string; children: ReactNode; className?: string }) {
  return <section aria-label={titulo} className={`flex min-h-0 min-w-0 flex-col border-t border-line pt-3 ${className}`}>{titulo ? <h2 className="mb-2 text-sm font-semibold text-content-1">{titulo}</h2> : null}{children}</section>;
}

/** Estado vacío compacto: qué pasa y qué hacer. */
export function EstadoVacio({ titulo, ayuda, accion }: { titulo: string; ayuda: string; accion?: ReactNode }) {
  return <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-line p-4"><p className="font-semibold text-content-1">{titulo}</p><p className="text-sm text-content-2">{ayuda}</p>{accion}</div>;
}
