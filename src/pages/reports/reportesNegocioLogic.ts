// Formato de las celdas de los reportes del negocio (puro, con spec).
export interface ColumnaReporte { clave: string; etiqueta: string; tipo: 'texto' | 'numero' | 'dinero' | 'porcentaje' }
export type FilaReporte = Record<string, string | number | null>;

const dinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const numero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });

export function formatearCelda(valor: string | number | null | undefined, tipo: ColumnaReporte['tipo']): string {
  if (valor === null || valor === undefined || valor === '') return '';
  if (tipo === 'texto') return String(valor);
  const n = Number(valor);
  if (!Number.isFinite(n)) return String(valor);
  if (tipo === 'dinero') return dinero.format(n);
  if (tipo === 'porcentaje') return `${numero.format(n)} %`;
  return numero.format(n);
}

/** AAAA-MM-DD de hoy en la zona del navegador (las fechas de los reportes son del calendario local del negocio). */
export function hoyYmd(ahora: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
}

export function restarDias(ymd: string, dias: number): string {
  const d = new Date(`${ymd}T12:00:00`);
  d.setDate(d.getDate() - dias);
  return hoyYmd(d);
}
