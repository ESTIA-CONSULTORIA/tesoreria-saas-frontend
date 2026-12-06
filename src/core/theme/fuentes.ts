// Tipografías disponibles en Apariencia. Todas se sirven desde el propio sistema (fuentes.css), sin Google Fonts.
// Se eligieron muy distintas entre sí para que el cambio se note: geométrica, serif, grotesca y monoespaciada. Cualquier otro valor guardado (p. ej. «Inter», el antiguo por defecto) se ve como Montserrat.
export interface Fuente { nombre: string; pila: string; descripcion: string }

export const FUENTES: Fuente[] = [
  { nombre: 'Montserrat', pila: "'Montserrat', 'Inter', system-ui, sans-serif", descripcion: 'Geométrica, la de la marca ESTIA' },
  { nombre: 'Playfair Display', pila: "'Playfair Display', Georgia, serif", descripcion: 'Serif clásica, editorial' },
  { nombre: 'Space Grotesk', pila: "'Space Grotesk', system-ui, sans-serif", descripcion: 'Grotesca con carácter técnico' },
  { nombre: 'JetBrains Mono', pila: "'JetBrains Mono', ui-monospace, monospace", descripcion: 'Monoespaciada, estilo terminal' },
];
