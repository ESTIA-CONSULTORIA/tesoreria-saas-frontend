import { describe, expect, it } from 'vitest';
import { MAX_ADJUNTO, medidas, nombreReducido, OBJETIVO, PASOS, reducirFoto } from './reducirFoto';

describe('reducir fotos del chat', () => {
  it('escala conservando la proporción y nunca agranda', () => {
    expect(medidas(4000, 3000, 2000)).toEqual({ ancho: 2000, alto: 1500 });
    expect(medidas(3000, 4000, 1000)).toEqual({ ancho: 750, alto: 1000 });
    expect(medidas(800, 600, 2400)).toEqual({ ancho: 800, alto: 600 });
  });
  it('los intentos van de mayor a menor y el objetivo queda bajo el límite', () => {
    expect(PASOS.map((p) => p.lado)).toEqual([...PASOS.map((p) => p.lado)].sort((a, b) => b - a));
    expect(OBJETIVO).toBeLessThan(MAX_ADJUNTO);
    expect(nombreReducido('IMG_2031.PNG')).toBe('IMG_2031.jpg');
    expect(nombreReducido('.png')).toBe('foto.jpg');
  });
  it('lo que ya cabe, o no es una imagen, se envía tal cual', async () => {
    const chica = { size: 1000, type: 'image/png', name: 'a.png' } as File;
    const pdf = { size: MAX_ADJUNTO + 1, type: 'application/pdf', name: 'a.pdf' } as File;
    expect(await reducirFoto(chica)).toBe(chica);
    expect(await reducirFoto(pdf)).toBe(pdf);
  });
});
