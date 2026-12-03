import { useMemo, useState } from 'react';
import { api } from '../../core/api/api';
import { ModalPOS } from '../../core/components/ModalPOS';
import { motivoDeRechazo } from '../../core/offline/saleDuplicate';
import { isNetworkOrTimeoutError } from '../../core/offline/db';
import { idsAgotados, pidePinParaAgotar, type Agotado } from './agotadosLogic';

interface Props {
  productos: Array<{ id: string; name: string }>;
  agotados: Agotado[];
  sucursalId: string;
  rol?: string | null;
  onCambio: () => Promise<void> | void;
  onClose: () => void;
}

const campo = 'w-full rounded-lg border !border-line !bg-nav px-3 py-2 text-sm !text-content-1';

export default function AgotadosModal({ productos, agotados, sucursalId, rol, onCambio, onClose }: Props) {
  const [busca, setBusca] = useState('');
  const [motivo, setMotivo] = useState('');
  const [alAbrir, setAlAbrir] = useState(true);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState('');
  const conPin = pidePinParaAgotar(rol);
  const marcados = idsAgotados(agotados);
  // Primero los agotados; luego el resto, filtrado por lo que se escriba.
  const filas = useMemo(() => {
    const ids = idsAgotados(agotados);
    return productos.filter((p) => p.name.toLowerCase().includes(busca.trim().toLowerCase()))
      .sort((a, b) => Number(ids.has(b.id)) - Number(ids.has(a.id)) || a.name.localeCompare(b.name)).slice(0, 40);
  }, [productos, busca, agotados]);

  async function cambiar(productoId: string) {
    if (conPin && !pin) { setError('El supervisor debe teclear su PIN.'); return; }
    setOcupado(productoId);
    setError('');
    const base = { productoId, sucursalId, ...(conPin ? { supervisorPin: pin } : {}) };
    try {
      if (marcados.has(productoId)) await api.post('/pos/agotados/reactivar', base);
      else await api.post('/pos/agotados', { ...base, motivo: motivo.trim() || undefined, reactivarAlAbrir: alAbrir });
      setPin('');
      await onCambio();
    } catch (e) {
      setError(isNetworkOrTimeoutError(e) ? 'Sin conexión: marcar o reactivar necesita internet.' : motivoDeRechazo(e) || 'No se pudo guardar.');
    } finally { setOcupado(''); }
  }

  return (
    <ModalPOS title="Productos agotados" subtitle="Lo agotado no se puede vender en esta sucursal." size="lg" onClose={onClose}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-sm !text-content-3">Buscar producto
            <input className={campo} value={busca} onChange={(e) => setBusca(e.target.value)} data-autofocus />
          </label>
          <label className="block text-sm !text-content-3">Motivo (opcional)
            <input className={campo} value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm !text-content-1">
            <input type="checkbox" checked={alAbrir} onChange={(e) => setAlAbrir(e.target.checked)} />
            Reactivar solo al abrir el siguiente turno
          </label>
          {conPin ? (
            <label className="block text-sm !text-content-3">PIN del supervisor
              <input className={campo} type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))} />
            </label>
          ) : null}
          {error ? <p role="alert" className="text-sm !text-danger">{error}</p> : null}
        </div>
        <ul className="max-h-[50vh] space-y-1 overflow-y-auto" aria-label="Productos">
          {filas.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border !border-line px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm">{p.name}{marcados.has(p.id) ? <span className="ml-2 text-xs !text-danger">Agotado</span> : null}</span>
              <button type="button" disabled={!!ocupado} onClick={() => void cambiar(p.id)} aria-label={`${marcados.has(p.id) ? 'Reactivar' : 'Marcar agotado'} ${p.name}`}
                className="rounded-lg !bg-surface-2 px-3 py-2 text-xs !text-content-1 disabled:opacity-50">
                {marcados.has(p.id) ? 'Reactivar' : 'Marcar agotado'}
              </button>
            </li>
          ))}
          {filas.length === 0 ? <li className="text-sm !text-content-3">Sin productos.</li> : null}
        </ul>
      </div>
    </ModalPOS>
  );
}
