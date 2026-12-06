import { describe, expect, it } from 'vitest';
import { FAMILIAS, FAMILIAS_NUEVAS, mezclar } from './temas';
import { SKINS, SKINS_EN_PREPARACION, SKINS_VISIBLES, type SkinId } from './skins';
import { razon } from './contraste';

describe('temas de color del cliente (COLA-16)', () => {
  it('son 6 familias: Estia y 5 nuevas, cada una con su skin oscura y su skin clara que existen', () => {
    expect(FAMILIAS.map((f) => f.id)).toEqual(['estia', 'oceano', 'pizarra', 'arena', 'pino', 'ciruela']);
    for (const f of FAMILIAS) { expect(SKINS[f.oscuro as SkinId], f.oscuro).toBeDefined(); expect(SKINS[f.claro as SkinId], f.claro).toBeDefined(); }
  });

  it('Estia (la de marca) no la toca ningún tema nuevo: conserva su paleta (si cambia, es decisión de marca y se actualiza aquí)', () => {
    const t = SKINS.estia.tokens;
    expect([t.bg, t.nav, t.surface1, t.text1, t.accent, t.btn]).toEqual(['#070D19', '#09111F', '#0F1A2E', '#EEF2F8', '#9DB4D6', '#1F3E78']);
    expect(SKINS.estia.nombre).toBe('ESTIA');
  });

  it('cada tema se distingue de los demás (fondo y acento propios)', () => {
    const ids = Object.keys(SKINS) as SkinId[];
    const huellas = ids.map((id) => `${SKINS[id].tokens.bg}|${SKINS[id].tokens.accent}`);
    expect(new Set(huellas).size).toBe(ids.length);
  });

  it('los oscuros los ve cualquier rol; los claros siguen en preparación como Claro (hasta migrar las pantallas)', () => {
    for (const f of FAMILIAS_NUEVAS) {
      expect(SKINS_VISIBLES).toContain(`${f.id}-oscuro`);
      expect(SKINS_EN_PREPARACION).toContain(`${f.id}-claro`);
    }
  });

  it('el logo del cliente se lee sobre el fondo y la barra de cada tema (3:1 como mínimo; si hace falta lleva su cápsula clara)', () => {
    // El logo del cliente es una imagen: puede ser claro u oscuro. Con la cápsula (LogoNegocio) se ve en cualquier fondo; aquí solo se
    // comprueba que el fondo de cada tema no es un gris medio donde ni blanco ni negro se leen (alguno de los dos llega a 4.5:1).
    for (const id of Object.keys(SKINS) as SkinId[]) {
      const { bg, nav } = SKINS[id].tokens;
      for (const fondo of [bg, nav]) expect(Math.max(razon(fondo, '#FFFFFF'), razon(fondo, '#000000')), `${id} ${fondo}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('mezclar va de un color al otro', () => {
    expect(mezclar('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mezclar('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mezclar('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });
});
