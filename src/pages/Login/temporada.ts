// Motivos de temporada del login: se eligen solos por la fecha (puro, con spec). Sobrios: partículas suaves, nada que distraiga.
export type Forma = 'copo' | 'petalo' | 'chispa' | 'confeti' | 'luz';
export interface Motivo {
  clave: string;
  nombre: string;
  saludo: string;
  forma: Forma;
  /** Colores como «R G B», para armar rgb() en el lienzo. */
  colores: string[];
  cantidad: number;
  /** Velocidad vertical (px por cuadro): positivo cae, negativo sube. */
  vy: number;
  deriva: number;
  tam: [number, number];
  /** Guirnalda de luces tenues en el borde superior. */
  luces?: string[];
}

export const MOTIVOS: Motivo[] = [
  { clave: 'navidad', nombre: 'Navidad', saludo: 'Felices fiestas', forma: 'copo', colores: ['232 238 247', '201 214 234', '185 199 221'], cantidad: 60, vy: 0.5, deriva: 0.35, tam: [2, 5.5], luces: ['242 205 130', '205 120 125', '170 200 235'] },
  { clave: 'anio-nuevo', nombre: 'Año nuevo', saludo: 'Feliz año nuevo', forma: 'chispa', colores: ['230 201 138', '217 182 108', '241 226 184'], cantidad: 55, vy: -0.35, deriva: 0.25, tam: [1, 2.6] },
  { clave: 'amor', nombre: 'Amor y amistad', saludo: 'Feliz día del amor y la amistad', forma: 'petalo', colores: ['201 138 154', '181 112 127', '217 165 176'], cantidad: 36, vy: 0.5, deriva: 0.5, tam: [3, 6] },
  { clave: 'madres', nombre: 'Día de las madres', saludo: 'Feliz día de las madres', forma: 'petalo', colores: ['216 180 196', '196 160 182', '230 203 214'], cantidad: 34, vy: 0.45, deriva: 0.5, tam: [3, 6] },
  { clave: 'patrias', nombre: 'Fiestas patrias', saludo: 'Viva México', forma: 'confeti', colores: ['92 158 122', '232 228 218', '181 101 107'], cantidad: 46, vy: 0.7, deriva: 0.45, tam: [3, 6] },
  { clave: 'muertos', nombre: 'Día de muertos', saludo: 'Día de muertos', forma: 'petalo', colores: ['217 146 59', '199 125 43', '232 178 94'], cantidad: 42, vy: 0.5, deriva: 0.55, tam: [3, 6.5] },
];

const porClave = (c: string) => MOTIVOS.find((m) => m.clave === c) ?? null;

/** Motivo de la fecha dada (mes 1-12, día 1-31). Sin motivo = null. */
export function motivoDe(fecha: Date): Motivo | null {
  const m = fecha.getMonth() + 1;
  const d = fecha.getDate();
  if (m === 12 || (m === 1 && d <= 6)) return porClave(m === 1 && d <= 1 ? 'anio-nuevo' : 'navidad');
  if (m === 1 && d <= 10) return porClave('anio-nuevo');
  if (m === 2 && d >= 7 && d <= 14) return porClave('amor');
  if (m === 5 && d >= 3 && d <= 10) return porClave('madres');
  if (m === 9 && d >= 10 && d <= 16) return porClave('patrias');
  if ((m === 10 && d >= 25) || (m === 11 && d <= 3)) return porClave('muertos');
  return null;
}

/** `?motivo=navidad` fuerza uno para probarlo; `?motivo=ninguno` lo apaga. */
export function motivoElegido(fecha: Date, busqueda: string): Motivo | null {
  const q = new URLSearchParams(busqueda).get('motivo');
  if (q === 'ninguno') return null;
  return (q && porClave(q)) || motivoDe(fecha);
}
