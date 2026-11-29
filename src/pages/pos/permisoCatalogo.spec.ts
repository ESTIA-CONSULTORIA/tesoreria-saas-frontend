import { describe, expect, it } from 'vitest';
import { puedeAdministrarCatalogo } from './permisoCatalogo';

describe('catálogo del POS', () => {
  it('lo administran ADMIN, GERENTE y SOPORTE', () => {
    for (const rol of ['ADMIN', 'GERENTE', 'SOPORTE']) expect(puedeAdministrarCatalogo(rol)).toBe(true);
  });
  it('ningún rol de operación ve los botones', () => {
    for (const rol of ['CAJERO', 'MESERO', 'CAPITAN', 'RECEPCION', undefined, null]) expect(puedeAdministrarCatalogo(rol)).toBe(false);
  });
});
