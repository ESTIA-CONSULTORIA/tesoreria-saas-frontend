import { useCallback, useEffect, useState } from 'react';
import { api } from '../../core/api/api';
import { leerTipoCambio, SIN_DOLARES, type TipoCambioInfo } from './dolaresLogic';

/** Tipo de cambio del día. Sin conexión no hay dólares (no se recuerda uno viejo). Se vuelve a pedir cada 5 minutos y al abrir el cobro. */
export function useTipoCambio(refresco?: unknown) {
  const [info, setInfo] = useState<TipoCambioInfo>(SIN_DOLARES);
  const recargar = useCallback(async () => {
    try { setInfo(leerTipoCambio((await api.get('/pos/tipo-cambio')).data)); } catch { setInfo(SIN_DOLARES); }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la carga es asíncrona
    void recargar();
    const cada = setInterval(() => void recargar(), 300_000);
    return () => clearInterval(cada);
  }, [recargar, refresco]);
  return { info, recargar };
}
