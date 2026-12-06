// Cómo se muestra el pago en el ticket: por cada forma, lo recibido y el cambio. Es solo presentación: el servidor guarda
// montoRecibido y cambio en cada línea de la venta (formasPago) y esos mismos datos salen al reimprimir.

export interface LineaPagoTicket {
  forma: string;
  monto: number;
  montoRecibido?: number;
  cambio?: number;
  usd?: number;
  tipoCambio?: number;
  ultimos4Digitos?: string;
  propina?: number;
}

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
export const NOMBRE_FORMA: Record<string, string> = { EFECTIVO: 'Efectivo', DEBITO: 'Tarjeta débito', CREDITO: 'Tarjeta crédito', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', CORTESIA: 'Cortesía', DOLARES: 'Dólares' };

/** Lo que el servidor hace al cobrar: el efectivo de más se convierte en cambio. Se usa en una venta sin conexión, que aún no pasó por el servidor. */
export function aplicarCambio<T extends LineaPagoTicket>(pagos: T[], total: number): T[] {
  const salida = pagos.map((p) => ({ ...p }));
  let exceso = r2(salida.reduce((s, p) => s + p.monto, 0) - total);
  for (let i = salida.length - 1; i >= 0 && exceso > 0.001; i--) {
    if (salida[i].forma !== 'EFECTIVO') continue;
    const quita = Math.min(exceso, salida[i].monto);
    salida[i] = { ...salida[i], montoRecibido: salida[i].montoRecibido ?? salida[i].monto, monto: r2(salida[i].monto - quita), cambio: r2((salida[i].cambio ?? 0) + quita) };
    exceso = r2(exceso - quita);
  }
  return salida;
}

export interface FilaPago { forma: string; etiqueta: string; monto: number; recibido: number | null; cambio: number | null; usd: number | null; tipoCambio: number | null; ultimos4: string | null }

export function filasDePago(pagos: LineaPagoTicket[] | undefined | null): FilaPago[] {
  return (pagos ?? []).map((p) => {
    const efectivo = p.forma === 'EFECTIVO';
    const dolares = p.forma === 'DOLARES';
    const cambio = efectivo || dolares ? r2(p.cambio ?? 0) : null;
    const recibido = efectivo ? r2(p.montoRecibido ?? p.monto + (p.cambio ?? 0)) : dolares ? r2(p.montoRecibido ?? p.monto + (p.cambio ?? 0)) : null;
    return { forma: p.forma, etiqueta: NOMBRE_FORMA[p.forma] ?? p.forma, monto: r2(p.monto), recibido, cambio, usd: dolares ? r2(p.usd ?? 0) : null, tipoCambio: dolares ? Number(p.tipoCambio) || null : null, ultimos4: p.ultimos4Digitos || null };
  });
}

/** Cambio total que se entregó en pesos (efectivo y dólares). */
export const cambioDelTicket = (pagos: LineaPagoTicket[] | undefined | null): number => r2((pagos ?? []).reduce((s, p) => s + (p.forma === 'EFECTIVO' || p.forma === 'DOLARES' ? p.cambio ?? 0 : 0), 0));
