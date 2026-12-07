import { describe, expect, it } from 'vitest';
import { mezclar, TEMAS_NUEVOS } from './temas';
import { EQUIVALENCIAS_SKIN, normalizarSkin, resolverSkin, SKINS, SKINS_EN_PREPARACION, SKINS_VISIBLES, skinsParaRol, type SkinId } from './skins';
import { razon } from './contraste';

describe('temas tras la poda (COLA-19)', () => {
  it('quedan 8 temas de cliente: 6 para todos (Estia, Grafito, Bosque, Borgoña, Espresso, Océano) y 2 claros en preparación (Claro, Arena cálida)', () => {
    expect(SKINS_VISIBLES).toEqual(['estia', 'grafito', 'bosque', 'borgona', 'espresso', 'oceano-oscuro']);
    expect(SKINS_EN_PREPARACION.slice(0, 2)).toEqual(['claro', 'arena-claro']);
    expect(TEMAS_NUEVOS.map((t) => t.id)).toEqual(['oceano-oscuro', 'arena-claro']);
  });

  it('Estia (la de marca) no la toca ningún tema nuevo: conserva su paleta (si cambia, es decisión de marca y se actualiza aquí)', () => {
    const t = SKINS.estia.tokens;
    expect([t.bg, t.nav, t.surface1, t.text1, t.accent, t.btn]).toEqual(['#070D19', '#09111F', '#0F1A2E', '#EEF2F8', '#9DB4D6', '#1F3E78']);
    expect(SKINS.estia.nombre).toBe('ESTIA');
  });

  it('los temas que se ofrecen se distinguen entre sí (fondo y acento propios)', () => {
    const ofrecidos = [...SKINS_VISIBLES, ...SKINS_EN_PREPARACION];
    const huellas = ofrecidos.map((id) => `${SKINS[id].tokens.bg}|${SKINS[id].tokens.accent}`);
    expect(new Set(huellas).size).toBe(ofrecidos.length);
  });

  it('el fondo de cada tema deja leer un logo claro o uno oscuro (alguno de los dos llega a 4.5:1)', () => {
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

describe('migración sin pérdida de los temas quitados', () => {
  it('cada tema quitado apunta a uno que se conserva y se ofrece', () => {
    const ofrecidos = [...SKINS_VISIBLES, ...SKINS_EN_PREPARACION] as string[];
    for (const [quitado, nuevo] of Object.entries(EQUIVALENCIAS_SKIN)) {
      expect(ofrecidos, quitado + ' → ' + nuevo).toContain(nuevo);
      expect(ofrecidos, quitado + ' ya no se ofrece').not.toContain(quitado);
    }
  });

  it('un negocio o usuario con un tema quitado se ve con su equivalente', () => {
    expect(resolverSkin(null, 'pino-oscuro')).toBe('bosque');
    expect(resolverSkin(null, 'oscuro')).toBe('estia');
    expect(resolverSkin('ciruela-oscuro', 'estia')).toBe('borgona');
    expect(resolverSkin(null, 'arena-oscuro', { usuario: null })).toBe('espresso');
    expect(normalizarSkin('grafito')).toBe('grafito');
  });

  it('un tema claro quitado pasa a Claro solo para ADMIN/SOPORTE; para otro rol cae en el siguiente nivel o en ESTIA', () => {
    expect(resolverSkin(null, 'pizarra-claro', { rol: 'ADMIN' })).toBe('claro');
    expect(resolverSkin(null, 'pizarra-claro', { rol: 'CAJERO' })).toBe('estia');
    expect(resolverSkin('pizarra-claro', 'bosque', { rol: 'CAJERO' })).toBe('bosque');
  });

  it('index.html repite el mismo mapa que skins.ts', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8');
    for (const [q, n] of Object.entries(EQUIVALENCIAS_SKIN)) expect(html, q).toContain(`'${q}': '${n}'`);
  });

  it('skinsParaRol: 6 para todos y 10 para ADMIN/SOPORTE', () => {
    expect(skinsParaRol('CAJERO')).toHaveLength(6);
    expect(skinsParaRol('ADMIN')).toHaveLength(10);
  });
});
