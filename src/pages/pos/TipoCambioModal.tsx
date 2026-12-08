import { useState } from 'react';
import { api } from '../../core/api/api';
import { AlertaModal } from '../../core/components/AlertaModal';
import { Boton } from '../../core/components/Boton';
import { Modal } from '../../core/components/Modal';
import { ModalFooter } from '../../core/components/ModalFooter';
import type { TipoCambioInfo } from './dolaresLogic';

export default function TipoCambioModal(p: { info: TipoCambioInfo; onCambio: () => Promise<void> | void; onClose: () => void; pidePin?: boolean }) {
  const [valor, setValor] = useState(String(p.info.vigente ?? p.info.ultimo ?? ''));
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const guardar = async (v: number) => {
    setGuardando(true);
    setError('');
    try {
      await api.put('/pos/tipo-cambio', { valor: v, ...(p.pidePin ? { supervisorPin: pin } : {}) });
      await p.onCambio();
      p.onClose();
    } catch (e) {
      const m = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(m || 'No se pudo guardar el tipo de cambio.');
    } finally {
      setGuardando(false);
    }
  };
  return (
    <Modal
      size="sm"
      title="Tipo de cambio del dólar"
      subtitle="Vale solo por hoy."
      onClose={p.onClose}
      footer={
        <ModalFooter
          secundario={<Boton variante="secundario" onClick={p.onClose}>Cancelar</Boton>}
          principal={<Boton disabled={guardando || !(Number(valor) >= 1) || (p.pidePin && !pin)} onClick={() => void guardar(Number(valor))}>Guardar</Boton>}
        />
      }
    >
      {error ? <AlertaModal className="mb-3">{error}</AlertaModal> : null}
      <label htmlFor="tipo-cambio" className="mb-1 block text-sm !text-content-3">Pesos por 1 dólar</label>
      <input id="tipo-cambio" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="18.50"
        className="w-full rounded border !border-line !bg-nav px-3 py-2 text-lg !text-content-1" />
      <p className="mt-2 text-xs !text-content-3">{p.info.vigente ? `Hoy: $${p.info.vigente}.` : 'Hoy todavía no se ha capturado: no se aceptan dólares.'}</p>
      {p.pidePin ? (
        <>
          <label htmlFor="tipo-cambio-pin" className="mb-1 mt-3 block text-sm !text-content-3">PIN del administrador</label>
          <input id="tipo-cambio-pin" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            className="w-full rounded border !border-line !bg-nav px-3 py-2 text-lg !text-content-1" />
          <p className="mt-1 text-xs !text-content-3">Solo el administrador puede cambiar el tipo de cambio: confirma con su PIN.</p>
        </>
      ) : null}
      {p.info.activo ? <Boton variante="secundario" tamano="sm" confirma={false} className="mt-3" disabled={guardando} onClick={() => void guardar(0)}>Dejar de aceptar dólares</Boton> : null}
    </Modal>
  );
}
