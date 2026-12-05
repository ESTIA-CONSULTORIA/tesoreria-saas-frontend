import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('../api/api', () => ({ api: { get: (url: string) => get(url) } }));

import { useLogos } from './useLogos';
import { esOscuro, luminosidadMedia, UMBRAL_OSCURO } from './luminosidad';

const A = 'data:image/png;base64,AAAA';
const B = 'data:image/png;base64,BBBB';

describe('logo del cliente', () => {
  beforeEach(() => { useLogos.getState().olvidar(); get.mockReset(); });

  it('cada negocio tiene su casilla: el de A nunca sale para B', async () => {
    get.mockImplementation(async (url: string) => ({ data: url.endsWith('/a') ? { logoUrl: A, name: 'Alfa' } : { logoUrl: B, name: 'Beta' } }));
    await useLogos.getState().cargar('a');
    expect(useLogos.getState().porId.b).toBeUndefined();
    await useLogos.getState().cargar('b');
    expect(useLogos.getState().porId.a).toEqual({ logo: A, nombre: 'Alfa' });
    expect(useLogos.getState().porId.b).toEqual({ logo: B, nombre: 'Beta' });
    expect(get.mock.calls.map((c) => c[0])).toEqual(['/tenant-settings/a', '/tenant-settings/b']);
  });

  it('una respuesta atrasada no pisa el logo recién guardado', async () => {
    let responder!: (v: unknown) => void;
    get.mockReturnValue(new Promise((r) => { responder = r; }));
    const pendiente = useLogos.getState().cargar('a');
    useLogos.getState().fijar('a', { logo: B });
    responder({ data: { logoUrl: A } });
    await pendiente;
    expect(useLogos.getState().porId.a.logo).toBe(B);
  });

  it('negocio sin ajustes: sin logo; si el servidor falla no se guarda respuesta', async () => {
    get.mockResolvedValueOnce({ data: null }).mockRejectedValueOnce(new Error('sin red'));
    await useLogos.getState().cargar('c');
    expect(useLogos.getState().porId.c).toEqual({ logo: '', nombre: '' });
    await useLogos.getState().cargar('d');
    expect(useLogos.getState().porId.d).toBeUndefined();
    expect(useLogos.getState().fallidos.d).toBe(true); // la pantalla muestra ESTIA en vez de quedarse en blanco
  });

  it('no acepta direcciones que no sean imagen', () => {
    useLogos.getState().fijar('a', { logo: 'javascript:alert(1)' });
    expect(useLogos.getState().porId.a.logo).toBe('');
  });

  it('un logo oscuro se distingue de uno claro, sin contar lo transparente', () => {
    expect(luminosidadMedia([10, 10, 10, 255, 255, 255, 255, 0])!).toBeLessThan(UMBRAL_OSCURO);
    expect(luminosidadMedia([250, 250, 250, 255])!).toBeGreaterThan(UMBRAL_OSCURO);
    expect(luminosidadMedia([0, 0, 0, 0])).toBeNull();
    expect(esOscuro({} as HTMLImageElement)).toBe(false); // sin lienzo disponible no rompe
  });
});
