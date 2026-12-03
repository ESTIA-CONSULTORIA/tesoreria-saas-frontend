import { useEffect, useState } from 'react';
import { Modal } from '../../core/components/Modal';
import { ModalFooter } from '../../core/components/ModalFooter';
import { Boton } from '../../core/components/Boton';
import { AlertaModal } from '../../core/components/AlertaModal';
import type { MesasApi, Mesero } from './mesasApi';
import { dinero, mensajeError, type Area, type Cuenta, type Mesa } from './mesasLogic';
import { cuentasParaUnir, mesasDe, mesasLibres, puedeSeparar, renglonesSeparables } from './moverLogic';

type Que = 'mesa' | 'unir' | 'separar' | 'mesero';
const TITULOS: Record<Que, string> = { mesa: 'Cambiar de mesa', unir: 'Unir cuentas', separar: 'Separar cuenta', mesero: 'Traspasar de mesero' };
const campo = 'w-full rounded-lg border !border-line !bg-bg px-3 py-3 text-base';

interface Props {
  mesa: Mesa; cuenta: Cuenta; areas: Area[]; cuentas: Cuenta[]; api: MesasApi; sucursalId: string | null;
  onCambio: () => Promise<void>; onCerrar: () => void; onHecho: () => void;
}

export default function MoverCuenta({ mesa, cuenta, areas, cuentas, api, sucursalId, onCambio, onCerrar, onHecho }: Props) {
  const [que, setQue] = useState<Que>('mesa');
  const [destino, setDestino] = useState('');
  const [origen, setOrigen] = useState('');
  const [persona, setPersona] = useState('');
  const [meseros, setMeseros] = useState<Mesero[]>([]);
  const [sel, setSel] = useState<number[]>([]);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (que !== 'mesero' || meseros.length) return;
    api.meseros(sucursalId ?? undefined).then(setMeseros).catch((e) => setError(mensajeError(e)));
  }, [que, meseros.length, api, sucursalId]);

  const libres = mesasLibres(areas, cuentas);
  const unibles = cuentasParaUnir(cuentas, cuenta);
  const numero = (tableId: string) => mesasDe(areas).find((m) => m.id === tableId)?.number ?? '?';
  const listo = que === 'mesa' ? !!destino : que === 'unir' ? !!origen : que === 'mesero' ? !!persona : !!destino && sel.length > 0;

  async function hacer() {
    setOcupado(true);
    setError('');
    const conPin = pin ? { supervisorPin: pin } : {};
    try {
      if (que === 'mesa') await api.cambiarMesa(cuenta.id, { tableId: destino, ...conPin });
      else if (que === 'unir') await api.unir(cuenta.id, { origenId: origen, ...conPin });
      else if (que === 'mesero') await api.traspasar(cuenta.id, { userId: persona, ...conPin });
      else await api.separar(cuenta.id, { itemIndexes: sel, tableId: destino, ...conPin });
      await onCambio();
      onHecho();
    } catch (e) {
      setError(mensajeError(e));
    } finally { setOcupado(false); }
  }

  const elegir = (q: Que) => { setQue(q); setDestino(''); setError(''); };
  const selectorMesa = (
    <label className="block text-sm !text-content-3">Mesa libre
      <select className={campo} value={destino} onChange={(e) => setDestino(e.target.value)}>
        <option value="">{libres.length ? 'Elige la mesa…' : 'No hay mesas libres'}</option>
        {libres.map((m) => <option key={m.id} value={m.id}>Mesa {m.number}</option>)}
      </select>
    </label>
  );

  return (
    <Modal size="md" title={`Mover la cuenta de la mesa ${mesa.number}`} onClose={onCerrar}
      footer={<ModalFooter secundario={<Boton variante="secundario" onClick={onCerrar}>Volver</Boton>} principal={<Boton confirma={false} disabled={!listo || ocupado} onClick={() => void hacer()}>{TITULOS[que]}</Boton>} />}>
      {error ? <AlertaModal className="mb-3">{error}</AlertaModal> : null}
      <div className="mb-3 grid grid-cols-2 gap-2" role="group" aria-label="Qué quieres hacer">
        {(Object.keys(TITULOS) as Que[]).map((q) => (
          <Boton key={q} variante={que === q ? 'principal' : 'secundario'} confirma={false} tamano="sm" aria-pressed={que === q} disabled={q === 'separar' && !puedeSeparar(cuenta)} onClick={() => elegir(q)}>
            {q === 'mesa' ? 'Mesa' : q === 'unir' ? 'Unir' : q === 'separar' ? 'Separar' : 'Mesero'}
          </Boton>
        ))}
      </div>

      {que === 'mesa' ? selectorMesa : null}
      {que === 'unir' ? (
        <label className="block text-sm !text-content-3">Cuenta que se suma a esta
          <select className={campo} value={origen} onChange={(e) => setOrigen(e.target.value)}>
            <option value="">{unibles.length ? 'Elige la cuenta…' : 'No hay otra cuenta sin cobros'}</option>
            {unibles.map((c) => <option key={c.id} value={c.id}>Mesa {numero(c.tableId)} · {dinero(c.total)}</option>)}
          </select>
        </label>
      ) : null}
      {que === 'mesero' ? (
        <label className="block text-sm !text-content-3">Quién la atiende ahora
          <select className={campo} value={persona} onChange={(e) => setPersona(e.target.value)}>
            <option value="">{meseros.length ? 'Elige a la persona…' : 'Cargando…'}</option>
            {meseros.filter((u) => u.email !== cuenta.cajero).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </label>
      ) : null}
      {que === 'separar' ? (
        <div className="space-y-2">
          <p className="text-sm !text-content-3">Renglones que pasan a una cuenta nueva (para cobrar por renglón sin separar, usa «Dividir»).</p>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {renglonesSeparables(cuenta).map((i) => (
              <label key={i} className="flex items-center gap-3 rounded-lg !bg-nav p-3 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={sel.includes(i)} onChange={(e) => setSel(e.target.checked ? [...sel, i] : sel.filter((x) => x !== i))} />
                {cuenta.items[i].cantidad} × {cuenta.items[i].nombre} · {dinero(cuenta.items[i].subtotal)}
              </label>
            ))}
          </div>
          {selectorMesa}
        </div>
      ) : null}

      <label className="mt-3 block text-sm !text-content-3">PIN del supervisor (se pide cuando la venta cambia de dueño)
        <input type="password" inputMode="numeric" autoComplete="off" className={campo} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))} />
      </label>
    </Modal>
  );
}
