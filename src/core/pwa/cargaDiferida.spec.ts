/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { esFalloDeDescarga } from './falloDeDescarga';

describe('carga diferida de pantallas', () => {
  // El archivo principal no puede pasar de 2 MiB (límite de la app instalable): las pantallas nuevas van con lazy().
  it('App.tsx solo importa de forma directa la entrada y lo que se ve antes de navegar', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    const directas = [...app.matchAll(/^import .*from ["']\.\/pages\/([^"']+)["'];/gm)].map((m) => m[1]);
    expect(directas.sort()).toEqual(['Login/LoginPage', 'ejecutivo/PuertaPin', 'ejecutivo/ejecutivoLogic', 'prueba/PruebaWizard']);
  });

  it('distingue un fallo de descarga de un error de la pantalla', () => {
    expect(esFalloDeDescarga(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js'))).toBe(true);
    expect(esFalloDeDescarga(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(esFalloDeDescarga(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
  });
});
