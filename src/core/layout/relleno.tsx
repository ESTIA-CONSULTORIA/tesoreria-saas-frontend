import type { ReactNode } from 'react';

// Pantallas que llenan el alto: una zona principal que se estira y, al lado, paneles de apoyo. Solo en escritorio y con el marco nuevo;
// en otro caso todo se apila en una columna.
export function Tablero({ children, lateral }: { children: ReactNode; lateral?: ReactNode }) {
  return (
    <div className={`llena r-tablero ${lateral ? '' : 'r-solo'}`}>
      <div className="r-principal">{children}</div>
      {lateral ? <aside className="r-lateral rueda">{lateral}</aside> : null}
    </div>
  );
}

/** Tarjeta con encabezado fijo; con `crece` ocupa el alto que sobra y lo que no cabe rueda dentro. */
export function Panel({ titulo, accion, children, crece }: { titulo: string; accion?: ReactNode; children: ReactNode; crece?: boolean }) {
  return (
    <section aria-label={titulo} className={`r-panel border border-line bg-surface-1 text-content-1 ${crece ? 'r-crece' : ''}`}>
      <header className="r-encabezado border-b border-line"><h3 className="text-sm font-semibold">{titulo}</h3>{accion}</header>
      <div className="r-cuerpo rueda">{children}</div>
    </section>
  );
}

export function Renglon({ etiqueta, valor, nota }: { etiqueta: ReactNode; valor: ReactNode; nota?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 text-xs last:border-b-0">
      <span className="min-w-0 truncate text-content-2">{etiqueta}{nota ? <span className="block truncate text-content-3">{nota}</span> : null}</span>
      <span className="shrink-0 font-semibold tabular-nums">{valor}</span>
    </div>
  );
}
