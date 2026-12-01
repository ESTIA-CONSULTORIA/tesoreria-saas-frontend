import { useState } from 'react';
import { Boton } from '../../core/components/Boton';
import { Impresion } from '../../core/components/Impresion';
import { formatoFechaHora } from '../../core/utils/tiempo';
import { money } from './cortes/tipos';

export interface Comprobante { folio: string; tipo: 'RETIRO' | 'DEPOSITO' | 'DEVOLUCION'; monto: number; motivo: string; turno: string | null; cajera: string | null; autorizo: string | null; momento: string }

/** Aviso tras un retiro o depósito, con su comprobante imprimible (ticket de 80 mm). No bloquea la caja. */
export function ComprobanteCaja({ c, cajera, onClose }: { c: Comprobante; cajera: string; onClose: () => void }) {
  const [imprimir, setImprimir] = useState(false);
  const nombre = c.tipo === 'RETIRO' ? 'Retiro' : c.tipo === 'DEPOSITO' ? 'Depósito' : 'Devolución';
  return (
    <div role="status" data-testid="comprobante-caja" className="fixed bottom-4 right-4 z-[70] w-72 rounded-xl border !border-line !bg-surface-1 p-3 text-sm shadow-2xl">
      <p className="font-semibold !text-content-1">{nombre} {c.folio} {c.tipo === 'DEVOLUCION' ? 'registrada' : 'registrado'}</p>
      <p className="!text-content-3 text-xs">{money(c.monto)} · {c.motivo}</p>
      <p className="!text-content-3 text-xs">{c.autorizo ? `Autorizó ${c.autorizo}` : 'Sin PIN (bajo el umbral)'}</p>
      <div className="mt-2 flex gap-2">
        <Boton tamano="sm" confirma={false} onClick={() => setImprimir(true)}>Imprimir comprobante</Boton>
        <Boton variante="secundario" tamano="sm" onClick={onClose}>Cerrar aviso</Boton>
      </div>
      {imprimir ? (
        <Impresion formato="80" onFin={() => setImprimir(false)}>
          <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" className="imp-logo" />
          <div className="imp-centro imp-negrita imp-titulo">COMPROBANTE DE {nombre.toUpperCase()}</div>
          <div className="imp-fila"><span>Folio</span><span>{c.folio}</span></div>
          <div className="imp-fila"><span>Turno</span><span>{c.turno ?? '—'}</span></div>
          <div className="imp-fila"><span>Fecha</span><span>{formatoFechaHora(c.momento)}</span></div>
          <div className="imp-fila imp-negrita"><span>Monto</span><span>{money(c.monto)}</span></div>
          <div>Motivo: {c.motivo}</div>
          <div>Cajera: {cajera}</div>
          <div>Autorizó: {c.autorizo ?? 'sin PIN (bajo el umbral)'}</div>
          <div className="imp-firmas"><span>Firma cajera</span><span>Firma supervisor</span></div>
          <div className="imp-centro imp-pie">Documento interno sin validez fiscal</div>
        </Impresion>
      ) : null}
    </div>
  );
}
