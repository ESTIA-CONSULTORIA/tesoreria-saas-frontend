import { describe, expect, it } from 'vitest';
import { cuentasParaUnir, mesasLibres, puedeSeparar, renglonesSeparables } from './moverLogic';
import type { Area, Cuenta } from './mesasLogic';

const areas = [{ id: 'a', name: 'Salón', tables: [{ id: 'm2', number: 2, capacity: 4, status: 'OCCUPIED' }, { id: 'm1', number: 1, capacity: 4, status: 'AVAILABLE' }, { id: 'm3', number: 3, capacity: 4, status: 'AVAILABLE', isActive: false }] }] as Area[];
const cuenta = (id: string, tableId: string, extra: Partial<Cuenta> = {}) => ({ id, tableId, total: 10, pagado: 0, saldoPendiente: 10, items: [], ...extra }) as Cuenta;

describe('mover cuentas', () => {
  it('mesas libres: activas y sin cuenta, en orden', () => expect(mesasLibres(areas, [cuenta('c', 'm2')]).map((m) => m.id)).toEqual(['m1']));
  it('para unir: otras cuentas sin cobros', () => {
    const a = cuenta('a', 'm1');
    expect(cuentasParaUnir([a, cuenta('b', 'm2'), cuenta('c', 'm3', { pagado: 5 })], a).map((c) => c.id)).toEqual(['b']);
  });
  it('separables: ni quitados ni cobrados; con un solo renglón no hay qué separar', () => {
    const items = [{ productoId: 'p', nombre: 'A' }, { productoId: 'q', nombre: 'B', anulado: true }, { productoId: 'r', nombre: 'C' }] as Cuenta['items'];
    const c = cuenta('a', 'm1', { items, formasPago: [{ itemIndexes: [2] }] as Cuenta['formasPago'] });
    expect(renglonesSeparables(c)).toEqual([0]);
    expect(puedeSeparar(c)).toBe(true);
    expect(puedeSeparar(cuenta('b', 'm2', { items: items.slice(0, 1) }))).toBe(false);
  });
});
