// Temas de color del cliente (COLA-16): 5 familias nuevas × claro y oscuro. «Estia» (la de marca) no se toca: es la skin `estia` (oscura)
// y `claro`. Cada tema se CONSTRUYE a partir de pocos colores semilla sobre la base Oscuro o Claro, y el contraste se corrige solo
// (WCAG AA: texto 4.5:1/7:1, bordes y foco 3:1, texto sobre botones 4.5:1), así que una paleta mal elegida nunca llega a la pantalla. Los
// estados (éxito, error, aviso), las series de las gráficas, los tonos de POS y el papel de las pantallas Lite se heredan de la base:
// los estados no cambian de color con la marca. Todo sale como tokens: ningún componente lleva colores sueltos.
import { aHex, aRgb, colorSobre, razon } from './contraste.ts';
import type { Tokens } from './skins.ts';

export type FamiliaId = 'estia' | 'oceano' | 'grafito' | 'arena' | 'bosque' | 'ciruela';
export type ModoTema = 'oscuro' | 'claro';
export type TemaNuevoId = `${Exclude<FamiliaId, 'estia'>}-${ModoTema}`;

interface Semilla { bg: string; tono: string; acento: string; boton: string }
interface Familia { id: Exclude<FamiliaId, 'estia'>; nombre: string; descripcion: string; oscuro: Semilla; claro: Semilla }

// `tono` es el color con el que se tiñen las superficies: en oscuro, el hacia el que se aclara el fondo; en claro, el hacia el que se oscurece.
export const FAMILIAS_NUEVAS: Familia[] = [
  { id: 'oceano', nombre: 'Océano', descripcion: 'Azules marinos con acento turquesa.',
    oscuro: { bg: '#071A24', tono: '#7FC4DC', acento: '#38BDF8', boton: '#0E6A8A' }, claro: { bg: '#EAF4F8', tono: '#0B3C52', acento: '#0369A1', boton: '#0369A1' } },
  { id: 'grafito', nombre: 'Grafito', descripcion: 'Gris azulado con acento violeta suave.',
    oscuro: { bg: '#12141A', tono: '#9AA6BD', acento: '#A5B4FC', boton: '#4F46E5' }, claro: { bg: '#F1F2F5', tono: '#262B36', acento: '#4338CA', boton: '#4338CA' } },
  { id: 'arena', nombre: 'Arena cálida', descripcion: 'Tierras y cobre, cálida y tranquila.',
    oscuro: { bg: '#1A1510', tono: '#D9B88F', acento: '#E0A458', boton: '#9A5B1E' }, claro: { bg: '#F7F1E7', tono: '#4A3520', acento: '#9A4F0B', boton: '#9A4F0B' } },
  { id: 'bosque', nombre: 'Bosque sobrio', descripcion: 'Verdes profundos, sobria.',
    oscuro: { bg: '#0E1712', tono: '#9CC4A8', acento: '#6FCF97', boton: '#2F7A52' }, claro: { bg: '#EDF3EE', tono: '#1E3B2A', acento: '#1F6B43', boton: '#1F6B43' } },
  { id: 'ciruela', nombre: 'Ciruela', descripcion: 'Vino y ciruela con acento rosa.',
    oscuro: { bg: '#1A0F18', tono: '#C9A0BE', acento: '#F0A3C4', boton: '#8A2D63' }, claro: { bg: '#F7EEF3', tono: '#4A1D3C', acento: '#8A2D63', boton: '#8A2D63' } },
];

/** a→b en la proporción t (0 = a, 1 = b). */
export function mezclar(a: string, b: string, t: number): string {
  const x = aRgb(a), y = aRgb(b);
  return aHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** Mueve `color` hacia `meta` (blanco o negro) hasta que contraste `minimo` con TODOS los fondos. */
function asegurar(color: string, fondos: string[], minimo: number, meta: string): string {
  let c = color;
  for (let i = 0; i <= 40 && fondos.some((f) => razon(c, f) < minimo); i++) c = mezclar(color, meta, (i + 1) / 40);
  return c;
}

function construir(base: Tokens, s: Semilla, modo: ModoTema): Tokens {
  const oscuro = modo === 'oscuro';
  const meta = oscuro ? '#FFFFFF' : '#000000'; // hacia dónde se «refuerza» el texto y los bordes
  const bg = s.bg;
  // Escalera de superficies
  const sup = oscuro
    ? { nav: mezclar(bg, s.tono, 0.08), surface1: mezclar(bg, s.tono, 0.13), field: mezclar(bg, s.tono, 0.18), surface2: mezclar(bg, s.tono, 0.22), surface3: mezclar(bg, s.tono, 0.36), surface4: mezclar(bg, s.tono, 0.5) }
    : { nav: '#FFFFFF', surface1: '#FFFFFF', field: mezclar(bg, s.tono, 0.04), surface2: mezclar(bg, s.tono, 0.09), surface3: mezclar(bg, s.tono, 0.16), surface4: mezclar(bg, s.tono, 0.26) };
  const fondosLectura = [bg, sup.nav, sup.surface1, sup.field, sup.surface2];
  const text1 = asegurar(oscuro ? mezclar('#FFFFFF', s.tono, 0.06) : mezclar('#000000', s.tono, 0.35), [...fondosLectura, sup.surface3, sup.surface4], 7, meta);
  const text2 = asegurar(oscuro ? mezclar('#FFFFFF', s.tono, 0.35) : mezclar('#000000', s.tono, 0.55), fondosLectura, 4.5, meta);
  const text3 = asegurar(oscuro ? mezclar('#FFFFFF', s.tono, 0.55) : mezclar('#000000', s.tono, 0.7), fondosLectura, 4.5, meta);
  const modal = sup.surface1;
  const borderField = asegurar(mezclar(bg, meta, 0.45), [bg, sup.surface1, sup.field, modal], 3, meta);
  const acento = asegurar(s.acento, [bg, sup.nav, sup.surface1, sup.field, modal], 4.5, meta);
  // Botón primario: el texto «onSolid» de la base debe leerse sobre él y sobre su hover.
  let btn = s.boton;
  const hover = (c: string) => mezclar(c, oscuro ? '#000000' : '#000000', 0.14);
  for (let i = 0; i < 40 && (razon(base.onSolid, btn) < 4.5 || razon(base.onSolid, hover(btn)) < 4.5); i++) btn = mezclar(s.boton, '#000000', (i + 1) / 40);
  // Fondos «de énfasis» donde también se escribe el acento (chips, tarjetas de estado, selección) o un estado (tarjeta teñida de rojo/verde)
  const enfasis = [sup.surface3, sup.surface4, mezclar(sup.surface1, acento, 0.25), mezclar(sup.surface2, acento, 0.25)];
  const acentoEnfasis = asegurar(acento, [bg, sup.nav, sup.surface1, sup.field, modal, ...enfasis], 4.5, meta);
  const fondosEstado = [bg, sup.surface1, sup.field, modal, sup.surface2, mezclar(sup.surface1, base.stDanger, 0.15), mezclar(sup.surface1, base.stOk, 0.15)];
  const focus = asegurar(acento, [bg, sup.surface1, sup.field, modal], 3, meta);
  const textSoft = asegurar(text2, [bg, sup.nav, sup.surface2], 4.5, meta);
  return {
    ...base,
    // los estados conservan su color de la base; solo se refuerzan si sobre las superficies de este tema no llegan a 4.5:1
    ok: asegurar(base.ok, [bg, sup.surface1, sup.field, modal, sup.surface2], 4.5, meta),
    danger: asegurar(base.danger, [bg, sup.surface1, sup.field, modal, sup.surface2], 4.5, meta),
    warn: asegurar(base.warn, [bg, sup.surface1, sup.field, modal, sup.surface2], 4.5, meta),
    bg, ...sup, border: oscuro ? sup.surface3 : mezclar(bg, s.tono, 0.2), borderField,
    text1, text2, text3,
    accent: acentoEnfasis, onAccent: colorSobre(acentoEnfasis), link: acentoEnfasis,
    stOk: asegurar(base.stOk, fondosEstado, 4.5, meta), stDanger: asegurar(base.stDanger, fondosEstado, 4.5, meta),
    btn, btnHover: hover(btn), focus,
    canvas: bg, panel: sup.nav, popover: oscuro ? sup.surface2 : '#FFFFFF', modal, textSoft, textBright: text1,
    accentAlt: asegurar(acento, [sup.nav], 3, meta), chip: mezclar(sup.surface1, acento, 0.25),
    surfaceAlt: sup.field, navAlt: sup.nav,
    marcaCian: acento, marcaAzul: btn, marcaCobalto: sup.surface3, marcaFaceta: acento, marcaFacetaOsc: sup.surface2,
  };
}

/** Los 10 temas nuevos, listos para sumarse a SKINS. `oscuro` y `claro` son los tokens de las skins base de las que se heredan estados y tonos. */
export function construirTemas(oscuro: Tokens, claro: Tokens): Record<TemaNuevoId, { nombre: string; descripcion: string; alfaTextoMin: number; tokens: Tokens }> {
  const salida = {} as Record<TemaNuevoId, { nombre: string; descripcion: string; alfaTextoMin: number; tokens: Tokens }>;
  for (const f of FAMILIAS_NUEVAS) {
    salida[`${f.id}-oscuro`] = { nombre: `${f.nombre} oscuro`, descripcion: f.descripcion, alfaTextoMin: 0, tokens: construir(oscuro, f.oscuro, 'oscuro') };
    salida[`${f.id}-claro`] = { nombre: `${f.nombre} claro`, descripcion: f.descripcion, alfaTextoMin: 0.7, tokens: construir(claro, f.claro, 'claro') };
  }
  return salida;
}

/** Familias para el selector de Apariencia: cada una con su skin oscura y su skin clara. */
export interface FamiliaSelector { id: FamiliaId; nombre: string; descripcion: string; oscuro: string; claro: string }
export const FAMILIAS: FamiliaSelector[] = [
  { id: 'estia', nombre: 'Estia', descripcion: 'La de marca: grafito sobrio.', oscuro: 'estia', claro: 'claro' },
  ...FAMILIAS_NUEVAS.map((f) => ({ id: f.id, nombre: f.nombre, descripcion: f.descripcion, oscuro: `${f.id}-oscuro`, claro: `${f.id}-claro` })),
];
