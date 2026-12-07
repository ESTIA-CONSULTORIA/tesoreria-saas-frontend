// Tipografías disponibles en Apariencia (COLA-19, lote B). Todas se sirven desde el propio sistema (fuentes.css, woff2 latino con ñ y acentos, licencia
// abierta OFL en src/assets/fonts/LICENSE-*.txt): sin Google Fonts. El navegador solo descarga la familia que se usa, así que tener muchas no pesa.
// Cada una es un PAR: `pila` para el cuerpo, `titulos` para los encabezados y `cifras` (opcional) para montos y columnas numéricas. Todas llevan
// cifras tabulares (index.css). La tipografía de la marca ESTIA (login, logos, tema Estia) no cambia: este catálogo es del cliente dentro de su empresa.
// Cualquier otro valor guardado (p. ej. «Inter», el antiguo por defecto) se ve como Montserrat.
export interface Fuente { nombre: string; pila: string; titulos?: string; cifras?: string; estilo: string; descripcion: string }

const SANS = "system-ui, sans-serif";
const SERIF = "Georgia, serif";
const MONO = "ui-monospace, monospace";

export const FUENTES: Fuente[] = [
  { nombre: 'Montserrat', pila: `'Montserrat', 'Inter', ${SANS}`, estilo: 'Geométrica de marca', descripcion: 'Geométrica, la de la marca ESTIA' },
  { nombre: 'Source Sans 3', pila: `'Source Sans 3', ${SANS}`, estilo: 'Humanista legible', descripcion: 'Humanista, muy legible en tablas a 12–13 px' },
  { nombre: 'IBM Plex Sans', pila: `'IBM Plex Sans', ${SANS}`, cifras: `'JetBrains Mono', ${MONO}`, estilo: 'Técnica', descripcion: 'Técnica, de ingeniería; cifras en monoespaciada' },
  { nombre: 'Barlow', pila: `'Barlow', ${SANS}`, estilo: 'Moderna estrecha', descripcion: 'Estrecha: cabe más en pantallas densas y 1366×768' },
  { nombre: 'DM Sans', pila: `'DM Sans', ${SANS}`, estilo: 'Redondeada amable', descripcion: 'Redondeada y amable, geométrica suave' },
  { nombre: 'Fraunces', pila: `'Source Sans 3', ${SANS}`, titulos: `'Fraunces', ${SERIF}`, estilo: 'Serif editorial + sans', descripcion: 'Títulos editoriales Fraunces con cuerpo Source Sans' },
  { nombre: 'Source Serif 4', pila: `'Source Serif 4', ${SERIF}`, titulos: `'Source Serif 4', ${SERIF}`, estilo: 'Serif de lectura', descripcion: 'Serif de lectura, para reportes y documentos' },
  { nombre: 'Sora', pila: `'Sora', ${SANS}`, estilo: 'Grotesca con personalidad', descripcion: 'Grotesca amplia y moderna' },
  { nombre: 'Space Grotesk', pila: `'Space Grotesk', ${SANS}`, estilo: 'Grotesca técnica', descripcion: 'Grotesca con carácter técnico' },
  { nombre: 'Playfair Display', pila: `'Source Sans 3', ${SANS}`, titulos: `'Playfair Display', ${SERIF}`, estilo: 'Serif elegante + sans', descripcion: 'Títulos Playfair, serif clásica, con cuerpo Source Sans' },
  { nombre: 'Libro contable', pila: `'Source Sans 3', ${SANS}`, titulos: `'Source Serif 4', ${SERIF}`, cifras: `'JetBrains Mono', ${MONO}`, estilo: 'Libro contable', descripcion: 'Títulos serif, texto sans y cifras destacadas en monoespaciada' },
  { nombre: 'JetBrains Mono', pila: `'JetBrains Mono', ${MONO}`, estilo: 'Monoespaciada', descripcion: 'Monoespaciada, estilo terminal' },
];

/** Tres sugerencias por tema (la primera es la que mejor le va). Estia sugiere su marca primero. */
export const FUENTES_SUGERIDAS: Record<string, string[]> = {
  estia: ['Montserrat', 'IBM Plex Sans', 'Libro contable'],
  grafito: ['IBM Plex Sans', 'Space Grotesk', 'Barlow'],
  bosque: ['Source Sans 3', 'DM Sans', 'Fraunces'],
  borgona: ['Fraunces', 'Playfair Display', 'Source Sans 3'],
  espresso: ['Source Serif 4', 'Libro contable', 'Fraunces'],
  'oceano-oscuro': ['DM Sans', 'Sora', 'Montserrat'],
  claro: ['Montserrat', 'Source Sans 3', 'IBM Plex Sans'],
  'arena-claro': ['Source Serif 4', 'DM Sans', 'Libro contable'],
  contraste: ['Source Sans 3', 'IBM Plex Sans', 'Montserrat'],
  isotipo: ['Montserrat', 'Sora', 'Space Grotesk'],
};

export const fuenteDe = (nombre: string | null | undefined): Fuente => FUENTES.find((f) => f.nombre === nombre) ?? FUENTES[0];

/** Aplica la tipografía al documento (variables CSS que usa diseno.css). */
export function aplicarFuente(f: Fuente, doc: Document = document): void {
  doc.documentElement.style.setProperty('--fuente', f.pila);
  doc.documentElement.style.setProperty('--fuente-titulos', f.titulos ?? f.pila);
  doc.documentElement.style.setProperty('--fuente-cifras', f.cifras ?? f.pila);
  doc.body.style.fontFamily = f.pila;
}
