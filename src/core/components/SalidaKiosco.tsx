import { useState } from 'react';
import axios from 'axios';

const API = ((import.meta.env.VITE_API_URL as string) || 'https://api.estiaconsultoria.com') + '/api/v1';
const SESIONES = ['lite_shift', 'lite_company', 'cocina_session', 'mesero_session'];

/**
 * Salida siempre a la vista en las pantallas sin menú (caja rápida, cocina, mesero, vista ejecutiva): cierra la sesión de NIP
 * de este equipo y regresa a la portada. `conSesion={false}` cuando la pantalla no usa la sesión de caja.
 */
export default function SalidaKiosco({ flotante = false, antes }: { flotante?: boolean; antes?: () => Promise<unknown> }) {
  const [saliendo, setSaliendo] = useState(false);
  const salir = async () => {
    setSaliendo(true);
    if (antes) await antes();
    else {
      await axios.post(`${API}/pos/cashiers/logout`, {}, { withCredentials: true }).catch(() => undefined);
      SESIONES.forEach((k) => sessionStorage.removeItem(k));
    }
    window.location.assign('/login');
  };
  return (
    <button type="button" disabled={saliendo} onClick={() => void salir()}
      className="min-h-[44px] rounded-lg border border-line bg-surface-1 px-4 text-sm text-content-1"
      style={flotante ? { position: 'fixed', top: 8, right: 8, zIndex: 60 } : undefined}>
      ← Salir
    </button>
  );
}
