import { aplicarFuente, FUENTES, FUENTES_SUGERIDAS, fuenteDe, type Fuente } from '../../core/theme/fuentes';
import { normalizarSkin } from '../../core/theme/skins';

// Selector de tipografía de Apariencia (COLA-19): un par (títulos + cuerpo + cifras) por tarjeta, 3 sugeridas para el tema elegido y una vista previa
// EN VIVO (tabla con cifras, título, párrafo y botón) con la familia que se está mirando. Elegir una la aplica al instante; se guarda con el único «Guardar».

/** Muestra: lo que se vería en una pantalla real (título, párrafo, botón y columna de montos). Compacta: cabe en la columna de Apariencia sin scroll nuevo. */
export function VistaPreviaFuente({ fuente }: { fuente: Fuente }) {
  const cifra = { fontFamily: fuente.cifras ?? fuente.pila, fontVariantNumeric: 'tabular-nums', textAlign: 'right' } as const;
  return (
    <div data-testid="vista-previa-fuente" role="group" aria-label={`Vista previa de la tipografía ${fuente.nombre}`}
      style={{ padding: 8, borderRadius: 8, background: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', color: 'rgb(var(--text-1))', fontFamily: fuente.pila }}>
      <p style={{ fontFamily: fuente.titulos ?? fuente.pila, fontSize: 15, fontWeight: 600, margin: 0 }}>Ventas del día</p>
      <p style={{ fontSize: 12, margin: '2px 0 4px', color: 'rgb(var(--text-2))' }}>Cuenta de Ñandú y Pérez: tacos y café.</p>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <tbody>
          {[['Mesa 4', '1,284.50'], ['Para llevar', '12,430.75']].map(([n, v]) => (
            <tr key={n}><td style={{ padding: '1px 0', color: 'rgb(var(--text-2))', borderBottom: '1px solid rgb(var(--border))' }}>{n}</td><td style={{ ...cifra, padding: '1px 0', borderBottom: '1px solid rgb(var(--border))' }}>${v}</td></tr>
          ))}
        </tbody>
      </table>
      <span style={{ display: 'inline-block', marginTop: 6, background: 'rgb(var(--btn))', color: 'rgb(var(--on-solid))', borderRadius: 6, padding: '2px 10px', fontSize: 12 }}>Guardar cambios</span>
    </div>
  );
}

export function SelectorFuentes({ valor, skin, onCambio }: { valor: string; skin: string; onCambio: (nombre: string) => void }) {
  const actual = fuenteDe(valor);
  const sugeridas = FUENTES_SUGERIDAS[normalizarSkin(skin) as string] ?? FUENTES_SUGERIDAS.estia;
  return (
    <div>
      <div role="radiogroup" aria-label="Tipografía" style={{ display: 'grid', gap: 4, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {FUENTES.map((f) => {
          const activa = f.nombre === actual.nombre;
          const sugerida = sugeridas.includes(f.nombre);
          return (
            <button key={f.nombre} type="button" role="radio" aria-checked={activa} title={`${f.estilo}: ${f.descripcion}${sugerida ? ' (sugerida para este tema)' : ''}`}
              onClick={() => { onCambio(f.nombre); aplicarFuente(f); }}
              style={{ textAlign: 'left', padding: '3px 6px', borderRadius: 6, cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', background: 'rgb(var(--surface-2))', color: 'rgb(var(--text-1))', border: activa ? '2px solid rgb(var(--focus))' : '1px solid rgb(var(--border-field))', fontFamily: f.titulos ?? f.pila }}>
              {sugerida ? '★ ' : ''}{f.nombre}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: 11, margin: '4px 0', color: 'rgb(var(--text-3))' }}>★ sugeridas para este tema · {actual.estilo}</div>
      <VistaPreviaFuente fuente={actual} />
    </div>
  );
}
