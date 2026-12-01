// Reglas puras (con spec) de la autorización de cortesías y de descuentos sobre el límite del rol. El servidor decide todo; esto solo
// evita pedir autorización de más y detecta que el ticket cambió después de autorizar.

// Límite de descuento por ítem de cada rol (espejo informativo de TOPE_DESCUENTO_PCT del servidor). Administrador y gerente no tienen.
export const TOPE_DESCUENTO_ROL: Record<string, number> = { CAJERO: 10, CAPITAN: 20, RECEPCION: 10 };
export const topeDescuento = (rol?: string): number => TOPE_DESCUENTO_ROL[rol ?? ''] ?? Number.POSITIVE_INFINITY;

interface LineaTicket {
  productoId: string;
  cantidad: number;
  descuento?: number;
  precioUnitario?: number | string;
}

const redondea2 = (n: number) => Math.round(n * 100) / 100;

/** Las líneas a las que se ligó la autorización: si cambian (cantidad, descuento, productos) hay que autorizar de nuevo. */
export function firmaTicket(items: LineaTicket[]): string {
  return JSON.stringify(items.map((i) => [i.productoId, Number(i.cantidad), redondea2(Number(i.descuento || 0))]));
}

/** Descuento por ítem, en %, que produce lo que se está pidiendo (porcentaje, o monto fijo por ítem). */
export function descuentoPedidoPct(tipo: 'percentage' | 'fixed', valor: number, objetivo: LineaTicket[]): number {
  if (!(valor > 0) || objetivo.length === 0) return 0;
  if (tipo === 'percentage') return redondea2(valor);
  return redondea2(Math.max(...objetivo.map((i) => (valor / (i.cantidad * Number(i.precioUnitario) || 1)) * 100)));
}

/** Pesos que descuenta el ticket (precio × cantidad × % de cada línea). */
export function montoDescontado(items: LineaTicket[]): number {
  return redondea2(items.reduce((s, i) => s + Number(i.cantidad) * Number(i.precioUnitario || 0) * (Number(i.descuento || 0) / 100), 0));
}

/**
 * ¿Este ticket necesita la autorización de un supervisor? Una cortesía de quien no es gerente/admin, un descuento por encima del límite de
 * su rol, o —para un rol con límite— un descuento desde el monto que fijó el negocio (POS → Parámetros; 0 = cualquier descuento).
 */
export function ticketRequiereAutorizacion(p: { puedeCortesia: boolean; hayFormaCortesia: boolean; items: LineaTicket[]; rol?: string; umbral?: number }): boolean {
  if (p.puedeCortesia) return false;
  const tope = topeDescuento(p.rol);
  const monto = montoDescontado(p.items);
  const porUmbral = p.umbral !== undefined && Number.isFinite(tope) && monto > 0 && monto >= p.umbral;
  return p.hayFormaCortesia || porUmbral || p.items.some((i) => Number(i.descuento ?? 0) > tope);
}
