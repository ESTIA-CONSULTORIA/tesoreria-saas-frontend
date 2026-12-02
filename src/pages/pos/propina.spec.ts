import { describe, expect, it } from 'vitest';
import { propinaValida, separarPropina } from './propina';

describe('propina del cobro', () => {
  it('texto → número: vacío, negativo o basura es 0; dos decimales', () => {
    expect(propinaValida('')).toBe(0);
    expect(propinaValida('abc')).toBe(0);
    expect(propinaValida('-5')).toBe(0);
    expect(propinaValida('12.345')).toBe(12.35);
    expect(propinaValida('10')).toBe(10);
  });

  it('se saca del último pago y la suma de pagos más propina sigue igual', () => {
    const pagos = [{ forma: 'EFECTIVO', monto: 50 }, { forma: 'DEBITO', monto: 76 }];
    const r = separarPropina(pagos, 10);
    expect(r).toEqual([{ forma: 'EFECTIVO', monto: 50 }, { forma: 'DEBITO', monto: 66, propina: 10 }]);
    expect(pagos[1].monto).toBe(76); // no modifica lo original
  });

  it('si el último pago no alcanza, sigue con el anterior; la cortesía no lleva propina', () => {
    const r = separarPropina([{ forma: 'EFECTIVO', monto: 100 }, { forma: 'DEBITO', monto: 5 }, { forma: 'CORTESIA', monto: 20 }], 12);
    expect(r).toEqual([{ forma: 'EFECTIVO', monto: 93, propina: 7 }, { forma: 'DEBITO', monto: 0, propina: 5 }, { forma: 'CORTESIA', monto: 20 }]);
  });

  it('sin propina devuelve los mismos pagos', () => {
    const pagos = [{ forma: 'EFECTIVO', monto: 50 }];
    expect(separarPropina(pagos, 0)).toBe(pagos);
  });
});
