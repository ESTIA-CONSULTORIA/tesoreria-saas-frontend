import { useEffect } from 'react';
import { create } from 'zustand';
import { api } from '../api/api';
import { conReintento429 } from '../api/reintento429';

// Logo de cada cliente, guardado en memoria POR NEGOCIO. Nunca se persiste en el navegador ni se comparte una casilla entre negocios:
// así no puede verse el logo de otra empresa al cambiar de sesión o de negocio.
export interface LogoNegocioDatos { logo: string; nombre: string }

const mostrable = (v: unknown): string => (typeof v === 'string' && /^(data:image\/|https?:\/\/|\/)/i.test(v) ? v : '');

interface Logos {
  porId: Record<string, LogoNegocioDatos>;
  fallidos: Record<string, true>;
  cargar: (id: string) => Promise<void>;
  fijar: (id: string, cambio: Partial<LogoNegocioDatos>) => void;
  olvidar: () => void;
}

const enCurso = new Set<string>();
const SIN_LOGO: LogoNegocioDatos = { logo: '', nombre: '' };

export const useLogos = create<Logos>((set, get) => ({
  porId: {},
  fallidos: {},
  cargar: async (id) => {
    if (!id || get().porId[id] || enCurso.has(id)) return;
    enCurso.add(id);
    try {
      // Desde el primer fallo se muestra ESTIA (nada en blanco) aunque se siga reintentando.
      const marcar = (e: unknown) => { set((s) => ({ fallidos: { ...s.fallidos, [id]: true } })); throw e; };
      const r = await conReintento429(() => api.get(`/tenant-settings/${id}`).catch(marcar));
      // Si mientras llegaba la respuesta se guardó un logo nuevo, manda el nuevo.
      if (!get().porId[id]) get().fijar(id, { logo: r.data?.logoUrl, nombre: r.data?.name });
    } catch {
      // Sin respuesta no se guarda nada como logo del negocio: mientras, se ve ESTIA, y se reintenta la próxima vez que se abra la pantalla.
      set((s) => ({ fallidos: { ...s.fallidos, [id]: true } }));
    } finally {
      enCurso.delete(id);
    }
  },
  fijar: (id, cambio) => {
    if (!id) return;
    set((s) => {
      const previo = s.porId[id] ?? { logo: '', nombre: '' };
      return { porId: { ...s.porId, [id]: {
        logo: 'logo' in cambio ? mostrable(cambio.logo) : previo.logo,
        nombre: 'nombre' in cambio ? cambio.nombre || '' : previo.nombre,
      } } };
    });
  },
  olvidar: () => set({ porId: {}, fallidos: {} }),
}));

/** Logo del negocio `id`. `undefined` mientras no se sabe; sin negocio, o si el servidor no respondió, datos vacíos. */
export function useLogoNegocio(id: string | null | undefined): LogoNegocioDatos | undefined {
  const datos = useLogos((s) => (id ? s.porId[id] : undefined));
  const cargar = useLogos((s) => s.cargar);
  const fallo = useLogos((s) => (id ? !!s.fallidos[id] : false));
  useEffect(() => { if (id) void cargar(id); }, [id, cargar]);
  return id && !fallo ? datos : datos ?? SIN_LOGO;
}
