// Lógica pura de la Vista Ejecutiva (con spec): formatos y textos que se ven en el celular.
export const dinero = (n: number | null | undefined) => (Number(n) || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
export const entero = (n: number | null | undefined) => (Number(n) || 0).toLocaleString('es-MX', { maximumFractionDigits: 0 });

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** «2026-12-02» → «2 dic». Lo que no tenga forma de fecha se muestra tal cual. */
export function fechaCorta(ymd: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd ?? '');
  return m && MESES[Number(m[2]) - 1] ? `${Number(m[3])} ${MESES[Number(m[2]) - 1]}` : (ymd ?? '');
}

/** «▲ 12.5 %», «▼ 3 %» o «sin datos de ese día» cuando no hay con qué comparar. */
export function textoVariacion(pct: number | null | undefined): { texto: string; sube: boolean | null } {
  if (pct === null || pct === undefined) return { texto: 'sin datos de ese día', sube: null };
  if (pct === 0) return { texto: '0 %', sube: null };
  return { texto: `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct).toLocaleString('es-MX', { maximumFractionDigits: 1 })} %`, sube: pct > 0 };
}

/** 95 → «1 h 35 min»; 12 → «12 min»; menos de uno → «ahora». */
export function duracion(min: number): string {
  const m = Math.max(0, Math.round(Number(min) || 0));
  if (m < 1) return 'ahora';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60); const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export const NOMBRE_FORMA: Record<string, string> = { EFECTIVO: 'Efectivo', DEBITO: 'Tarjeta débito', CREDITO: 'Tarjeta crédito', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', CORTESIA: 'Cortesía', MIXTO: 'Mixto' };
export const nombreForma = (f: string) => NOMBRE_FORMA[f] ?? f;
export const NOMBRE_ESTADO_TICKET: Record<string, string> = { PAGADA: 'Pagada', DEVUELTA: 'Devuelta', DEVOLUCION: 'Devolución', CANCELADA: 'Cancelada' };

export interface AlertaVista { clave: string; severidad: 'alta' | 'media' | 'info'; titulo: string; detalle: string; sucursal?: string }

/** Alertas que no se habían visto: sirve para avisar con una notificación solo de lo nuevo. */
export function alertasNuevas(actuales: AlertaVista[], vistas: string[]): AlertaVista[] {
  const ya = new Set(vistas);
  return actuales.filter((a) => a.severidad !== 'info' && !ya.has(a.clave));
}

export const ROLES_PIN = ['ADMIN', 'GERENTE'];
/** El PIN ejecutivo lo piden ADMIN y GERENTE (lo valida el servidor); el contador y soporte entran con su sesión, solo para consultar. */
export const pidePin = (rol: string | undefined) => ROLES_PIN.includes(rol ?? '');
export const ROLES_MOVIL = ['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE'];
export const puedeEnMovil = (rol: string | undefined) => ROLES_MOVIL.includes(rol ?? '');
/** Aprobar o pedir corrección de un corte: solo quien revisa cortes (el contador solo consulta). */
export const puedeRevisarCortes = (rol: string | undefined) => ['ADMIN', 'GERENTE', 'SOPORTE'].includes(rol ?? '');
