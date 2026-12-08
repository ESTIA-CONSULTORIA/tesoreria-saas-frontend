// Cobro en dólares (lógica pura, con spec). El servidor recalcula todo; aquí solo se muestra lo que va a pasar.
export interface TipoCambioInfo { activo: boolean; vigente: number | null; ultimo: number | null; fecha: string | null; puedeCapturar: boolean }
export const SIN_DOLARES: TipoCambioInfo = { activo: false, vigente: null, ultimo: null, fecha: null, puedeCapturar: false };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const leerTipoCambio = (d: unknown): TipoCambioInfo =>
  d && typeof d === 'object' && 'activo' in d ? { ...SIN_DOLARES, ...(d as TipoCambioInfo) } : SIN_DOLARES;

/** Con `usd` dólares: cuántos pesos se abonan de lo pendiente y cuántos pesos de cambio se entregan. */
export function convertir(usd: number, tc: number, pendiente: number) {
  const recibido = r2((usd || 0) * tc);
  const abona = r2(Math.max(0, Math.min(recibido, pendiente)));
  return { recibido, abona, cambio: r2(Math.max(0, recibido - abona)) };
}

/** Dólares mínimos (al centavo, hacia arriba) que cubren un importe en pesos. */
export const dolaresPara = (pesos: number, tc: number) => (tc > 0 ? Math.ceil(r2(pesos / tc * 100) - 1e-9) / 100 : 0);

export const rolCobraDolares = (rol?: string | null) => !['MESERO', 'CAPITAN'].includes(rol ?? '');

/** Solo el administrador captura el tipo de cambio (COLA-20). A quien está en caja y no lo es, con dólares en uso y sin valor de hoy, se le dice qué hacer; los cobros en pesos siguen normales. */
export const MENSAJE_SIN_TIPO_CAMBIO = 'Aún no hay tipo de cambio de hoy. Pídeselo al administrador.';
export const mensajeSinTipoCambio = (info: TipoCambioInfo): string | null => (info.activo && !info.vigente && !info.puedeCapturar ? MENSAJE_SIN_TIPO_CAMBIO : null);
