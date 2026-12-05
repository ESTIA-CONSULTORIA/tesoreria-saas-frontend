import { useState, useEffect } from 'react';
import { api } from '../../core/api/api';
import MainLayout from '../../core/layout/MainLayout';
import { useAuthStore } from '../../core/store/useAuthStore';

const CATEGORY_LABELS: Record<string, string> = {
  core: 'Núcleo del sistema',
  finanzas: 'Finanzas',
  operaciones: 'Operaciones',
  pos: 'Punto de Venta',
  salud: 'Salud',
  rh: 'Recursos Humanos',
  analitica: 'Analítica',
  documentos: 'Documentos',
  tecnologia: 'Tecnología',
  admin: 'Administración',
  comercial: 'Comercial',
};

export default function SolutionsCenter() {
  const tenantId = useAuthStore(s => s.tenantId);
  const [allModules, setAllModules] = useState<any[]>([]);
  const [activeModules, setActiveModules] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [requesting, setRequesting] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get('/modules'),
      tenantId ? api.get(`/modules/tenant/${tenantId}`) : Promise.resolve({ data: [] }),
    ]).then(([all, active]) => {
      setAllModules(Array.isArray(all.data) ? all.data : []);
      setActiveModules(Array.isArray(active.data) ? active.data : []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [tenantId]);

  const categories = ['all', ...Array.from(new Set(allModules.map(m => m.category)))];

  const filtered = selectedCategory === 'all'
    ? allModules
    : allModules.filter(m => m.category === selectedCategory);

  const requestModule = (moduleCode: string, moduleName: string) => {
    setRequesting(moduleCode);
    const msg = encodeURIComponent(
      `Hola ESTIA, me interesa activar el módulo *${moduleName}* en mi cuenta.\n\nPor favor contáctenme para más información.`
    );
    window.open(`https://wa.me/526862614129?text=${msg}`, '_blank');
    setTimeout(() => setRequesting(null), 2000);
  };

  return (
    <MainLayout>
      <div className="pagina-llena soluciones" style={{ padding: '20px 0', maxWidth: 1100 }}>
        {/* Header */}
        <div className="titulo-pagina" style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 12, letterSpacing: '0.2em', color: 'rgb(var(--accent))', textTransform: 'uppercase', marginBottom: 8 }}>
            ESTIA ERP
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 200, color: 'rgb(var(--text-bright))', marginBottom: 8, letterSpacing: '-0.01em' }}>
            Centro de Soluciones
          </h1>
          <p style={{ fontSize: 14, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', fontWeight: 300, maxWidth: 500, lineHeight: 1.7 }}>
            Expande las capacidades de tu sistema. Activa módulos adicionales según las necesidades de tu negocio.
          </p>
        </div>

        {/* Filtros por categoría */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
          {categories.map(cat => (
            <button key={cat} onClick={() => setSelectedCategory(cat)} style={{
              padding: '6px 16px', borderRadius: 99, fontSize: 12, cursor: 'pointer',
              border: `1px solid ${selectedCategory === cat ? 'rgb(var(--accent) / 0.4)' : 'rgb(var(--veil) / 0.08)'}`,
              background: selectedCategory === cat ? 'rgb(var(--accent) / 0.1)' : 'transparent',
              color: selectedCategory === cat ? 'rgb(var(--accent))' : 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))',
            }}>
              {cat === 'all' ? 'Todos' : CATEGORY_LABELS[cat] || cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', fontSize: 13, textAlign: 'center', padding: 60 }}>Cargando...</div>
        ) : (
          <div className="llena rueda tarjetas" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {filtered.map(m => {
              const isActive = activeModules.includes(m.code);
              return (
                <div key={m.code} style={{
                  borderRadius: 14,
                  border: `1px solid ${isActive ? 'rgb(var(--viz-1) / 0.2)' : 'rgb(var(--veil) / 0.07)'}`,
                  background: isActive ? 'rgb(var(--viz-1) / 0.03)' : 'rgb(var(--veil) / 0.02)',
                  padding: '20px 22px',
                  display: 'flex', flexDirection: 'column', gap: 12,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 500, color: 'rgb(var(--text-soft))', marginBottom: 4 }}>{m.name}</div>
                      <div style={{ fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                        {CATEGORY_LABELS[m.category] || m.category}
                      </div>
                    </div>
                    {isActive ? (
                      <span style={{ fontSize: 12, padding: '3px 8px', borderRadius: 99, background: 'rgb(var(--viz-1) / 0.12)', color: 'rgb(var(--viz-1))', letterSpacing: '0.08em' }}>
                        ACTIVO
                      </span>
                    ) : m.isAddon ? (
                      <span style={{ fontSize: 12, padding: '3px 8px', borderRadius: 99, background: 'rgb(var(--accent) / 0.08)', color: 'rgb(var(--accent))', letterSpacing: '0.08em' }}>
                        ADD-ON
                      </span>
                    ) : (
                      <span style={{ fontSize: 12, padding: '3px 8px', borderRadius: 99, background: 'rgb(var(--veil) / 0.05)', color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', letterSpacing: '0.08em' }}>
                        INCLUIDO
                      </span>
                    )}
                  </div>

                  {m.description && (
                    <div style={{ fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', lineHeight: 1.6 }}>{m.description}</div>
                  )}

                  <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {m.isAddon && m.defaultPrice > 0 && !isActive && (
                      <div style={{ fontSize: 13, color: 'rgb(var(--text-soft))' }}>
                        <span style={{ fontSize: 18, fontWeight: 300 }}>${m.defaultPrice}</span>
                        <span style={{ fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))' }}>/mes</span>
                      </div>
                    )}
                    {isActive ? (
                      <div style={{ fontSize: 12, color: 'rgb(var(--viz-1))' }}>✓ Módulo activo en tu cuenta</div>
                    ) : m.isAddon ? (
                      <button onClick={() => requestModule(m.code, m.name)}
                        disabled={requesting === m.code}
                        style={{
                          padding: '8px 16px', borderRadius: 8, border: 'none',
                          background: 'rgb(var(--accent) / 0.1)', color: 'rgb(var(--accent))',
                          fontSize: 12, cursor: 'pointer', letterSpacing: '0.05em',
                          opacity: requesting === m.code ? 0.5 : 1,
                        }}>
                        {requesting === m.code ? 'Abriendo WhatsApp...' : 'Solicitar activación'}
                      </button>
                    ) : (
                      <div style={{ fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))' }}>Incluido en tu plan</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
