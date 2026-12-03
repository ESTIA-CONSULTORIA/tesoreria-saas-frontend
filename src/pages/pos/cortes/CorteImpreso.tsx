import { formatoFechaHora } from '../../../core/utils/tiempo';
import { conSigno, etiquetaDiferencia, ESTADOS_CORTE, money, NOMBRE_FORMA, nombreDenominacion, ordenDenominaciones, valorDenominacion, type DetalleCorte } from './tipos';

// La tira para papel: negro sobre blanco, sirve para ticket angosto (58/80 mm) y para hoja carta.
const Fila = ({ a, b }: { a: string; b: string }) => (<div className="imp-fila"><span>{a}</span><span>{b}</span></div>);
const Seccion = ({ titulo }: { titulo: string }) => <div className="imp-seccion">{titulo}</div>;

export function CorteImpreso({ d }: { d: DetalleCorte }) {
  const filasDif = [['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['transferencia', 'Transferencia']] as const;
  return (
    <div>
      <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" className="imp-logo" />
      <div className="imp-centro imp-negrita">{d.encabezado.nombreComercial ?? d.encabezado.sucursal ?? 'Negocio'}</div>
      {d.encabezado.sucursal ? <div className="imp-centro">{d.encabezado.sucursal}</div> : null}
      {d.encabezado.direccion ? <div className="imp-centro">{d.encabezado.direccion}</div> : null}
      {d.encabezado.rfc ? <div className="imp-centro">RFC {d.encabezado.rfc}</div> : null}
      <div className="imp-centro imp-negrita imp-titulo">{d.tipo === 'Z' ? `CORTE Z · ${d.folioCorte ?? ''}` : 'CORTE X (parcial, turno abierto)'}</div>
      <Fila a="Turno" b={d.folioTurno ?? '—'} />
      <Fila a="Cajera" b={d.cajero} />
      <Fila a="Apertura" b={d.abiertoEn ? formatoFechaHora(d.abiertoEn) : '—'} />
      <Fila a="Cierre" b={d.cerradoEn ? formatoFechaHora(d.cerradoEn) : 'Abierto'} />
      <Fila a="Fondo inicial" b={money(d.fondoInicial)} />

      <Seccion titulo={`Ventas (${d.ventas.tickets} tickets)`} />
      {d.ventas.porForma.map((f) => <Fila key={f.clave} a={`${NOMBRE_FORMA[f.clave]} (${f.tickets})`} b={money(f.monto)} />)}
      <Fila a="Total vendido" b={money(d.ventas.total)} />

      {d.propinas && d.propinas.total > 0 ? <Fila a="Propinas (incluidas arriba)" b={money(d.propinas.total)} /> : null}
      {d.movimientos.length > 0 && <Seccion titulo="Retiros y depósitos" />}
      {d.movimientos.map((m, i) => (
        <div key={i} className="imp-bloque">
          <Fila a={m.tipo === 'RETIRO' ? 'Retiro' : 'Depósito'} b={money(m.monto)} />
          <div>{m.motivo || 'sin motivo'} · autorizó {m.autorizadoPor ?? 'sin PIN'}</div>
        </div>
      ))}
      {d.canceladas.length > 0 && <Seccion titulo="Canceladas" />}
      {d.canceladas.map((c) => <div key={c.folio} className="imp-bloque"><Fila a={c.folio} b={money(c.monto)} /><div>{c.motivo ?? 'sin motivo'}{c.autorizadoPor ? ` · autorizó ${c.autorizadoPor}` : ''}</div></div>)}
      {d.devoluciones.length > 0 && <Seccion titulo="Devoluciones" />}
      {d.devoluciones.map((c) => <div key={c.folio} className="imp-bloque"><Fila a={c.folio} b={money(c.monto)} /><div>{c.motivo ?? 'sin motivo registrado'}{c.autorizadoPor ? ` · autorizó ${c.autorizadoPor}` : ''}</div></div>)}
      {(d.descuentos.length > 0 || d.cortesias.length > 0) && <Seccion titulo="Descuentos y cortesías" />}
      {d.descuentos.map((c) => <div key={`d${c.folio}`} className="imp-bloque"><Fila a={`Descuento ${c.folio}`} b={money(c.monto)} />{c.autorizadoPor ? <div>autorizó {c.autorizadoPor}</div> : null}</div>)}
      {d.cortesias.map((c, i) => <div key={`c${c.folio}${i}`} className="imp-bloque"><Fila a={`Cortesía ${c.folio}`} b={money(c.monto)} /><div>{c.motivo ?? ''}{c.autorizadoPor ? ` · autorizó ${c.autorizadoPor}` : ''}</div></div>)}

      <Seccion titulo="Esperado / Declarado / Diferencia" />
      {filasDif.map(([k, n]) => (
        <div key={k} className="imp-bloque">
          <div className="imp-negrita">{n}</div>
          <Fila a="Esperado" b={money(d.esperado[k])} />
          {d.declarado && d.diferencias ? <><Fila a="Declarado" b={money(d.declarado[k])} /><Fila a="Diferencia" b={`${conSigno(d.diferencias[k])} ${etiquetaDiferencia(d.diferencias[k])}`} /></> : null}
        </div>
      ))}
      {d.dolares ? (
        <div className="imp-bloque">
          <div className="imp-negrita">Dólares</div>
          <Fila a="Esperado" b={`US$${d.dolares.esperadoUsd.toFixed(2)} = ${money(d.dolares.esperadoPesos)}`} />
          {d.dolares.declaradoUsd !== null ? <><Fila a="Declarado" b={`US$${d.dolares.declaradoUsd.toFixed(2)}`} /><Fila a="Diferencia" b={`${conSigno(d.dolares.diferenciaPesos!)} ${etiquetaDiferencia(d.dolares.diferenciaPesos!)}`} /></> : null}
          <div>{`$${d.dolares.tipoCambio} por dólar · cambio en pesos ${money(d.dolares.cambioEntregado)}`}</div>
        </div>
      ) : null}
      <Fila a="Total esperado" b={money(d.esperado.total + (d.dolares?.esperadoPesos ?? 0))} />
      {d.declarado && d.diferencias ? <><Fila a="Total declarado" b={money(d.declarado.total + (d.dolares ? d.dolares.esperadoPesos + (d.dolares.diferenciaPesos ?? 0) : 0))} /><div className="imp-negrita"><Fila a="DIFERENCIA TOTAL" b={`${conSigno(d.diferencias.total)} ${etiquetaDiferencia(d.diferencias.total)}`} /></div></> : <div>Sin precorte declarado.</div>}
      <Fila a="Efectivo que debe haber en caja" b={money(d.esperado.efectivoEnCaja)} />

      {d.declarado && Object.keys(d.declarado.denominaciones).length > 0 && (
        <>
          <Seccion titulo="Conteo declarado" />
          {ordenDenominaciones(d.declarado.denominaciones).map(([k, c]) => <Fila key={k} a={`${nombreDenominacion(k)} × ${c}`} b={money(valorDenominacion(k) * c)} />)}
        </>
      )}

      <Seccion titulo="Revisión" />
      <Fila a="Estado" b={ESTADOS_CORTE[d.revision.estado]} />
      {d.revision.revisadoPor ? <Fila a="Revisó" b={`${d.revision.revisadoPor}${d.revision.revisadoEn ? ` · ${formatoFechaHora(d.revision.revisadoEn)}` : ''}`} /> : null}
      {d.revision.motivo ? <div>{d.revision.motivo}</div> : null}
      {d.reaperturas.map((r, i) => <div key={i} className="imp-negrita">TURNO REABIERTO por {r.por} el {formatoFechaHora(r.en)}: {r.motivo}</div>)}
      {d.chat.length > 0 && <Seccion titulo="Chat del turno" />}
      {d.chat.map((m) => <div key={m.id} className="imp-bloque">{formatoFechaHora(m.createdAt)} · {m.userName} ({m.role}): {m.message}{m.adjuntoNombre ? ` [${m.adjuntoNombre}]` : ''}</div>)}

      <div className="imp-centro imp-pie">Generado {formatoFechaHora(d.generadoEn)} · Documento interno sin validez fiscal</div>
      <div className="imp-firmas"><span>Firma cajera</span><span>Firma supervisor</span></div>
    </div>
  );
}
