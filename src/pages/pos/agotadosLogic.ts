// Productos agotados: quién puede marcarlos y cómo se recuerdan sin conexión (el servidor decide siempre; esto es la pantalla).
export interface Agotado { productoId: string; sucursalId: string; motivo?: string | null; marcadoPor?: string; marcadoEn?: string; reactivarAlAbrir?: boolean }

export const puedeAgotarDirecto = (rol?: string | null) => ['ADMIN', 'GERENTE', 'SOPORTE', 'CAPITAN'].includes(rol ?? '');
export const pidePinParaAgotar = (rol?: string | null) => ['CAJERO', 'RECEPCION'].includes(rol ?? '');
export const puedeVerBotonAgotados = (rol?: string | null) => puedeAgotarDirecto(rol) || pidePinParaAgotar(rol);

export const claveAgotados = (tenantId?: string | null, sucursalId?: string | null) => `estia.agotados.${tenantId ?? 'x'}.${sucursalId ?? 'x'}`;

export function leerAgotados(texto: string | null): Agotado[] {
  try {
    const x = JSON.parse(texto ?? '') as unknown;
    return Array.isArray(x) ? x.filter((a): a is Agotado => typeof (a as Agotado)?.productoId === 'string') : [];
  } catch { return []; }
}

/** Respuesta del servidor; «disponible: false» mientras falte la actualización de base. */
export function deRespuesta(data: unknown): { disponible: boolean; agotados: Agotado[] } {
  const x = data as { disponible?: unknown; agotados?: unknown } | null;
  return { disponible: x?.disponible === true, agotados: leerAgotados(JSON.stringify(x?.agotados ?? [])) };
}

export const idsAgotados = (lista: Agotado[]) => new Set(lista.map((a) => a.productoId));
