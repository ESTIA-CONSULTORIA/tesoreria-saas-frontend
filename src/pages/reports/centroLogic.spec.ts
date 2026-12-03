import { describe, expect, it } from 'vitest';
import { alternarFavorito, anotarUso, armarTarjetas, buscar, datosGrafica, destacados, leerUso, ultimaVez, USO_VACIO } from './centroLogic';

const tarjetas = armarTarjetas({
  negocio: [{ clave: 'ventas-hora', titulo: 'Ventas por hora', descripcion: 'A qué horas se vende más.' }, { clave: 'propinas', titulo: 'Propinas', descripcion: 'Por persona.' }, { clave: 'food-cost', titulo: 'Costo diario', descripcion: 'Food cost.' }],
  plantillas: [{ clave: 'cxp-proveedor', nombre: 'Cuentas por pagar', descripcion: 'Saldo.' }],
  guardados: [{ id: 'g1', nombre: 'Mi corte', descripcion: '', fijado: true, esMio: true }],
  anteriores: [{ id: 'a1', nombre: 'Viejo' }],
  conFinanzas: false,
});

describe('centro de reportes', () => {
  it('reparte cada reporte en su categoría y arma su enlace', () => {
    expect(tarjetas.map((t) => t.categoria)).toEqual(['Ventas', 'Propinas', 'Costos e inventario', 'Compras y gastos', 'Mis reportes', 'Mis reportes']);
    expect(tarjetas[0].abrir).toBe('/reports/negocio?r=ventas-hora');
    expect(tarjetas[4].abrir).toBe('/reports/generador?id=g1');
    expect(armarTarjetas({ negocio: [], plantillas: [], guardados: [], anteriores: [], conFinanzas: true }).every((t) => t.categoria === 'Finanzas')).toBe(true);
  });
  it('busca sin acentos y con varias palabras', () => {
    expect(buscar(tarjetas, 'que horas').map((t) => t.clave)).toEqual(['ventas-hora']);
    expect(buscar(tarjetas, 'COSTOS')[0].clave).toBe('food-cost');
    expect(buscar(tarjetas, 'nada de esto')).toEqual([]);
    expect(buscar(tarjetas, '  ')).toHaveLength(tarjetas.length);
  });
  it('pone primero lo que coincide en el nombre', () => {
    const t = armarTarjetas({ negocio: [{ clave: 'ventas-usuario', titulo: 'Ventas por mesero', descripcion: 'Con propinas.' }], plantillas: [{ clave: 'propinas-mesero', nombre: 'Propinas por mesero', descripcion: '' }], guardados: [], anteriores: [], conFinanzas: false });
    expect(buscar(t, 'propinas por mesero')[0].clave).toBe('propinas-mesero');
  });
  it('muestra arriba favoritos y fijados, los más usados primero, con su última fecha', () => {
    let u = alternarFavorito(USO_VACIO, 'negocio:propinas');
    expect(destacados(tarjetas, u).map((t) => t.id)).toEqual(['guardado:g1', 'negocio:propinas']);
    u = anotarUso(u, 'negocio:propinas', new Date('2026-12-02T18:00:00Z'));
    expect(destacados(tarjetas, u)[0].id).toBe('negocio:propinas');
    expect(ultimaVez(u, 'negocio:propinas')).toMatch(/2/);
    expect(ultimaVez(u, 'guardado:g1')).toBe('sin abrir');
    expect(alternarFavorito(u, 'negocio:propinas').favoritos).toEqual([]);
  });
  it('tolera un registro de uso dañado', () => {
    expect(leerUso('{roto')).toEqual(USO_VACIO);
    expect(leerUso(null)).toEqual(USO_VACIO);
    expect(leerUso('{"favoritos":[1,"a"]}').favoritos).toEqual(['a']);
  });
  it('arma la gráfica sumando etiquetas repetidas y no la inventa si no hay qué comparar', () => {
    const cols = [{ clave: 'tipo', etiqueta: 'Tipo', tipo: 'texto' as const }, { clave: 'monto', etiqueta: 'Monto', tipo: 'dinero' as const }];
    expect(datosGrafica(cols, [{ tipo: 'A', monto: 1 }, { tipo: 'B', monto: 2 }, { tipo: 'A', monto: 3 }])?.filas).toEqual([{ tipo: 'A', monto: 4 }, { tipo: 'B', monto: 2 }]);
    expect(datosGrafica(cols, [{ tipo: 'A', monto: 1 }])).toBeNull();
    expect(datosGrafica([cols[0]], [{ tipo: 'A' }, { tipo: 'B' }])).toBeNull();
  });
});
