import { useEffect, useState, type ReactNode } from 'react';
import { Boton } from '../../../core/components/Boton';
import { Impresion, type FormatoImpresion } from '../../../core/components/Impresion';
import { formatoFechaHora } from '../../../core/utils/tiempo';
import { ChatCorte } from './ChatCorte';
import { CorteImpreso } from './CorteImpreso';
import { colorDiferencia, conSigno, etiquetaDiferencia, ESTADOS_CORTE, money, NOMBRE_FORMA, nombreDenominacion, ordenDenominaciones, valorDenominacion, type DetalleCorte, textoDolares } from './tipos';

export type AccionRevision = 'APROBAR' | 'CORRECCION' | 'REABRIR_REVISION';
const ACCION: Record<string, string> = { APROBAR: 'Aprobó', CORRECCION: 'Pidió corrección', REABRIR_REVISION: 'Reabrió la revisión', REAPERTURA_TURNO: 'Reabrió el turno' };

const Bloque = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="mt-3">
    <h5 className="mb-1 text-xs font-semibold uppercase text-content-3">{titulo}</h5>
    {children}
  </section>
);
const Linea = ({ izquierda, derecha, nota }: { izquierda: ReactNode; derecha: ReactNode; nota?: ReactNode }) => (
  <li className="border-b border-line py-1">
    <div className="flex justify-between gap-2"><span className="min-w-0">{izquierda}</span><span className="shrink-0 font-semibold">{derecha}</span></div>
    {nota ? <div className="text-content-3">{nota}</div> : null}
  </li>
);

interface Props {
  d: DetalleCorte;
  /** Rol de quien revisa: decide si puede reabrir un corte aprobado. Sin rol no se muestran acciones. */
  rol?: string;
  onRevisar?: (accion: AccionRevision, motivo: string) => Promise<void>;
  chatSoloLectura?: boolean;
  /** Reabrir el turno cerrado (solo ADMIN o SOPORTE), con motivo. */
  onReabrir?: (motivo: string) => Promise<void>;
}

export function TiraCorte({ d, rol, onRevisar, chatSoloLectura = false, onReabrir }: Props) {
  const [motivoReabrir, setMotivoReabrir] = useState('');
  const [imprimir, setImprimir] = useState<FormatoImpresion | null>(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { setMotivo(''); setError(''); }, [d.turnoId]);

  const aprobado = d.revision.estado === 'APROBADO';
  const esAdmin = rol === 'ADMIN' || rol === 'SOPORTE';

  async function revisar(accion: AccionRevision) {
    if (!onRevisar) return;
    if (accion !== 'APROBAR' && motivo.trim().length < 3) { setError('Escribe el motivo (al menos 3 letras).'); return; }
    setEnviando(true);
    setError('');
    try {
      await onRevisar(accion, motivo.trim());
      setMotivo('');
    } catch (e: any) {
      const m = e?.response?.data?.message;
      setError((Array.isArray(m) ? m.join('. ') : m) || 'No se pudo guardar la revisión. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  const filas = (['efectivo', 'tarjeta', 'transferencia'] as const).map((k) => ({ k, esperado: d.esperado[k], declarado: d.declarado?.[k] ?? null, diferencia: d.diferencias?.[k] ?? null }));

  return (
    <div data-testid="tira-corte" className="text-sm text-content-1">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-base font-semibold">{d.tipo === 'Z' ? `Corte Z · ${d.folioCorte}` : 'Corte X (parcial)'} · Turno {d.folioTurno ?? '—'}</div>
          <div className="text-xs text-content-3">{d.encabezado.nombreComercial ?? ''} {d.encabezado.sucursal ? `· ${d.encabezado.sucursal}` : ''}</div>
          <div className="text-xs text-content-3">{d.cajero} · abrió {d.abiertoEn ? formatoFechaHora(d.abiertoEn) : '—'}{d.cerradoEn ? ` · cerró ${formatoFechaHora(d.cerradoEn)}` : ' · sigue abierto'}</div>
        </div>
        <span className={`rounded-full border border-line px-2 py-0.5 text-xs font-semibold ${aprobado ? 'text-ok' : d.revision.estado === 'CORRECCION' ? 'text-danger' : 'text-content-2'}`}>{ESTADOS_CORTE[d.revision.estado]}</span>
      </div>
      {d.reaperturas.map((r, i) => <div key={i} role="note" className="mb-2 rounded border border-danger px-2 py-1 text-xs font-semibold text-danger">Turno reabierto por {r.por} el {formatoFechaHora(r.en)}: {r.motivo}</div>)}
      <div className="flex flex-wrap gap-2">
        {(['80', '58', 'carta'] as const).map((f) => <Boton key={f} variante="secundario" tamano="sm" confirma={false} onClick={() => setImprimir(f)}>{f === 'carta' ? 'Imprimir carta / PDF' : `Imprimir ticket ${f} mm`}</Boton>)}
      </div>

      <h4 className="mb-1 mt-3 font-semibold">Corte Z — Sistema vs Declarado</h4>
      {!d.declarado ? <p className="mb-1 text-xs text-content-3">Este turno todavía no tiene precorte: no hay declaración que comparar.</p> : null}
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-line text-content-3">
            <th scope="col" className="py-1 text-left">Forma de pago</th><th scope="col" className="text-right">Esperado</th><th scope="col" className="text-right">Declarado</th><th scope="col" className="text-right">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.k} className="border-b border-line">
              <td className="py-1">{NOMBRE_FORMA[f.k]}</td>
              <td className="text-right">{money(f.esperado)}</td>
              <td className="text-right">{f.declarado === null ? '—' : money(f.declarado)}</td>
              <td className={`text-right font-semibold ${f.diferencia === null ? '' : colorDiferencia(f.diferencia)}`}>{f.diferencia === null ? '—' : `${conSigno(f.diferencia)} ${etiquetaDiferencia(f.diferencia)}`}</td>
            </tr>
          ))}
          {d.dolares ? (
            <tr className="border-b border-line">
              <td className="py-1">{NOMBRE_FORMA.dolares}</td>
              <td className="text-right">{money(d.dolares.esperadoPesos)}</td>
              <td className="text-right">{d.dolares.diferenciaPesos === null ? '—' : money(d.dolares.esperadoPesos + d.dolares.diferenciaPesos)}</td>
              <td className={`text-right font-semibold ${d.dolares.diferenciaPesos === null ? '' : colorDiferencia(d.dolares.diferenciaPesos)}`}>{d.dolares.diferenciaPesos === null ? '—' : `${conSigno(d.dolares.diferenciaPesos)} ${etiquetaDiferencia(d.dolares.diferenciaPesos)}`}</td>
            </tr>
          ) : null}
          <tr className="font-semibold">
            <td className="py-1">Total</td>
            <td className="text-right">{money(d.esperado.total + (d.dolares?.esperadoPesos ?? 0))}</td>
            <td className="text-right">{d.declarado ? money(d.declarado.total + (d.dolares ? d.dolares.esperadoPesos + (d.dolares.diferenciaPesos ?? 0) : 0)) : '—'}</td>
            <td className={`text-right ${d.diferencias ? colorDiferencia(d.diferencias.total) : ''}`}>{d.diferencias ? `${conSigno(d.diferencias.total)} ${etiquetaDiferencia(d.diferencias.total)}` : '—'}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-1 text-xs text-content-3">Efectivo que debe haber en caja <strong className="text-content-1">{money(d.esperado.efectivoEnCaja)}</strong> = fondo {money(d.fondoInicial)} + ventas en efectivo + depósitos {money(d.totalDepositos)} − retiros {money(d.totalRetiros)}{d.dolares ? ` − cambio de dólares ${money(d.dolares.cambioEntregado)}` : ''}. La caja declara sin el fondo.</p>
      {d.dolares ? <p className="mt-1 text-xs text-content-2" data-testid="corte-dolares">Dólares: {textoDolares(d.dolares)}</p> : null}

      <Bloque titulo={`Ventas por forma de pago · ${d.ventas.tickets} tickets · ${money(d.ventas.total)}`}>
        <ul className="text-xs">{d.ventas.porForma.map((f) => <Linea key={f.clave} izquierda={`${NOMBRE_FORMA[f.clave]} (${f.tickets})`} derecha={money(f.monto)} />)}</ul>
        {d.ventas.abiertas > 0 ? <p className="text-xs text-danger">{d.ventas.abiertas} cuenta(s) abierta(s) sin cobrar.</p> : null}
      </Bloque>
      <Bloque titulo="Retiros y depósitos">
        {d.movimientos.length === 0 ? <p className="text-xs text-content-3">Sin movimientos.</p> : (
          <ul className="text-xs">{d.movimientos.map((m, i) => <Linea key={i} izquierda={`${m.tipo === 'RETIRO' ? 'Retiro' : 'Depósito'} · ${m.motivo || 'sin motivo'}`} derecha={money(m.monto)} nota={`pidió ${m.solicitadoPor ?? '—'}${m.autorizadoPor ? ` · autorizó ${m.autorizadoPor}` : ' · sin PIN (bajo el umbral)'} · ${formatoFechaHora(m.momento)}`} />)}</ul>
        )}
      </Bloque>
      <Bloque titulo="Cancelaciones, devoluciones, descuentos y cortesías">
        {d.canceladas.length + d.devoluciones.length + d.descuentos.length + d.cortesias.length === 0 ? <p className="text-xs text-content-3">Ninguna.</p> : (
          <ul className="text-xs">
            {d.canceladas.map((c) => <Linea key={`x${c.folio}`} izquierda={`Cancelada ${c.folio}`} derecha={money(c.monto)} nota={`${c.motivo ?? 'sin motivo'}${c.canceladoPor ? ` · canceló ${c.canceladoPor}` : ''}${c.autorizadoPor ? ` · autorizó ${c.autorizadoPor}` : ''}`} />)}
            {d.devoluciones.map((c) => <Linea key={`v${c.folio}`} izquierda={`Devolución ${c.folio}`} derecha={money(c.monto)} nota={`${c.motivo ?? 'sin motivo registrado'}${c.devueltoPor ? ` · devolvió ${c.devueltoPor}` : ''}${c.autorizadoPor ? ` · autorizó ${c.autorizadoPor}` : ''}`} />)}
            {d.descuentos.map((c) => <Linea key={`d${c.folio}`} izquierda={`Descuento ${c.folio}`} derecha={money(c.monto)} nota={`${c.motivo ?? ''}${c.autorizadoPor ? ` · autorizó ${c.autorizadoPor}` : ' · dentro del tope de su rol'}`} />)}
            {d.cortesias.map((c, i) => <Linea key={`c${c.folio}${i}`} izquierda={`Cortesía ${c.folio}`} derecha={money(c.monto)} nota={`${c.motivo ?? ''}${c.autorizadoPor ? ` · autorizó ${c.autorizadoPor}` : ''}`} />)}
          </ul>
        )}
        <p className="text-xs text-content-3">{d.propinas && d.propinas.total > 0 ? `Propinas cobradas: ${money(d.propinas.total)} (efectivo ${money(d.propinas.efectivo)}, tarjeta ${money(d.propinas.tarjeta)}). Ya están dentro de cada forma de pago.` : 'Propinas: ninguna en este turno.'}</p>
      </Bloque>
      {d.declarado && Object.keys(d.declarado.denominaciones).length > 0 ? (
        <Bloque titulo="Billetes y monedas declarados">
          <ul className="grid grid-cols-2 gap-x-4 text-xs">{ordenDenominaciones(d.declarado.denominaciones).map(([k, c]) => <Linea key={k} izquierda={`${nombreDenominacion(k)} × ${c}`} derecha={money(valorDenominacion(k) * c)} />)}</ul>
        </Bloque>
      ) : null}
      {d.declarado ? <p className="mt-1 text-xs text-content-3">Declaró débito {money(d.declarado.debito)}, crédito {money(d.declarado.credito)}, vales {money(d.declarado.vales)}.</p> : null}

      {d.tipo === 'Z' ? (
        <Bloque titulo="Revisión">
          {d.revision.historial.length === 0 ? <p className="text-xs text-content-3">Nadie lo ha revisado todavía.</p> : (
            <ul className="text-xs">{d.revision.historial.map((h, i) => <Linea key={i} izquierda={`${ACCION[h.accion] ?? h.accion}: ${h.por}`} derecha={formatoFechaHora(h.en)} nota={h.motivo} />)}</ul>
          )}
          {d.revisionDisponible === false ? <p role="note" className="mt-1 text-xs text-content-2">Aprobar y pedir corrección se activan al aplicar la actualización de base de datos pendiente.</p> : null}
          {onRevisar && d.revisionDisponible !== false && (!aprobado || esAdmin) ? (
            <div className="mt-2 flex flex-col gap-2">
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} aria-label="Motivo o comentario de la revisión"
                placeholder={aprobado ? 'Motivo para reabrir o cambiar el corte aprobado' : 'Motivo (obligatorio para pedir corrección)'}
                className="w-full rounded-md border border-line bg-surface-1 px-2 py-1.5 text-xs text-content-1" />
              <div className="flex flex-wrap gap-2">
                {!aprobado ? <Boton variante="exito" tamano="sm" cargando={enviando} onClick={() => void revisar('APROBAR')}>Aprobar corte</Boton> : null}
                {!aprobado ? <Boton variante="peligro" tamano="sm" confirma={false} cargando={enviando} onClick={() => void revisar('CORRECCION')}>Pedir corrección</Boton> : null}
                {aprobado ? <Boton variante="secundario" tamano="sm" confirma={false} cargando={enviando} onClick={() => void revisar('REABRIR_REVISION')}>Reabrir revisión</Boton> : null}
              </div>
            </div>
          ) : aprobado ? <p className="mt-1 text-xs text-content-3">Corte bloqueado: solo un administrador puede cambiarlo, indicando el motivo.</p> : null}
          {error ? <div role="alert" className="mt-1 text-xs font-semibold text-danger">{error}</div> : null}
        </Bloque>
      ) : null}

      {onReabrir && esAdmin && d.status === 'CERRADO' ? (
        <Bloque titulo="Reabrir turno (solo administrador)">
          <div className="flex flex-wrap gap-2">
            <input value={motivoReabrir} onChange={(e) => setMotivoReabrir(e.target.value)} maxLength={500} aria-label="Motivo para reabrir el turno" placeholder="Motivo (obligatorio): la cajera tendrá que hacer precorte otra vez"
              className="min-w-0 flex-1 rounded-md border border-line bg-surface-1 px-2 py-1.5 text-xs text-content-1" />
            <Boton variante="peligro" tamano="sm" confirma={false} cargando={enviando} onClick={async () => {
              if (motivoReabrir.trim().length < 3) { setError('Escribe el motivo (al menos 3 letras).'); return; }
              setEnviando(true); setError('');
              try { await onReabrir(motivoReabrir.trim()); setMotivoReabrir(''); }
              catch (e: any) { setError(e?.response?.data?.message || 'No se pudo reabrir el turno.'); }
              finally { setEnviando(false); }
            }}>Reabrir turno</Boton>
          </div>
          {error ? <div role="alert" className="mt-1 text-xs font-semibold text-danger">{error}</div> : null}
        </Bloque>
      ) : null}

      <Bloque titulo="Chat del turno (evidencia: no se edita ni se borra)">
        <ChatCorte turnoId={d.turnoId} mensajes={d.chat} soloLectura={chatSoloLectura} alto={220} />
      </Bloque>

      {imprimir ? <Impresion formato={imprimir} onFin={() => setImprimir(null)}><CorteImpreso d={d} /></Impresion> : null}
    </div>
  );
}
