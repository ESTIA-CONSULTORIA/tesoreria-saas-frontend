import { useRef, useState } from 'react';
import { api } from '../../../core/api/api';
import { Boton } from '../../../core/components/Boton';
import { ModalPOS } from '../../../core/components/ModalPOS';
import { ModalFooter } from '../../../core/components/ModalFooter';
import { AlertaModal } from '../../../core/components/AlertaModal';
import { TecladoNumerico } from '../../../core/components/TecladoNumerico';
import { TiraCorte, type AccionRevision } from './TiraCorte';
import type { DetalleCorte } from './tipos';

/**
 * En la caja (sesión de la cajera) el supervisor teclea SU PIN para ver la tira Z del turno cerrado (o el corte X del abierto) y aprobar
 * o pedir corrección. El PIN vive solo mientras la ventana está abierta; la cajera no ve diferencias sin él.
 */
export function SupervisorEnCaja({ turnoId, folio, onClose }: { turnoId: string; folio?: string | null; onClose: () => void }) {
  const [pin, setPin] = useState('');
  const [detalle, setDetalle] = useState<DetalleCorte | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const pinUsado = useRef('');

  async function ver() {
    if (!pin) { setError('Teclea tu PIN de supervisor.'); return; }
    setEnviando(true);
    setError('');
    try {
      const r = await api.post(`/pos/cortes/${turnoId}/supervisor`, { supervisorPin: pin });
      pinUsado.current = pin;
      setDetalle(r.data);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'No se pudo abrir el corte. Revisa tu conexión.');
    } finally {
      setPin('');
      setEnviando(false);
    }
  }

  async function revisar(accion: AccionRevision, motivo: string) {
    const r = await api.post(`/pos/cortes/${turnoId}/supervisor`, { supervisorPin: pinUsado.current, accion, motivo });
    setDetalle(r.data);
  }

  return (
    <ModalPOS
      size={detalle ? 'lg' : 'sm'}
      title={detalle ? `Revisión de caja · ${detalle.supervisor ?? 'Supervisor'}` : `Corte del turno ${folio ?? ''}`}
      subtitle={detalle ? undefined : 'Solo para un supervisor: gerente o administrador'}
      onClose={onClose}
      etiquetaEnter={detalle ? undefined : 'Ver corte'}
      footer={
        <ModalFooter
          secundario={<Boton variante="secundario" onClick={onClose}>Cerrar</Boton>}
          principal={detalle ? undefined : <Boton cargando={enviando} onClick={() => void ver()}>Ver corte</Boton>}
        />
      }
    >
      {error ? <AlertaModal className="mb-3">{error}</AlertaModal> : null}
      {detalle ? (
        <TiraCorte d={detalle} onRevisar={revisar} chatSoloLectura />
      ) : (
        <div className="mx-auto max-w-[260px]">
          <label htmlFor="pin-corte" className="mb-1 block text-sm !text-content-3">PIN del supervisor</label>
          <input id="pin-corte" type="password" inputMode="numeric" autoComplete="off" data-autofocus value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
            className="mb-2 w-full rounded border !border-line !bg-nav px-3 py-2 text-center text-xl tracking-widest !text-content-1" />
          <TecladoNumerico tamano="normal" onTecla={(t) => setPin((v) => (t === 'borrar' ? v.slice(0, -1) : /^\d$/.test(t) && v.length < 12 ? v + t : v))} />
        </div>
      )}
    </ModalPOS>
  );
}
