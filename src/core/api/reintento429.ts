// «Demasiadas peticiones» (429) no significa que la sesión haya terminado: se espera y se reintenta.
export const MAX_REINTENTOS_429 = 5;

/** Milisegundos a esperar antes del reintento número `intento` (0 el primero); null cuando ya no se reintenta. */
export function esperaPara429(intento: number, retryAfter?: unknown): number | null {
  if (intento >= MAX_REINTENTOS_429) return null;
  const segundos = Number(retryAfter);
  if (Number.isFinite(segundos) && segundos > 0) return Math.min(segundos, 15) * 1000;
  return Math.min(1000 * 2 ** intento, 8000);
}

export const es429 = (e: unknown) => (e as { response?: { status?: number } })?.response?.status === 429;

export async function conReintento429<T>(pedir: () => Promise<T>, esperar: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  for (let intento = 0; ; intento++) {
    try {
      return await pedir();
    } catch (e) {
      const ms = es429(e) ? esperaPara429(intento, (e as { response?: { headers?: Record<string, unknown> } }).response?.headers?.['retry-after']) : null;
      if (ms === null) throw e;
      await esperar(ms);
    }
  }
}
