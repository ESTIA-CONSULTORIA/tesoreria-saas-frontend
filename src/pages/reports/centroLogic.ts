// Lógica pura del centro de reportes (con spec): categorías, tarjetas, búsqueda, favoritos y uso, y datos de la gráfica.
import type { ColumnaReporte, FilaReporte } from './reportesNegocioLogic';

export const CATEGORIAS = ['Ventas', 'Caja', 'Propinas', 'Costos e inventario', 'Compras y gastos', 'Personal', 'Mis reportes', 'Finanzas'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export type Origen = 'negocio' | 'plantilla' | 'guardado' | 'anterior' | 'finanzas';
export interface Tarjeta {
  id: string; origen: Origen; clave: string; nombre: string; descripcion: string; categoria: Categoria; abrir: string;
  /** Solo los guardados del generador: «★» se guarda en el servidor y aparece en el tablero. */
  fijado?: boolean;
}

const CATEGORIA_NEGOCIO: Record<string, Categoria> = {
  autorizaciones: 'Caja', 'caja-movimientos': 'Caja', 'cortes-periodo': 'Caja', propinas: 'Propinas', 'pagos-propinas': 'Propinas',
  utilidad: 'Costos e inventario', 'productos-agotados': 'Costos e inventario', 'food-cost': 'Costos e inventario', 'insumos-consumidos': 'Costos e inventario', 'variacion-costos': 'Costos e inventario',
  balance: 'Compras y gastos', 'tiempos-cocina': 'Personal', asistencia: 'Personal',
};
const CATEGORIA_PLANTILLA: Record<string, Categoria> = {
  'cortes-periodo': 'Caja', autorizaciones: 'Caja', 'retiros-depositos': 'Caja', 'propinas-mesero': 'Propinas', 'inventario-bajo': 'Costos e inventario',
  'gastos-categoria': 'Compras y gastos', 'cxp-proveedor': 'Compras y gastos', 'asistencia-empleado': 'Personal',
};
export const categoriaDeNegocio = (clave: string): Categoria => CATEGORIA_NEGOCIO[clave] ?? 'Ventas';
export const categoriaDePlantilla = (clave: string): Categoria => CATEGORIA_PLANTILLA[clave] ?? 'Ventas';

export const FINANZAS: Array<{ clave: string; nombre: string; descripcion: string }> = [
  { clave: 'general', nombre: 'Flujo, categorías y punto de equilibrio', descripcion: 'Resumen de tesorería del periodo.' },
  { clave: 'estado-resultados', nombre: 'Estado de resultados', descripcion: 'Ingresos, costos, gastos y utilidad.' },
  { clave: 'flujo-efectivo', nombre: 'Flujo de efectivo semanal', descripcion: 'Entradas y salidas semana por semana.' },
  { clave: 'balance-cuentas', nombre: 'Balance por cuenta', descripcion: 'Saldo de cada cuenta bancaria.' },
];

export function armarTarjetas(p: {
  negocio: Array<{ clave: string; titulo: string; descripcion: string }>;
  plantillas: Array<{ clave: string; nombre: string; descripcion: string }>;
  guardados: Array<{ id: string; nombre: string; descripcion: string; fijado: boolean; esMio: boolean }>;
  anteriores: Array<{ id: string; nombre: string }>;
  conFinanzas: boolean;
}): Tarjeta[] {
  return [
    ...p.negocio.map((r): Tarjeta => ({ id: `negocio:${r.clave}`, origen: 'negocio', clave: r.clave, nombre: r.titulo, descripcion: r.descripcion, categoria: categoriaDeNegocio(r.clave), abrir: `/reports/negocio?r=${encodeURIComponent(r.clave)}` })),
    ...p.plantillas.map((r): Tarjeta => ({ id: `plantilla:${r.clave}`, origen: 'plantilla', clave: r.clave, nombre: r.nombre, descripcion: r.descripcion, categoria: categoriaDePlantilla(r.clave), abrir: `/reports/generador?plantilla=${encodeURIComponent(r.clave)}` })),
    ...p.guardados.map((r): Tarjeta => ({ id: `guardado:${r.id}`, origen: 'guardado', clave: r.id, nombre: r.nombre, descripcion: r.descripcion || (r.esMio ? 'Reporte tuyo.' : 'Compartido contigo.'), categoria: 'Mis reportes', abrir: `/reports/generador?id=${encodeURIComponent(r.id)}`, fijado: r.fijado })),
    ...p.anteriores.map((r): Tarjeta => ({ id: `anterior:${r.id}`, origen: 'anterior', clave: r.id, nombre: r.nombre, descripcion: 'Guardado en «a la medida».', categoria: 'Mis reportes', abrir: `/reports/guardado?id=${encodeURIComponent(r.id)}` })),
    ...(p.conFinanzas ? FINANZAS.map((r): Tarjeta => ({ id: `finanzas:${r.clave}`, origen: 'finanzas', clave: r.clave, nombre: r.nombre, descripcion: r.descripcion, categoria: 'Finanzas', abrir: `/reports/finanzas?v=${r.clave}` })) : []),
  ];
}

export const sinAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Todas las palabras deben aparecer en el nombre, la descripción o la categoría; primero los que las traen en el nombre. */
export function buscar(tarjetas: Tarjeta[], texto: string): Tarjeta[] {
  const palabras = sinAcentos(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return tarjetas;
  const enNombre = (t: Tarjeta) => palabras.filter((p) => sinAcentos(t.nombre).includes(p)).length;
  return tarjetas.filter((t) => { const donde = sinAcentos(`${t.nombre} ${t.descripcion} ${t.categoria}`); return palabras.every((p) => donde.includes(p)); })
    .sort((a, b) => enNombre(b) - enNombre(a)); // el orden es estable: a igualdad queda como en el catálogo
}

// ── favoritos y uso (se guardan en este equipo, por negocio y usuario) ──
export interface Uso { favoritos: string[]; usos: Record<string, { veces: number; ultima: string }> }
export const USO_VACIO: Uso = { favoritos: [], usos: {} };
export const claveUso = (tenantId?: string | null, userId?: string | null) => `estia.reportes.${tenantId ?? 'x'}.${userId ?? 'x'}`;

export function leerUso(texto: string | null): Uso {
  try {
    const x = JSON.parse(texto ?? '') as Partial<Uso>;
    return { favoritos: Array.isArray(x?.favoritos) ? x.favoritos.filter((f) => typeof f === 'string') : [], usos: x?.usos && typeof x.usos === 'object' ? x.usos : {} };
  } catch { return USO_VACIO; }
}
export const alternarFavorito = (u: Uso, id: string): Uso => ({ ...u, favoritos: u.favoritos.includes(id) ? u.favoritos.filter((f) => f !== id) : [...u.favoritos, id] });
export const anotarUso = (u: Uso, id: string, ahora: Date = new Date()): Uso => ({ ...u, usos: { ...u.usos, [id]: { veces: (u.usos[id]?.veces ?? 0) + 1, ultima: ahora.toISOString() } } });

/** Fila de arriba: favoritos de este equipo y reportes fijados, los más usados primero. */
export function destacados(tarjetas: Tarjeta[], u: Uso): Tarjeta[] {
  return tarjetas.filter((t) => t.fijado || u.favoritos.includes(t.id))
    .sort((a, b) => (u.usos[b.id]?.veces ?? 0) - (u.usos[a.id]?.veces ?? 0) || (u.usos[b.id]?.ultima ?? '').localeCompare(u.usos[a.id]?.ultima ?? '') || a.nombre.localeCompare(b.nombre));
}
export function ultimaVez(u: Uso, id: string): string {
  const iso = u.usos[id]?.ultima;
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : 'sin abrir';
}

// ── gráfica de un reporte del negocio ──
/** Eje: primera columna de texto. Valor: primera de dinero (o, si no hay, de número). Las etiquetas repetidas se suman. */
export function datosGrafica(columnas: ColumnaReporte[], filas: FilaReporte[]) {
  const x = columnas.find((c) => c.tipo === 'texto');
  const y = columnas.find((c) => c.tipo === 'dinero') ?? columnas.find((c) => c.tipo === 'numero');
  if (!x || !y || filas.length < 2) return null;
  const suma = new Map<string, number>();
  for (const f of filas) { const k = String(f[x.clave] ?? ''); suma.set(k, (suma.get(k) ?? 0) + (Number(f[y.clave]) || 0)); }
  if (suma.size < 2) return null;
  return { x: x.clave, y: y.clave, etiquetaY: y.etiqueta, filas: [...suma].map(([k, v]): FilaReporte => ({ [x.clave]: k, [y.clave]: Math.round(v * 100) / 100 })) };
}
