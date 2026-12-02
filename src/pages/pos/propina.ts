// Propina del cobro. La cuenta se cobra con la propina incluida; al enviar la venta se separa del pago: el servidor la guarda aparte
// (formasPago[].propina) para que no cuente como venta pero sí en el corte, con la forma de pago con la que se pagó.

export const TOPE_PROPINA = 99999;

/** Texto de la pantalla → número ≥ 0 con dos decimales (lo no numérico o negativo es 0). */
export function propinaValida(texto: string): number {
  const n = Number(texto);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(TOPE_PROPINA, Math.round(n * 100) / 100);
}

export interface PagoConPropina { forma: string; monto: number; propina?: number }

/**
 * Saca la propina de los pagos empezando por el último (así la propina queda en la forma de pago con la que se cerró la cuenta). Un pago
 * en cortesía no lleva propina. Si los pagos no alcanzan para la propina, se separa solo lo que hay.
 */
export function separarPropina<T extends PagoConPropina>(pagos: T[], propina: number): T[] {
  let falta = Math.round(propina * 100) / 100;
  if (falta <= 0) return pagos;
  const salida = pagos.map((p) => ({ ...p }));
  for (let i = salida.length - 1; i >= 0 && falta > 0; i--) {
    if (salida[i].forma === 'CORTESIA') continue;
    const toma = Math.min(falta, salida[i].monto);
    if (toma <= 0) continue;
    salida[i].monto = Math.round((salida[i].monto - toma) * 100) / 100;
    salida[i].propina = Math.round(((salida[i].propina ?? 0) + toma) * 100) / 100;
    falta = Math.round((falta - toma) * 100) / 100;
  }
  return salida;
}
