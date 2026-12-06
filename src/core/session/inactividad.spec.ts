import { describe, expect, it } from 'vitest';
import { segundosRestantes } from './inactividad';

describe('segundosRestantes', () => {
  it('sin marca previa cuenta el periodo completo', () => expect(segundosRestantes(0, 1000, 30)).toBe(1800));
  it('descuenta el tiempo transcurrido', () => expect(segundosRestantes(1_000_000, 1_600_000, 30)).toBe(1200));
  it('nunca baja de cero, ni con días de ausencia', () => expect(segundosRestantes(1_000_000, 1_000_000 + 3 * 86_400_000, 30)).toBe(0));
});
