import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aplicarFuente, FUENTES, FUENTES_SUGERIDAS, fuenteDe } from './fuentes';
import { SKINS } from './skins';

const css = readFileSync(resolve(__dirname, 'fuentes.css'), 'utf8');
const familias = new Set<string>();
for (const f of FUENTES) for (const pila of [f.pila, f.titulos, f.cifras]) if (pila) { const m = pila.match(/^'([^']+)'/); if (m) familias.add(m[1]); }

describe('tipografías de cliente (COLA-19)', () => {
  it('hay entre 10 y 12 pares, con nombres únicos y Montserrat (marca) primero', () => {
    expect(FUENTES.length).toBeGreaterThanOrEqual(10);
    expect(FUENTES.length).toBeLessThanOrEqual(12);
    expect(new Set(FUENTES.map((f) => f.nombre)).size).toBe(FUENTES.length);
    expect(FUENTES[0].nombre).toBe('Montserrat');
  });

  it('cada familia usada tiene su @font-face con archivo woff2 propio que existe (sin CDN) y font-display: swap', () => {
    for (const fam of familias) {
      const todos: string[] = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
      const bloques = todos.filter((b) => b.match(/font-family:\s*'([^']+)'/)?.[1] === fam);
      expect(bloques.length, `@font-face de ${fam}`).toBeGreaterThan(0);
      for (const b of bloques) {
        expect(b).toContain('font-display: swap');
        expect(b).not.toMatch(/https?:/);
        const ruta = b.match(/url\('([^']+)'\)/)![1];
        const archivo = resolve(__dirname, ruta);
        expect(existsSync(archivo), ruta).toBe(true);
        expect(statSync(archivo).size, ruta).toBeLessThan(80_000); // subconjunto latino: ninguna pasa de 80 kB
      }
    }
  });

  it('cada familia nueva trae su licencia abierta (OFL) en src/assets/fonts', () => {
    const licencias = ['source-sans-3', 'ibm-plex-sans', 'dm-sans', 'fraunces', 'source-serif-4', 'sora', 'barlow', 'jetbrains-mono', 'playfair-display', 'space-grotesk'];
    for (const l of licencias) {
      const t = readFileSync(resolve(__dirname, `../../assets/fonts/LICENSE-${l}.txt`), 'utf8');
      expect(t, l).toMatch(/SIL Open Font License/i);
    }
  });

  it('cada tema ofrecido tiene 3 sugerencias que existen en el catálogo', () => {
    for (const id of Object.keys(SKINS)) {
      if (id === 'oscuro') continue; // base interna: ya no se ofrece
      if (!FUENTES_SUGERIDAS[id]) continue;
      expect(FUENTES_SUGERIDAS[id]).toHaveLength(3);
      for (const n of FUENTES_SUGERIDAS[id]) expect(FUENTES.some((f) => f.nombre === n), `${id}: ${n}`).toBe(true);
    }
    for (const id of ['estia', 'grafito', 'bosque', 'borgona', 'espresso', 'oceano-oscuro', 'claro', 'arena-claro']) expect(FUENTES_SUGERIDAS[id], id).toBeDefined();
  });

  it('un valor desconocido o el antiguo «Inter» se ve como Montserrat', () => {
    expect(fuenteDe('Inter').nombre).toBe('Montserrat');
    expect(fuenteDe(null).nombre).toBe('Montserrat');
    expect(fuenteDe('IBM Plex Sans').nombre).toBe('IBM Plex Sans');
  });

  it('aplicarFuente fija cuerpo, títulos y cifras (el par), y sin par usa la del cuerpo', () => {
    const vars = new Map<string, string>();
    const doc = { documentElement: { style: { setProperty: (k: string, v: string) => void vars.set(k, v) } }, body: { style: { fontFamily: '' } } } as unknown as Document;
    aplicarFuente(fuenteDe('Libro contable'), doc);
    expect(vars.get('--fuente')).toContain('Source Sans 3');
    expect(vars.get('--fuente-titulos')).toContain('Source Serif 4');
    expect(vars.get('--fuente-cifras')).toContain('JetBrains Mono');
    aplicarFuente(fuenteDe('Montserrat'), doc);
    expect(vars.get('--fuente-titulos')).toBe(vars.get('--fuente'));
  });

  it('las cifras de todas las pantallas son tabulares (index.css)', () => {
    const index = readFileSync(resolve(__dirname, '../../index.css'), 'utf8');
    expect(index).toContain('font-variant-numeric: tabular-nums');
  });
});
