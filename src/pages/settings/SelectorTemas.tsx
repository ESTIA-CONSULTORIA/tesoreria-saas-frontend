import { FAMILIAS, type FamiliaId } from '../../core/theme/temas';
import { SKINS, type SkinId } from '../../core/theme/skins';

// Selector de temas de color de Apariencia: una tarjeta por familia (Estia, Océano, Grafito, Arena cálida, Bosque sobrio, Ciruela), el modo
// (oscuro / claro) y una vista previa EN VIVO del tema elegido. La vista previa lleva su propio data-skin: las variables de la skin
// se definen por elemento, así que se ve el tema elegido sin cambiar el de la pantalla hasta guardar. Solo tokens: sin colores sueltos.

const familiaDe = (skin: string): FamiliaId => (FAMILIAS.find((f) => f.oscuro === skin || f.claro === skin)?.id ?? 'estia');
const modoDe = (skin: string): 'oscuro' | 'claro' => (FAMILIAS.some((f) => f.claro === skin) ? 'claro' : 'oscuro');
const skinDe = (familia: FamiliaId, modo: 'oscuro' | 'claro'): SkinId => (FAMILIAS.find((f) => f.id === familia)![modo] as SkinId);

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
  const hay = (s: string) => ofrecidas.includes(s as SkinId);
  const deFamilia = new Set(FAMILIAS.flatMap((f) => [f.oscuro, f.claro]));
  const enFamilia = deFamilia.has(valor);
  const familia = enFamilia ? familiaDe(valor) : null;
  const modo = modoDe(valor);
  const familiasVisibles = FAMILIAS.filter((f) => hay(f.oscuro) || hay(f.claro));
  const hayClaros = FAMILIAS.some((f) => hay(f.claro));
  const otras = ofrecidas.filter((t) => !deFamilia.has(t)); // Oscuro (azul noche), Alto contraste, Isotipo
  // El modo que se pide puede no estar disponible para este rol: se queda en el que sí.
  const elegir = (id: FamiliaId, m: 'oscuro' | 'claro') => {
    const f = FAMILIAS.find((x) => x.id === id)!;
    onCambio((hay(f[m]) ? f[m] : hay(f.oscuro) ? f.oscuro : f.claro) as SkinId);
  };
  return (
    <div>
      <div role="radiogroup" aria-label="Tema del negocio" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {familiasVisibles.map((f) => {
          const muestra = SKINS[(hay(f[modo]) ? f[modo] : f.oscuro) as SkinId].tokens;
          const activa = f.id === familia;
          return (
            <button key={f.id} type="button" role="radio" aria-checked={activa} onClick={() => elegir(f.id, modo)} title={f.descripcion}
              style={{ textAlign: 'left', padding: 8, borderRadius: 8, cursor: 'pointer', background: 'rgb(var(--surface-2))', color: 'rgb(var(--text-1))', border: activa ? '2px solid rgb(var(--focus))' : '1px solid rgb(var(--border-field))' }}>
              <span aria-hidden="true" style={{ display: 'flex', height: 14, borderRadius: 4, overflow: 'hidden', marginBottom: 6, border: '1px solid rgb(var(--border-field))' }}>
                {[muestra.bg, muestra.surface2, muestra.accent, muestra.btn, muestra.text1].map((c, i) => <span key={i} style={{ flex: 1, background: c }} />)}
              </span>
              <span style={{ fontSize: 12, fontWeight: activa ? 600 : 500 }}>{f.nombre}</span>
            </button>
          );
        })}
        {otras.map((t) => {
          const muestra = SKINS[t].tokens;
          const activa = valor === t;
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
      {familia && <div role="radiogroup" aria-label="Modo del tema" style={{ display: 'inline-flex', gap: 0, marginTop: 8, border: '1px solid rgb(var(--border-field))', borderRadius: 8, overflow: 'hidden' }}>
        {(['oscuro', 'claro'] as const).map((m) => {
          const f = FAMILIAS.find((x) => x.id === familia)!;
          const disponible = hay(f[m]);
          return (
            <button key={m} type="button" role="radio" aria-checked={modo === m} disabled={!disponible} onClick={() => onCambio(skinDe(familia, m))}
              title={disponible ? undefined : 'El modo claro todavía no está disponible para tu rol'}
              style={{ padding: '5px 14px', fontSize: 12, border: 'none', cursor: disponible ? 'pointer' : 'not-allowed', opacity: disponible ? 1 : 0.5,
                background: modo === m ? 'rgb(var(--btn))' : 'transparent', color: modo === m ? 'rgb(var(--on-solid))' : 'rgb(var(--text-2))' }}>
              {m === 'oscuro' ? 'Oscuro' : 'Claro'}
            </button>
          );
        })}
      </div>}
      {familia && !hayClaros && <span style={{ marginLeft: 10, fontSize: 11, color: 'rgb(var(--text-3))' }}>Los modos claros llegan cuando todas las pantallas estén listas.</span>}
      <div style={{ marginTop: 10 }}>
        <VistaPreviaTema skin={valor as SkinId} />
      </div>
    </div>
  );
}
