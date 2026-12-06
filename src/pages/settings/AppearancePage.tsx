import { FUENTES } from '../../core/theme/fuentes';
import { useState, useEffect, useRef } from 'react';
import MainLayout from '../../core/layout/MainLayout';
import { api } from '../../core/api/api';
import { useBrandingStore } from '../../core/store/useBrandingStore';
import { SplashScreen } from '../../components/SplashScreen';
import { SKINS, skinsParaRol, resolverSkin, type SkinId } from '../../core/theme/skins';
import { fijarSkinDispositivo, fijarSkinNegocio, fijarSkinUsuario, rolActual, skinDispositivo, skinUsuario } from '../../core/theme/aplicarSkin';
import { useAuthStore } from '../../core/store/useAuthStore';
import { negocioDeAjustes } from '../../core/api/negocioActivo';
import { useLogos } from '../../core/branding/useLogos';

const COLOR_PALETTE = [
  // Azules y grises
  '#8fafd4','#6b8cae','#4a7a9b','#2d6a8e','#1a5276',
  '#5d7b8a','#4a6274','#364d5f','#2c3e50','#1a252f',
  // Verdes apagados
  '#7daa8a','#5d9070','#3d7a5a','#2d6645','#1e5233',
  '#8aaa7d','#6a8a5d','#506e45','#3d5c34','#2a4023',
  // Terracota y tierra
  '#c4956a','#b07d52','#9a6840','#7d5130','#5d3a20',
  '#a0856d','#8a6e58','#745844','#5c4433','#3d2b1f',
  // Púrpuras y vinos
  '#9b8ab4','#7d6a9a','#5f4d7e','#483764','#30224a',
  '#a07080','#8a5a6e','#70465a','#5a3048','#3a1e30',
  // Neutros premium
  '#8a8a8a','#6e7280','#5a5e6e','#464a5a','#303444',
];


interface Form {
  logoUrl: string;
  accentColor: string;
  fontFamily: string;
  theme: string; // skin del negocio: 'estia' | 'oscuro'
}

// Color de texto legible (≥4.5:1) sobre el color de acento que eligió el negocio (blanco u oscuro según su luminosidad)
function textoSobre(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#FFFFFF';
  const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return (1.05 / (l + 0.05)) >= ((l + 0.05) / 0.05) ? '#FFFFFF' : '#0A0A0A';
}

export default function AppearancePage() {
  const store = useBrandingStore();
  const tenantId = negocioDeAjustes(localStorage);
  const headers = { 'x-tenant-id': tenantId };

  const [form, setForm] = useState<Form>({
    logoUrl: '', // solo el logo que responda el servidor para ESTE negocio
    accentColor: store.accentColor || '#8fafd4',
    fontFamily: store.fontFamily || 'Inter',
    theme: resolverSkin(null, store.theme, { rol: rolActual() }),
  });
  const [saving, setSaving] = useState(false);
  // Hasta saber qué logo tiene guardado el negocio (o hasta que se elija otro), guardar no lo toca.
  const [logoListo, setLogoListo] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [previewSplash, setPreviewSplash] = useState(false);
  const [esteEquipo, setEsteEquipo] = useState<string>(() => skinDispositivo() ?? '');
  const rol = useAuthStore((st) => st.user?.roleCode);
  const skinsOfrecidas = skinsParaRol(rol); // Claro y Alto contraste: solo ADMIN y SOPORTE hasta terminar las olas 2 a 4
  const [miTema, setMiTema] = useState<string>(() => skinUsuario() ?? '');
  const [errorTema, setErrorTema] = useState('');

  async function elegirMiTema(valor: string) {
    const previo = miTema;
    setMiTema(valor); setErrorTema('');
    fijarSkinUsuario(valor || null); // se ve al instante
    try {
      await api.put('/auth/me/ui-prefs', { skin: valor || null });
    } catch (e: unknown) {
      setMiTema(previo); fijarSkinUsuario(previo || null);
      setErrorTema((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'No se pudo guardar tu tema');
    }
  }
  const logoFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    if (!tenantId) return;
    try {
      const res = await api.get(`/tenant-settings/${tenantId}`, { headers });
      if (res.data) {
        setForm({
          logoUrl: res.data.logoUrl || '',
          accentColor: res.data.accentColor || '#8fafd4',
          fontFamily: res.data.fontFamily || 'Inter',
          theme: resolverSkin(null, res.data.theme, { rol: rolActual() }),
        });
      }
      setLogoListo(true);
    } catch { /* ignore */ }
  }

  function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type)) { setError('El logo debe ser un archivo PNG, JPG o SVG.'); return; }
    if (file.size > 500 * 1024) { setError('El logo pesa demasiado: usa un archivo de máximo 500 KB.'); return; }
    setError('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setForm(f => ({ ...f, logoUrl: result }));
      setLogoListo(true);
    };
    reader.readAsDataURL(file);
  }

  async function save() {
    if (!tenantId) { setSuccess(''); setError('Elige un negocio en la barra superior para guardar su apariencia.'); return; }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.put(`/tenant-settings/${tenantId}`, {
        ...(logoListo ? { logoUrl: form.logoUrl } : {}),
        accentColor: form.accentColor,
        fontFamily: form.fontFamily,
        theme: form.theme,
      }, { headers });
      if (logoListo) useLogos.getState().fijar(tenantId, { logo: form.logoUrl });
      store.setBranding({
        ...(logoListo ? { logoUrl: form.logoUrl } : {}),
        accentColor: form.accentColor,
        fontFamily: form.fontFamily,
        theme: form.theme,
      });
      setSuccess('Apariencia guardada correctamente');
      setTimeout(() => setSuccess(''), 3000);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  const s = {
    section: { marginBottom: 32 } as React.CSSProperties,
    label: { fontSize: 12, color: 'rgb(var(--text-3))', fontWeight: 500, marginBottom: 8, display: 'block', textTransform: 'uppercase' as const, letterSpacing: '0.05em' },
    input: { width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid rgb(var(--border-field))', background: 'rgb(var(--surface-2))', color: 'rgb(var(--text-1))', fontSize: 13, outline: 'none', boxSizing: 'border-box' as const },
    card: { background: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: 12, padding: 20 } as React.CSSProperties,
    swatch: (color: string, selected: boolean): React.CSSProperties => ({
      width: 28, height: 28, borderRadius: 6, background: color, cursor: 'pointer',
      border: selected ? '2px solid rgb(var(--text-1))' : '2px solid transparent',
      boxShadow: selected ? `0 0 0 2px ${color}` : 'none',
      transition: 'all 0.15s',
      flexShrink: 0,
    }),
  };

  return (
    <MainLayout>
      {previewSplash && (
        <SplashScreen onDone={() => setPreviewSplash(false)} />
      )}

      <div className="compacta en-rejilla-3 formulario apariencia" style={{ maxWidth: 680, margin: '0 auto', padding: '32px 24px' }}>
        <div className="titulo-pagina" style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 18, fontWeight: 600, color: 'rgb(var(--text-1))', margin: 0 }}>Apariencia</h1>
          <p style={{ fontSize: 13, color: 'rgb(var(--text-3))', margin: '4px 0 0' }}>Personaliza la identidad visual de tu plataforma</p>
        </div>

        {/* Logo */}
        <div style={s.section}>
          <div style={s.card}>
            <label style={s.label}>Logo de la empresa (PNG, JPG o SVG, máx. 500 KB)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 72, height: 72, borderRadius: 12, background: 'rgb(var(--surface-2))', border: '1px solid rgb(var(--border))', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                {form.logoUrl ? (
                  <img src={form.logoUrl} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontSize: 24, color: 'rgb(var(--text-3))' }}>✦</span>
                )}
              </div>
              <div style={{ flex: 1 }}>
                <input ref={logoFileRef} aria-label="Subir logotipo de la empresa" type="file" accept="image/png,image/jpeg,image/svg+xml" style={{ display: 'none' }} onChange={handleLogoFile} />
                <button onClick={() => logoFileRef.current?.click()}
                  style={{ fontSize: 12, padding: '6px 12px', borderRadius: 6, border: '1px solid rgb(var(--border-field))', background: 'transparent', color: 'rgb(var(--text-2))', cursor: 'pointer' }}>
                  Subir archivo
                </button>
                {form.logoUrl && (
                  <button onClick={() => setForm(f => ({ ...f, logoUrl: '' }))}
                    style={{ marginLeft: 8, fontSize: 12, padding: '6px 12px', borderRadius: 6, border: '1px solid rgba(252,165,165,0.2)', background: 'transparent', color: 'rgba(252,165,165,0.6)', cursor: 'pointer' }}>
                    Quitar
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Color de acento */}
        <div style={s.section}>
          <div style={s.card}>
            <label style={s.label}>Color de acento</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {COLOR_PALETTE.map(c => (
                <button key={c} type="button" aria-label={`Color de acento ${c}`} aria-pressed={form.accentColor === c} style={{ ...s.swatch(c, form.accentColor === c), padding: 0 }}
                  onClick={() => setForm(f => ({ ...f, accentColor: c }))} />
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input type="color" aria-label="Elegir color de acento" value={form.accentColor}
                onChange={e => setForm(f => ({ ...f, accentColor: e.target.value }))}
                style={{ width: 40, height: 36, border: 'none', borderRadius: 6, cursor: 'pointer', background: 'transparent' }} />
              <input type="text" value={form.accentColor}
                onChange={e => setForm(f => ({ ...f, accentColor: e.target.value }))}
                placeholder="#8fafd4" style={{ ...s.input, flex: 1 }} />
            </div>
          </div>
        </div>

        {/* Tipografía */}
        <div style={s.section}>
          <div style={s.card}>
            <label style={s.label}>Tipografía</label>
            <div role="radiogroup" aria-label="Tipografía" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
              {FUENTES.map(f => {
                const activa = (FUENTES.find(x => x.nombre === form.fontFamily) ?? FUENTES[0]).nombre === f.nombre;
                return (
                  <button key={f.nombre} type="button" role="radio" aria-checked={activa}
                    onClick={() => { setForm(x => ({ ...x, fontFamily: f.nombre })); document.documentElement.style.setProperty('--fuente', f.pila); document.body.style.fontFamily = f.pila; }}
                    style={{ textAlign: 'left', padding: '12px 14px', borderRadius: 12, cursor: 'pointer', background: 'rgb(var(--surface-2))', color: 'rgb(var(--text-1))', border: `1px solid rgb(var(${activa ? '--accent' : '--border'}))`, fontFamily: f.pila }}>
                    <div style={{ fontSize: 26, lineHeight: 1.1 }}>Aa</div>
                    <div style={{ fontSize: 13, marginTop: 6 }}>{f.nombre}{activa ? ' · en uso' : ''}</div>
                    <div style={{ fontSize: 12, marginTop: 2, color: 'rgb(var(--text-3))' }}>{f.descripcion}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tema */}
        <div className="ancho-total" style={s.section}>
          <div style={s.card}>
            <label style={s.label} htmlFor="tema-negocio">Tema del negocio</label>
            <div id="tema-negocio" role="radiogroup" aria-label="Tema del negocio" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))' }}>
              {skinsOfrecidas.map(t => {
                const k = SKINS[t].tokens;
                const activo = form.theme === t;
                return (
                  <button key={t} type="button" role="radio" aria-checked={activo} onClick={() => setForm(f => ({ ...f, theme: t }))}
                    style={{
                      textAlign: 'left', padding: 0, borderRadius: 12, overflow: 'hidden', cursor: 'pointer',
                      border: activo ? '2px solid rgb(var(--focus))' : '1px solid rgb(var(--border-field))',
                      background: 'rgb(var(--surface-1))', color: 'rgb(var(--text-1))',
                    }}>
                    {/* Muestra: fondo, menú, panel y acento de la skin */}
                    <span aria-hidden="true" style={{ display: 'flex', height: 54, background: k.bg }}>
                      <span style={{ width: '24%', background: k.nav, borderRight: `1px solid ${k.border}` }} />
                      <span style={{ flex: 1, padding: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <span style={{ height: 8, width: '55%', borderRadius: 3, background: k.text2, opacity: 0.8 }} />
                        <span style={{ flex: 1, display: 'flex', gap: 5 }}>
                          <span style={{ flex: 1, borderRadius: 5, background: k.surface2, border: `1px solid ${k.border}` }} />
                          <span style={{ width: 34, borderRadius: 5, background: `linear-gradient(180deg, ${k.text1}, ${k.accent} 55%, ${k.accentAlt})` }} />
                        </span>
                      </span>
                    </span>
                    <span style={{ display: 'block', padding: '8px 12px 10px' }}>
                      <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{SKINS[t].nombre}{activo ? ' · en uso' : ''}</span>
                      <span style={{ display: 'block', fontSize: 12, color: 'rgb(var(--text-3))', marginTop: 2 }}>{SKINS[t].descripcion}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="grid gap-x-3 md:grid-cols-2">
            <div>
            <label style={{ ...s.label, marginTop: 12 }} htmlFor="tema-usuario">Mi tema (en todos mis equipos)</label>
            <select id="tema-usuario" value={miTema} onChange={(e) => { void elegirMiTema(e.target.value); }} style={s.input}>
              <option value="">Igual que el negocio</option>
              {skinsOfrecidas.map(t => <option key={t} value={t}>{SKINS[t].nombre}</option>)}
            </select>
            {errorTema && <div role="alert" style={{ marginTop: 6, fontSize: 12, color: 'rgb(var(--danger))' }}>{errorTema}</div>}
            </div>
            <div>
            <label style={{ ...s.label, marginTop: 12 }} htmlFor="tema-equipo">Solo en este equipo</label>
            <select id="tema-equipo" value={esteEquipo}
              onChange={(e) => { const v = e.target.value; setEsteEquipo(v); fijarSkinDispositivo(v ? (v as SkinId) : null); }}
              style={s.input}>
              <option value="">Igual que el negocio</option>
              {skinsOfrecidas.map(t => <option key={t} value={t}>{SKINS[t].nombre}</option>)}
            </select>
            </div>
            </div>
            <div style={{ marginTop: 8, fontSize: 12, color: 'rgb(var(--text-3))' }}>
              El tema del negocio se guarda con «Guardar» y es el que ven todos por defecto. «Mi tema» es tu preferencia y se guarda al elegirla. La elección de este equipo se aplica al instante y solo vale aquí (útil en una caja que debe verse siempre igual); gana a las otras dos.
            </div>
          </div>
        </div>

        {/* Acciones */}
        {error && <div style={{ padding: '10px 14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, color: '#f87171', fontSize: 13, marginBottom: 16 }}>{error}</div>}
        {success && <div style={{ padding: '10px 14px', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.2)', borderRadius: 8, color: '#4ade80', fontSize: 13, marginBottom: 16 }}>{success}</div>}

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={() => setPreviewSplash(true)}
            style={{ flex: 1, padding: '10px 0', borderRadius: 8, border: '1px solid rgb(var(--border-field))', background: 'transparent', color: 'rgb(var(--text-2))', fontSize: 13, cursor: 'pointer' }}>
            Vista previa del splash
          </button>
          <button onClick={save} disabled={saving}
            style={{ flex: 2, padding: '10px 0', borderRadius: 8, border: 'none', background: form.accentColor, color: textoSobre(form.accentColor), fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer', fontWeight: 500, opacity: saving ? 0.7 : 1 }}>
            {saving ? 'Guardando…' : 'Guardar apariencia'}
          </button>
        </div>
      </div>
    </MainLayout>
  );
}
