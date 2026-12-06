import { describe, expect, it } from 'vitest';
import { aplicarCambio, cambioDelTicket, filasDePago, type LineaPagoTicket } from './ticketPagos';

describe('pagos del ticket: recibido y cambio', () => {
  it('efectivo con cambio: recibido, cobrado y cambio', () => {
    const [f] = filasDePago([{ forma: 'EFECTIVO', monto: 92.8, montoRecibido: 100, cambio: 7.2 }]);
    expect([f.monto, f.recibido, f.cambio]).toEqual([92.8, 100, 7.2]);
  });
  it('efectivo exacto: recibido igual al total y cambio 0', () => {
    const [f] = filasDePago([{ forma: 'EFECTIVO', monto: 50 }]);
    expect([f.recibido, f.cambio]).toEqual([50, 0]);
  });
  it('mixto: cada forma con su monto; la tarjeta no lleva recibido ni cambio', () => {
    const f = filasDePago([{ forma: 'DEBITO', monto: 40, ultimos4Digitos: '1234' }, { forma: 'EFECTIVO', monto: 60, montoRecibido: 100, cambio: 40 }]);
    expect(f[0]).toMatchObject({ etiqueta: 'Tarjeta débito', monto: 40, recibido: null, cambio: null, ultimos4: '1234' });
    expect(f[1]).toMatchObject({ recibido: 100, cambio: 40 });
    expect(cambioDelTicket([{ forma: 'DEBITO', monto: 40 } as LineaPagoTicket, { forma: 'EFECTIVO', monto: 60, cambio: 40 }])).toBe(40);
  });
  it('dólares: dólares, tipo de cambio y cambio en pesos', () => {
    const [f] = filasDePago([{ forma: 'DOLARES', monto: 92.8, usd: 6, tipoCambio: 17.5, montoRecibido: 105, cambio: 12.2 }]);
    expect([f.usd, f.tipoCambio, f.recibido, f.cambio]).toEqual([6, 17.5, 105, 12.2]);
    expect(cambioDelTicket([{ forma: 'DOLARES', monto: 92.8, cambio: 12.2 }])).toBe(12.2);
  });
  it('venta sin conexión: el efectivo de más pasa a cambio, igual que en el servidor', () => {
    const r = aplicarCambio([{ forma: 'DEBITO', monto: 40 }, { forma: 'EFECTIVO', monto: 100 }], 92.8);
    expect(r[1]).toMatchObject({ monto: 52.8, montoRecibido: 100, cambio: 47.2 });
    expect(aplicarCambio<LineaPagoTicket>([{ forma: 'EFECTIVO', monto: 50 }], 50)[0].cambio).toBeUndefined();
  });
});
