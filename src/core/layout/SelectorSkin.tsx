import { useEffect, useRef, useState } from 'react';
import { api } from '../api/api';
import { useAuthStore } from '../store/useAuthStore';
import { skinActual, skinUsuario } from '../theme/aplicarSkin';
import { elegirMiTema, opcionesTema } from '../theme/miTema';
import { SKINS } from '../theme/skins';

// Acceso inmediato al tema desde la barra principal: un clic abre la lista, otro cambia (se ve al instante y se guarda en «Mi tema»).
export default function SelectorSkin() {
  const rol = useAuthStore((s) => s.user?.roleCode);
  const [abierto, setAbierto] = useState(false);
  const [actual, setActual] = useState(skinActual());
  const [error, setError] = useState('');
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);

  async function elegir(id: string) {
    const previo = skinUsuario() ?? '';
    setError('');
    setActual(id as typeof actual);
    const r = await elegirMiTema(id, previo, rol, (skin) => api.put('/auth/me/ui-prefs', { skin }));
    if (!r.ok) setError(r.mensaje ?? '');
    setActual(skinActual());
  }

  return (
    <div ref={caja} className="selector-skin">
      <button type="button" className="cabecera-buscar" aria-haspopup="listbox" aria-expanded={abierto} title="Cambiar tema" onClick={() => setAbierto((v) => !v)}>
        <span aria-hidden="true" className="selector-skin-muestra" style={{ background: `linear-gradient(135deg, ${SKINS[actual].tokens.bg} 50%, ${SKINS[actual].tokens.accent} 50%)` }} />
        <span>Tema</span>
      </button>
      {abierto && (
        <div className="selector-skin-menu" role="listbox" aria-label="Tema">
          {opcionesTema(rol).map((id) => {
            const k = SKINS[id].tokens;
            return (
              <button key={id} type="button" role="option" aria-selected={id === actual} className="selector-skin-op" onClick={() => { void elegir(id); }}>
                <span aria-hidden="true" className="selector-skin-muestra grande" style={{ background: k.bg, borderColor: k.border }}>
                  <i style={{ background: k.nav }} /><i style={{ background: k.surface2 }} /><i style={{ background: k.accent }} />
                </span>
                <span>{SKINS[id].nombre}</span>
                {id === actual && <span aria-hidden="true" className="selector-skin-ok">✓</span>}
              </button>
            );
          })}
          {error && <div className="selector-skin-error" role="alert">{error}</div>}
        </div>
      )}
    </div>
  );
}
