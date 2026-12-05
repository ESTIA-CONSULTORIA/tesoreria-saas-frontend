import { describe, expect, it } from 'vitest';
import { conReintento429, esperaPara429, MAX_REINTENTOS_429 } from './reintento429';

const error = (status: number, headers: Record<string, string> = {}) => ({ response: { status, headers } });
const sinEsperar = async () => undefined;

describe('reintento ante 429', () => {
  it('espera cada vez más, respeta Retry-After con tope y deja de insistir', () => {
    expect([0, 1, 2, 3, 4].map((i) => esperaPara429(i))).toEqual([1000, 2000, 4000, 8000, 8000]);
    expect(esperaPara429(0, '3')).toBe(3000);
    expect(esperaPara429(0, '600')).toBe(15000);
    expect(esperaPara429(MAX_REINTENTOS_429)).toBeNull();
  });
  it('reintenta hasta que el servidor contesta', async () => {
    let n = 0;
    await expect(conReintento429(async () => { if (++n < 3) throw error(429); return 'ok'; }, sinEsperar)).resolves.toBe('ok');
    expect(n).toBe(3);
  });
  it('no reintenta otros errores y devuelve el 429 si se agota', async () => {
    let n = 0;
    await expect(conReintento429(async () => { n++; throw error(401); }, sinEsperar)).rejects.toMatchObject({ response: { status: 401 } });
    expect(n).toBe(1);
    n = 0;
    await expect(conReintento429(async () => { n++; throw error(429); }, sinEsperar)).rejects.toMatchObject({ response: { status: 429 } });
    expect(n).toBe(MAX_REINTENTOS_429 + 1);
  });
});
