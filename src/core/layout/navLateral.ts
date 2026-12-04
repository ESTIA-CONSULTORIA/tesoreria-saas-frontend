// Marco nuevo (barra lateral): qué va en cada grupo y qué pestañas de módulo se muestran arriba. Puro, con spec.
// Interruptor para volver al diseño anterior: compilar con VITE_DISENO_ANTERIOR=true, o en un equipo concreto
// localStorage.ui_diseno_anterior = '1'. No cambia permisos: solo reordena lo que el rol ya podía ver.
export function esDisenoNuevo(env: string | undefined, preferencia: string | null): boolean {
  return env !== 'true' && preferencia !== '1';
}

export const GRUPOS_NAV: { titulo: string; claves: string[] }[] = [
  { titulo: '', claves: ['dashboard'] },
  { titulo: 'Operación', claves: ['pos', 'compras', 'costos', 'corte_retroactivo'] },
  { titulo: 'Finanzas', claves: ['tesoreria', 'reportes'] },
  { titulo: 'Personas', claves: ['rh', 'membresias', 'pacientes'] },
  { titulo: 'Administración', claves: ['empresas', 'sucursales', 'usuarios', 'auditoria', 'integraciones', 'centro_soluciones', 'soporte'] },
];

/** Reparte los módulos visibles en sus grupos; los grupos vacíos desaparecen y nada visible se pierde. */
export function agruparNav<T extends { key: string }>(visibles: T[]): { titulo: string; items: T[] }[] {
  const grupos = GRUPOS_NAV.map((g) => ({ titulo: g.titulo, items: g.claves.flatMap((c) => visibles.filter((v) => v.key === c)) }));
  const conocidas = new Set(GRUPOS_NAV.flatMap((g) => g.claves));
  const sueltos = visibles.filter((v) => !conocidas.has(v.key));
  if (sueltos.length) grupos.push({ titulo: 'Más', items: sueltos });
  return grupos.filter((g) => g.items.length > 0);
}

const PROPIAS: [string, string][] = [['/companies', 'empresas'], ['/branches', 'sucursales'], ['/users', 'usuarios'], ['/roles', 'usuarios']];
/** Empresas, Sucursales y Usuarios son entradas propias de la barra lateral (antes colgaban de Dashboard y saltaban de módulo). */
export function claveActivaLateral(pathname: string, claveAnterior: string | null): string | null {
  return PROPIAS.find(([p]) => pathname === p || pathname.startsWith(p + '/'))?.[1] ?? claveAnterior;
}

/** Pestañas de módulo arriba: sin las que la pantalla ya trae (RH), sin «Usuarios» (está en la lateral) y sin barras de una sola. */
export function pestanasLaterales<T extends { path: string }>(clave: string | null, items: T[]): T[] {
  if (!clave || ['dashboard', 'empresas', 'sucursales', 'usuarios', 'rh'].includes(clave)) return [];
  const r = items.filter((i) => i.path !== '/users');
  return r.length > 1 ? r : [];
}
