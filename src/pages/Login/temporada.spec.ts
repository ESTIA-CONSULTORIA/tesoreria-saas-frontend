import { describe, expect, it } from 'vitest';
import { motivoDe, motivoElegido } from './temporada';

describe('motivos de temporada del login', () => {
  it('diciembre es Navidad y el 1 de enero, año nuevo', () => {
    expect(motivoDe(new Date(2026, 11, 6))?.clave).toBe('navidad');
    expect(motivoDe(new Date(2027, 0, 1))?.clave).toBe('anio-nuevo');
    expect(motivoDe(new Date(2027, 0, 4))?.clave).toBe('navidad');
  });
  it('fechas de otras temporadas y días sin motivo', () => {
    expect(motivoDe(new Date(2026, 10, 2))?.clave).toBe('muertos');
    expect(motivoDe(new Date(2026, 8, 15))?.clave).toBe('patrias');
    expect(motivoDe(new Date(2026, 5, 20))).toBeNull();
  });
  it('?motivo= fuerza o apaga', () => {
    expect(motivoElegido(new Date(2026, 5, 20), '?motivo=navidad')?.clave).toBe('navidad');
    expect(motivoElegido(new Date(2026, 11, 6), '?motivo=ninguno')).toBeNull();
  });
});
