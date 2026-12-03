import { describe, expect, it } from 'vitest';
import { claveAgotados, deRespuesta, idsAgotados, leerAgotados, pidePinParaAgotar, puedeAgotarDirecto, puedeVerBotonAgotados } from './agotadosLogic';

describe('productos agotados', () => {
  it('quién marca directo, quién con PIN y quién no ve el botón', () => {
    expect(['ADMIN', 'GERENTE', 'SOPORTE', 'CAPITAN'].every(puedeAgotarDirecto)).toBe(true);
    expect([pidePinParaAgotar('CAJERO'), puedeAgotarDirecto('CAJERO')]).toEqual([true, false]);
    expect(['MESERO', 'CONTADOR', undefined].some(puedeVerBotonAgotados)).toBe(false);
  });
  it('sin la actualización de base (o con una respuesta rara) no se ofrece ni bloquea nada', () => {
    expect(deRespuesta({ disponible: false, agotados: [] })).toEqual({ disponible: false, agotados: [] });
    expect(deRespuesta(null).disponible).toBe(false);
    expect(deRespuesta({ disponible: true, agotados: [{ productoId: 'p' }] }).agotados).toHaveLength(1);
  });
  it('lo recordado en el equipo: por negocio y sucursal; basura o vacío no bloquea nada', () => {
    expect(claveAgotados('t', 's')).not.toBe(claveAgotados('t', 'otra'));
    expect([leerAgotados(null), leerAgotados('{x'), leerAgotados('{"a":1}')]).toEqual([[], [], []]);
    expect([...idsAgotados(leerAgotados('[{"productoId":"p1","sucursalId":"s"},{"nada":1}]'))]).toEqual(['p1']);
  });
});
