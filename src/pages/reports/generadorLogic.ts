// Lógica pura del generador de reportes (con spec): claves de las columnas del resultado y armado de la definición.
export type TipoCampo = 'texto' | 'fecha' | 'numero' | 'dinero' | 'porcentaje';
export interface Campo { campo: string; etiqueta: string; tipo: TipoCampo; dim?: boolean; medida?: boolean }
export interface Fuente { clave: string; nombre: string; descripcion: string; campos: Campo[]; conPeriodo: boolean; disponible: boolean; motivo?: string; filtros: string[] }
export type Agregacion = 'suma' | 'promedio' | 'conteo' | 'minimo' | 'maximo';
export interface Definicion {
  fuente: string;
  columnas: Array<{ campo: string; agregacion?: Agregacion }>;
  agrupar: string[];
  filtros: { periodo: string; desde?: string; hasta?: string; sucursalId?: string; usuarioId?: string; formaPago?: string };
  orden?: { campo: string; dir: 'asc' | 'desc' };
  limite: number;
  grafica: { tipo: 'ninguna' | 'barras' | 'linea' | 'pastel' | 'kpi'; x?: string; y?: string };
}
export const ETIQUETA_AGG: Record<Agregacion, string> = { suma: 'suma', promedio: 'promedio', conteo: 'conteo', minimo: 'mínimo', maximo: 'máximo' };

export const esResumen = (d: Definicion, f: Fuente | undefined): boolean => {
  const medidas = new Set((f?.campos ?? []).filter((c) => c.medida).map((c) => c.campo));
  return d.agrupar.length > 0 || d.columnas.some((c) => c.agregacion) || (d.columnas.length > 0 && d.columnas.every((c) => medidas.has(c.campo)));
};

/** Mismas reglas que el servidor: agrupaciones primero y luego los datos; «suma» conserva el nombre del campo. */
export function columnasDeSalida(d: Definicion, f: Fuente | undefined): Array<{ clave: string; etiqueta: string }> {
  if (!f) return [];
  const meta = new Map(f.campos.map((c) => [c.campo, c]));
  const resumen = esResumen(d, f);
  const out = d.agrupar.map((g) => ({ clave: g, etiqueta: meta.get(g)?.etiqueta ?? g }));
  for (const c of d.columnas) {
    const m = meta.get(c.campo);
    if (!m || d.agrupar.includes(c.campo)) continue;
    if (!resumen) { out.push({ clave: c.campo, etiqueta: m.etiqueta }); continue; }
    const agg: Agregacion = c.agregacion ?? (m.medida ? 'suma' : 'conteo');
    out.push(agg === 'suma' && m.medida ? { clave: c.campo, etiqueta: m.etiqueta } : { clave: `${c.campo}__${agg}`, etiqueta: `${m.etiqueta} (${ETIQUETA_AGG[agg]})` });
  }
  return out;
}

/** Arma la definición desde lo que eligió la persona en pantalla. */
export function armarDefinicion(p: { fuente: string; modo: 'resumen' | 'detalle'; separar: string[]; calcular: Array<{ campo: string; agregacion: Agregacion }>; detalle: string[]; filtros: Definicion['filtros']; orden?: Definicion['orden']; limite: number; grafica: Definicion['grafica'] }): Definicion {
  const columnas = p.modo === 'resumen' ? p.calcular.map((c) => ({ campo: c.campo, ...(c.agregacion !== 'suma' ? { agregacion: c.agregacion } : {}) })) : p.detalle.map((campo) => ({ campo }));
  const filtros: Definicion['filtros'] = { periodo: p.filtros.periodo };
  for (const k of ['desde', 'hasta', 'sucursalId', 'usuarioId', 'formaPago'] as const) if (p.filtros[k]) filtros[k] = p.filtros[k];
  return { fuente: p.fuente, columnas, agrupar: p.modo === 'resumen' ? p.separar : [], filtros, ...(p.orden?.campo ? { orden: p.orden } : {}), limite: p.limite, grafica: p.grafica.tipo === 'ninguna' ? { tipo: 'ninguna' } : p.grafica };
}

/** Lo contrario: de una definición guardada a lo que muestra la pantalla. */
export function desarmarDefinicion(d: Definicion, f: Fuente | undefined) {
  const modo: 'resumen' | 'detalle' = esResumen(d, f) ? 'resumen' : 'detalle';
  return {
    modo, separar: d.agrupar,
    calcular: d.columnas.filter((c) => !d.agrupar.includes(c.campo)).map((c) => ({ campo: c.campo, agregacion: (c.agregacion ?? 'suma') as Agregacion })),
    detalle: d.columnas.map((c) => c.campo),
  };
}

export const dineroMx = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
