import { normalizarSkin, SKINS, type SkinId } from '../../core/theme/skins';

// Selector de temas de color de Apariencia: una tarjeta por tema ofrecido (tras la poda de COLA-19, 6 para todos y 2 claros solo para ADMIN/SOPORTE) y una
// vista previa EN VIVO del elegido. La vista previa lleva su propio data-skin: las variables de la skin se definen por elemento, así que se ve el tema
// sin cambiar el de la pantalla hasta guardar. Solo tokens: sin colores sueltos.

/** Cuatro tarjetas de muestra con los colores del tema: tabla, gráfica, botones y aviso. */
export function VistaPreviaTema({ skin }: { skin: SkinId }) {
  const caja = { background: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: 8, padding: 8, minWidth: 0 } as const;
  const titulo = { fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'rgb(var(--text-3))', margin: '0 0 4px' } as const;
  const barras = [60, 38, 78, 50];
  return (
    <div data-skin={skin} data-testid="vista-previa-tema" aria-label={`Vista previa del tema ${SKINS[skin].nombre}`} role="group"
      style={{ background: 'rgb(var(--bg))', color: 'rgb(var(--text-1))', border: '1px solid rgb(var(--border))', borderRadius: 10, padding: 8, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, fontFamily: 'inherit' }}>
      <div style={caja}>
        <p style={titulo}>Tabla</p>
        {[['Mesa 4', '$280'], ['Mesa 7', '$145'], ['Barra', '$92']].map(([a, b]) => (
          <div key={a} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '2px 0', borderBottom: '1px solid rgb(var(--border))', color: 'rgb(var(--text-2))' }}>
            <span>{a}</span><span style={{ color: 'rgb(var(--text-1))' }}>{b}</span>
          </div>
        ))}
      </div>
      <div style={caja}>
        <p style={titulo}>Gráfica</p>
        <svg viewBox="0 0 80 40" width="100%" height="48" role="img" aria-label="Gráfica de barras de muestra">
          {barras.map((h, i) => <rect key={i} x={4 + i * 19} y={40 - h * 0.5} width="14" height={h * 0.5} rx="2" style={{ fill: `rgb(var(--viz-${i + 1}))` }} />)}
        </svg>
      </div>
      <div style={caja}>
        <p style={titulo}>Botones</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ background: 'rgb(var(--btn))', color: 'rgb(var(--on-solid))', borderRadius: 6, padding: '3px 6px', fontSize: 11, textAlign: 'center' }}>Cobrar</span>
          <span style={{ background: 'rgb(var(--surface-3))', color: 'rgb(var(--text-1))', borderRadius: 6, padding: '3px 6px', fontSize: 11, textAlign: 'center' }}>Cancelar</span>
          <span style={{ color: 'rgb(var(--link))', fontSize: 11, textAlign: 'center', textDecoration: 'underline' }}>Ver detalle</span>
        </div>
      </div>
      <div style={caja}>
        <p style={titulo}>Avisos</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ background: 'rgb(var(--ok-soft))', color: 'rgb(var(--ok))', borderRadius: 6, padding: '3px 6px', fontSize: 11 }}>✔ Venta registrada</span>
          <span style={{ background: 'rgb(var(--danger-soft))', color: 'rgb(var(--danger))', borderRadius: 6, padding: '3px 6px', fontSize: 11 }}>✖ Falta un dato</span>
          <span style={{ color: 'rgb(var(--warn))', fontSize: 11 }}>▲ Stock bajo</span>
        </div>
      </div>
    </div>
  );
}

export function SelectorTemas({ valor, onCambio, ofrecidas }: { valor: string; onCambio: (skin: SkinId) => void; ofrecidas: SkinId[] }) {
  // Un negocio con un tema que se quitó ve (y guarda al cambiar) su equivalente.
  const actual = normalizarSkin(valor) as SkinId;
  return (
    <div>
      <div role="radiogroup" aria-label="Tema del negocio" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {ofrecidas.map((t) => {
          const muestra = SKINS[t].tokens;
          const activa = actual === t;
          return (
            <button key={t} type="button" role="radio" aria-checked={activa} onClick={() => onCambio(t)} title={SKINS[t].descripcion}
              style={{ textAlign: 'left', padding: 8, borderRadius: 8, cursor: 'pointer', background: 'rgb(var(--surface-2))', color: 'rgb(var(--text-1))', border: activa ? '2px solid rgb(var(--focus))' : '1px solid rgb(var(--border-field))' }}>
              <span aria-hidden="true" style={{ display: 'flex', height: 14, borderRadius: 4, overflow: 'hidden', marginBottom: 6, border: '1px solid rgb(var(--border-field))' }}>
                {[muestra.bg, muestra.surface2, muestra.accent, muestra.btn, muestra.text1].map((c, i) => <span key={i} style={{ flex: 1, background: c }} />)}
              </span>
              <span style={{ fontSize: 12, fontWeight: activa ? 600 : 500 }}>{SKINS[t].nombre}</span>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 10 }}>
        <VistaPreviaTema skin={actual} />
      </div>
    </div>
  );
}
