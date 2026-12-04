import { describe, expect, it } from 'vitest';
import { alertasNuevas, dinero, duracion, fechaCorta, nombreForma, pidePin, puedeEnMovil, puedeRevisarCortes, textoVariacion } from './ejecutivoLogic';

describe('vista ejecutiva: formatos', () => {
  it('variación: sube, baja, sin cambio y sin datos', () => {
    expect(textoVariacion(12.5)).toEqual({ texto: '▲ 12.5 %', sube: true });
    expect(textoVariacion(-3)).toEqual({ texto: '▼ 3 %', sube: false });
    expect(textoVariacion(0)).toEqual({ texto: '0 %', sube: null });
    expect(textoVariacion(null)).toEqual({ texto: 'sin datos de ese día', sube: null });
  });
  it('fecha corta', () => {
    expect(fechaCorta('2026-12-02')).toBe('2 dic');
    expect(fechaCorta('2026-01-31T10:00:00Z')).toBe('31 ene');
    expect(fechaCorta('hoy')).toBe('hoy');
    expect(fechaCorta(null)).toBe('');
  });
  it('duración y dinero', () => {
    expect(duracion(0)).toBe('ahora');
    expect(duracion(12)).toBe('12 min');
    expect(duracion(95)).toBe('1 h 35 min');
    expect(duracion(120)).toBe('2 h');
    expect(dinero(1234.5)).toBe('$1,234.50');
    expect(dinero(null)).toBe('$0.00');
    expect(nombreForma('DEBITO')).toBe('Tarjeta débito');
    expect(nombreForma('RARA')).toBe('RARA');
  });
});

describe('vista ejecutiva: alertas nuevas y permisos', () => {
  const a = (clave: string, severidad: 'alta' | 'media' | 'info' = 'media') => ({ clave, severidad, titulo: clave, detalle: '' });
  it('solo avisa de lo que no se había visto y nunca de los avisos informativos', () => {
    expect(alertasNuevas([a('x'), a('y', 'alta'), a('z', 'info')], ['x']).map((x) => x.clave)).toEqual(['y']);
    expect(alertasNuevas([], ['x'])).toEqual([]);
  });
  it('quién entra en el celular, quién pone PIN y quién revisa cortes', () => {
    for (const r of ['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE']) expect(puedeEnMovil(r)).toBe(true);
    for (const r of ['CAJERO', 'MESERO', 'CAPITAN', 'RECEPCION', 'EMPLEADO', undefined]) expect(puedeEnMovil(r)).toBe(false);
    expect(pidePin('ADMIN')).toBe(true);
    expect(pidePin('CONTADOR')).toBe(false);
    expect(puedeRevisarCortes('CONTADOR')).toBe(false);
    expect(puedeRevisarCortes('GERENTE')).toBe(true);
  });
});
