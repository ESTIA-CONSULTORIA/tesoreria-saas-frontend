import { describe, expect, it } from 'vitest';
import { agruparNav, claveActivaLateral, esDisenoNuevo, pestanasLaterales, fundirPestanas } from './navLateral';

const k = (...claves: string[]) => claves.map((key) => ({ key }));

describe('marco con barra lateral', () => {
  it('el interruptor vuelve al diseño anterior por variable o por equipo', () => {
    expect(esDisenoNuevo(undefined, null)).toBe(true);
    expect(esDisenoNuevo('true', null)).toBe(false);
    expect(esDisenoNuevo(undefined, '1')).toBe(false);
  });
  it('agrupa sin perder ni duplicar módulos y oculta grupos vacíos', () => {
    const todos = k('dashboard', 'rh', 'pos', 'tesoreria', 'empresas', 'algo_nuevo');
    const g = agruparNav(todos);
    expect(g.flatMap((x) => x.items.map((i) => i.key)).sort()).toEqual(todos.map((i) => i.key).sort());
    expect(g.map((x) => x.titulo)).toEqual(['', 'Operación', 'Finanzas', 'Personas', 'Administración', 'Más']);
    expect(agruparNav(k('pos')).map((x) => x.titulo)).toEqual(['Operación']);
  });
  it('empresas, sucursales y usuarios marcan su propia entrada', () => {
    expect(claveActivaLateral('/companies', 'dashboard')).toBe('empresas');
    expect(claveActivaLateral('/users', 'auditoria')).toBe('usuarios');
    expect(claveActivaLateral('/banks', 'tesoreria')).toBe('tesoreria');
  });
  it('una sola barra de pestañas: nada repetido ni barras de un elemento', () => {
    const p = (...paths: string[]) => paths.map((path) => ({ path }));
    expect(pestanasLaterales('rh', p('/hr?tab=a', '/hr?tab=b'))).toEqual([]);
    expect(pestanasLaterales('reportes', p('/reports'))).toEqual([]);
    expect(pestanasLaterales('auditoria', p('/users', '/settings', '/settings/ticket'))).toEqual(p('/settings', '/settings/ticket'));
    expect(pestanasLaterales('tesoreria', p('/banks', '/treasury'))).toHaveLength(2);
  });
});

describe('una sola barra de pestañas', () => {
  const rutas = [{ path: '/treasury' }, { path: '/banks' }, { path: '/movements' }];
  const forma = (x: ReturnType<typeof fundirPestanas>) => x.map((e) => (e.tipo === 'ruta' ? rutas[e.indice].path : 'p' + e.indice));
  it('las internas ocupan el lugar de la pestaña en la que estás', () => {
    expect(forma(fundirPestanas(rutas, 2, '/treasury'))).toEqual(['p0', 'p1', '/banks', '/movements']);
    expect(forma(fundirPestanas(rutas, 0, '/banks'))).toEqual(['/treasury', '/banks', '/movements']);
    expect(forma(fundirPestanas([], 2, '/costs'))).toEqual(['p0', 'p1']);
  });
  it('Tesorería: Vista General va primero', () => {
    expect(pestanasLaterales('tesoreria', [{ path: '/banks' }, { path: '/treasury' }]).map((i) => i.path)).toEqual(['/treasury', '/banks']);
  });
});
