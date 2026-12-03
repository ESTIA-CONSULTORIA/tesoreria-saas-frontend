import { describe, expect, it } from 'vitest';
import { convertir, dolaresPara, leerTipoCambio, rolCobraDolares, SIN_DOLARES } from './dolaresLogic';

describe('cobro en dólares', () => {
  it('abona lo pendiente y devuelve el resto en pesos', () => {
    expect(convertir(10, 18.5, 116)).toEqual({ recibido: 185, abona: 116, cambio: 69 });
    expect(convertir(5, 18.5, 116)).toEqual({ recibido: 92.5, abona: 92.5, cambio: 0 });
    expect(convertir(0, 18.5, 116)).toEqual({ recibido: 0, abona: 0, cambio: 0 });
  });
  it('dólares exactos hacia arriba para cubrir el importe', () => {
    expect(dolaresPara(116, 18.5)).toBe(6.28);
    expect(dolaresPara(185, 18.5)).toBe(10);
    expect(convertir(dolaresPara(116, 18.5), 18.5, 116).abona).toBe(116);
    expect(dolaresPara(100, 0)).toBe(0);
  });
  it('respuesta rara = sin dólares; mesero y capitán no los cobran', () => {
    expect(leerTipoCambio([])).toEqual(SIN_DOLARES);
    expect(leerTipoCambio(null)).toEqual(SIN_DOLARES);
    expect(leerTipoCambio({ activo: true, vigente: 18 }).vigente).toBe(18);
    expect(rolCobraDolares('CAJERO')).toBe(true);
    expect(rolCobraDolares('MESERO')).toBe(false);
  });
});
