import { describe, expect, it } from 'vitest';
import { formatearCelda, hoyYmd, restarDias } from './reportesNegocioLogic';

describe('reportes del negocio: formato', () => {
  it('dinero, porcentaje y número en español de México; vacío y texto tal cual', () => {
    expect(formatearCelda(1234.5, 'dinero')).toBe('$1,234.50');
    expect(formatearCelda(12.345, 'porcentaje')).toBe('12.35 %');
    expect(formatearCelda(1500, 'numero')).toBe('1,500');
    expect(formatearCelda(null, 'dinero')).toBe('');
    expect(formatearCelda('Centro', 'texto')).toBe('Centro');
    expect(formatearCelda('abc', 'numero')).toBe('abc');
  });

  it('fechas: hoy y restar días cruzando el mes', () => {
    expect(hoyYmd(new Date(2026, 11, 1))).toBe('2026-12-01');
    expect(restarDias('2026-12-01', 29)).toBe('2026-11-02');
    expect(restarDias('2026-03-01', 1)).toBe('2026-02-28');
  });
});
