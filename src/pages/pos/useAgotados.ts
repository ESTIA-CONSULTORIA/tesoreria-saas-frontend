import { useCallback, useEffect, useState } from 'react';
import { api } from '../../core/api/api';
import { claveAgotados, deRespuesta, leerAgotados, type Agotado } from './agotadosLogic';

const leer = (clave: string) => { try { return leerAgotados(localStorage.getItem(clave)); } catch { return []; } };

/** Lista de agotados de la sucursal; sin conexión vale la última que se vio en este equipo. Se vuelve a pedir cada minuto y al cambiar `refresco`. */
export function useAgotados(tenantId?: string | null, sucursalId?: string | null, refresco?: string | null) {
  const clave = claveAgotados(tenantId, sucursalId);
  const [lista, setLista] = useState<Agotado[]>(() => leer(clave));
  const [disponible, setDisponible] = useState(false);
  const recargar = useCallback(async () => {
    if (!sucursalId) return;
    try {
      const r = await api.get('/pos/agotados', { params: { sucursalId } });
      const { disponible: hay, agotados: nueva } = deRespuesta(r.data);
      setDisponible(hay);
      setLista(nueva);
      try { localStorage.setItem(clave, JSON.stringify(nueva)); } catch { /* sin espacio: solo se pierde el recuerdo sin conexión */ }
    } catch { setLista(leer(clave)); }
  }, [clave, sucursalId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la carga es asíncrona
    void recargar();
    const cada = setInterval(() => void recargar(), 60_000);
    return () => clearInterval(cada);
  }, [recargar, refresco]);
  return { lista, disponible, recargar };
}
