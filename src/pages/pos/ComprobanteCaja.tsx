import { LogoImpreso } from '../../core/branding/LogoImpreso';
import { useState } from 'react';
import { Boton } from '../../core/components/Boton';
import { Impresion } from '../../core/components/Impresion';
import { formatoFechaHora } from '../../core/utils/tiempo';
import { money } from './cortes/tipos';

export interface DetalleDevolucion {
  folioOriginal: string; parcial: boolean;
  lineas: { nombre: string; cantidad: number; precioUnitario: number; subtotal: number }[];
  subtotal: number; descuento: number; impuestos: number; total: number;
  pagos: { forma: string; monto: number }[]; efectivoEntregado: number;
  inventario: { regresan: number; merma: number };
}
export interface Comprobante extends Partial<DetalleDevolucion> { folio: string; tipo: 'RETIRO' | 'DEPOSITO' | 'DEVOLUCION'; monto: number; motivo: string; turno: string | null; cajera: string | null; autorizo: string | null; momento: string }

const FORMA: Record<string, string> = { EFECTIVO: 'Efectivo', DEBITO: 'Tarjeta débito', CREDITO: 'Tarjeta crédito', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', CORTESIA: 'Cortesía', DOLARES: 'Dólares' };

/** Aviso tras un retiro o depósito, con su comprobante imprimible (ticket de 80 mm). No bloquea la caja. */
export function ComprobanteCaja({ c, cajera, onClose, negocio, sucursal }: { c: Comprobante; cajera: string; onClose: () => void; negocio?: string | null; sucursal?: string | null }) {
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
          <LogoImpreso />
          {negocio ? <div className="imp-centro imp-negrita">{negocio}</div> : null}
          {sucursal ? <div className="imp-centro">Sucursal {sucursal}</div> : null}
          <div className="imp-centro imp-negrita imp-titulo">COMPROBANTE DE {nombre.toUpperCase()}</div>
          <div className="imp-fila"><span>Folio</span><span>{c.folio}</span></div>
          <div className="imp-fila"><span>Turno</span><span>{c.turno ?? '—'}</span></div>
          <div className="imp-fila"><span>Fecha</span><span>{formatoFechaHora(c.momento)}</span></div>
          {c.folioOriginal ? <div className="imp-fila"><span>Venta original</span><span>{c.folioOriginal}</span></div> : null}
          {c.lineas && c.lineas.length > 0 ? (
            <>
              <div className="imp-seccion">Devuelto ({c.parcial ? 'parcial' : 'total'})</div>
              {c.lineas.map((l, i) => (
                <div key={i} className="imp-bloque">
                  <div>{l.nombre}</div>
                  <div className="imp-fila"><span>{l.cantidad} x {money(l.precioUnitario)}</span><span>{money(l.subtotal)}</span></div>
                </div>
              ))}
              <div className="imp-fila"><span>Subtotal</span><span>{money(c.subtotal ?? 0)}</span></div>
              {(c.descuento ?? 0) > 0 ? <div className="imp-fila"><span>Descuento</span><span>-{money(c.descuento ?? 0)}</span></div> : null}
              <div className="imp-fila"><span>IVA</span><span>{money(c.impuestos ?? 0)}</span></div>
            </>
          ) : null}
          <div className="imp-fila imp-negrita"><span>{c.lineas ? 'Total devuelto' : 'Monto'}</span><span>{money(c.monto)}</span></div>
          {c.pagos && c.pagos.length > 0 ? (
            <>
              <div className="imp-seccion">Cómo se devolvió el dinero</div>
              {c.pagos.map((p, i) => <div key={i} className="imp-fila"><span>{FORMA[p.forma] ?? p.forma}</span><span>{money(p.monto)}</span></div>)}
              <div className="imp-fila"><span>Efectivo entregado</span><span>{money(c.efectivoEntregado ?? 0)}</span></div>
            </>
          ) : null}
          {c.inventario ? <div>Inventario: {c.inventario.regresan > 0 ? `${c.inventario.regresan} producto(s) regresan al inventario` : 'ningún producto regresa al inventario'}{c.inventario.merma > 0 ? `; ${c.inventario.merma} ya salieron a cocina y van a merma` : ''}</div> : null}
          <div>Motivo / observaciones: {c.motivo}</div>
          <div>Cajera: {cajera}</div>
          <div>Autorizó: {c.autorizo ?? 'sin PIN (bajo el umbral)'}</div>
          <div className="imp-firmas"><span>Firma cajera</span><span>Firma supervisor</span></div>
          <div className="imp-centro imp-pie">Documento interno sin validez fiscal</div>
          <div className="imp-centro imp-pie">ESTIA Systems</div>
        </Impresion>
      ) : null}
    </div>
  );
}
