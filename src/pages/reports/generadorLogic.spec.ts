import { describe, expect, it } from 'vitest';
import { armarDefinicion, columnasDeSalida, desarmarDefinicion, esResumen, type Definicion, type Fuente } from './generadorLogic';

const ventas: Fuente = { clave: 'ventas', nombre: 'Ventas', descripcion: '', conPeriodo: true, disponible: true, filtros: ['sucursal', 'usuario', 'formaPago'], campos: [
  { campo: 'mesero', etiqueta: 'Mesero o cajera', tipo: 'texto', dim: true }, { campo: 'hora', etiqueta: 'Hora del día', tipo: 'texto', dim: true },
  { campo: 'ventas', etiqueta: 'Ventas', tipo: 'dinero', medida: true }, { campo: 'propina', etiqueta: 'Propinas', tipo: 'dinero', medida: true }] };
const def = (o: Partial<Definicion> = {}): Definicion => ({ fuente: 'ventas', columnas: [{ campo: 'ventas' }], agrupar: ['mesero'], filtros: { periodo: 'mes' }, limite: 500, grafica: { tipo: 'ninguna' }, ...o });

describe('generador: columnas del resultado (mismas claves que el servidor)', () => {
  it('agrupaciones primero; la suma conserva el nombre y otros cálculos llevan sufijo', () => {
    expect(columnasDeSalida(def({ columnas: [{ campo: 'ventas' }, { campo: 'propina', agregacion: 'promedio' }] }), ventas)).toEqual([
      { clave: 'mesero', etiqueta: 'Mesero o cajera' }, { clave: 'ventas', etiqueta: 'Ventas' }, { clave: 'propina__promedio', etiqueta: 'Propinas (promedio)' }]);
  });
  it('detalle: cada campo tal cual; solo datos numéricos cuenta como total', () => {
    expect(esResumen(def({ agrupar: [], columnas: [{ campo: 'mesero' }, { campo: 'ventas' }] }), ventas)).toBe(false);
    expect(esResumen(def({ agrupar: [], columnas: [{ campo: 'ventas' }] }), ventas)).toBe(true);
    expect(columnasDeSalida(def({ agrupar: [], columnas: [{ campo: 'mesero' }, { campo: 'ventas' }] }), ventas).map((c) => c.clave)).toEqual(['mesero', 'ventas']);
  });
});

describe('generador: armar y desarmar la definición', () => {
  it('resumen: separa por lo elegido y calcula; la suma no lleva agregación explícita', () => {
    const d = armarDefinicion({ fuente: 'ventas', modo: 'resumen', separar: ['hora'], calcular: [{ campo: 'ventas', agregacion: 'suma' }, { campo: 'propina', agregacion: 'maximo' }], detalle: ['mesero'], filtros: { periodo: 'semana_pasada', sucursalId: '' }, limite: 100, grafica: { tipo: 'barras', x: 'hora', y: 'ventas' } });
    expect(d).toEqual({ fuente: 'ventas', columnas: [{ campo: 'ventas' }, { campo: 'propina', agregacion: 'maximo' }], agrupar: ['hora'], filtros: { periodo: 'semana_pasada' }, limite: 100, grafica: { tipo: 'barras', x: 'hora', y: 'ventas' } });
  });
  it('detalle: sin agrupar; y desarmar devuelve lo mismo que se armó', () => {
    const d = armarDefinicion({ fuente: 'ventas', modo: 'detalle', separar: ['hora'], calcular: [], detalle: ['mesero', 'ventas'], filtros: { periodo: 'mes' }, limite: 500, grafica: { tipo: 'ninguna' } });
    expect(d.agrupar).toEqual([]);
    expect(desarmarDefinicion(d, ventas)).toMatchObject({ modo: 'detalle', detalle: ['mesero', 'ventas'] });
    expect(desarmarDefinicion(def({ agrupar: ['hora'] }), ventas)).toMatchObject({ modo: 'resumen', separar: ['hora'], calcular: [{ campo: 'ventas', agregacion: 'suma' }] });
  });
});
