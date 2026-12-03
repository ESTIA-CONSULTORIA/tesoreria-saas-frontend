import type { Area, Cuenta, Mesa } from './mesasLogic';

// Cambiar de mesa, unir, separar y traspasar: qué opciones tiene sentido ofrecer (el servidor decide y pide el PIN).
export const ROLES_MUEVEN = ['ADMIN', 'GERENTE', 'CAPITAN', 'CAJERO', 'MESERO', 'SOPORTE'];

export const mesasDe = (areas: Area[]): Mesa[] => areas.flatMap((a) => (a.tables ?? []).map((m) => m)).filter((m) => m.isActive !== false).sort((a, b) => a.number - b.number);
export const mesasLibres = (areas: Area[], cuentas: Cuenta[]) => { const ocupadas = new Set(cuentas.map((c) => c.tableId)); return mesasDe(areas).filter((m) => !ocupadas.has(m.id)); };
/** Las otras cuentas que se pueden sumar a esta (las que ya tienen cobros no se unen hacia otra). */
export const cuentasParaUnir = (cuentas: Cuenta[], actual: Cuenta) => cuentas.filter((c) => c.id !== actual.id && !(c.pagado > 0));
/** Renglones que se pueden pasar a otra cuenta: vivos y sin cobrar. */
export function renglonesSeparables(c: Cuenta): number[] {
  const cobrados = new Set((c.formasPago ?? []).flatMap((p) => p.itemIndexes ?? []));
  return c.items.map((_, i) => i).filter((i) => !c.items[i].anulado && !cobrados.has(i));
}
export const puedeSeparar = (c: Cuenta) => c.items.filter((i) => !i.anulado).length > 1 && renglonesSeparables(c).length > 0;
