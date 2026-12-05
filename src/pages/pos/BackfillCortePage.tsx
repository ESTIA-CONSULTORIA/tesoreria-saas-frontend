import { hoyYmd } from '../../core/utils/tiempo';
import { useState, useEffect } from 'react';
import { api } from '../../core/api/api';
import MainLayout from '../../core/layout/MainLayout';
import { useAuthStore } from '../../core/store/useAuthStore';
import { useCompanyStore } from '../../core/store/useCompanyStore';

interface CorteField {
  key: string;
  label: string;
  resta?: boolean;
}

const DEFAULT_FIELDS: CorteField[] = [
  { key: 'efectivo', label: 'Efectivo' },
  { key: 'tarjeta', label: 'Tarjeta' },
  { key: 'transferencia', label: 'Transferencia' },
  { key: 'plataformas', label: 'Plataformas' },
  { key: 'promociones', label: 'Promociones' },
  { key: 'cortesia', label: 'Cortesías', resta: true },
  { key: 'descuento', label: 'Descuentos', resta: true },
  { key: 'gasto', label: 'Gastos', resta: true },
];

// Campos que sí tienen columna propia en Shift; el resto se anota en `notas`
const KNOWN_KEYS = ['efectivo', 'tarjeta', 'transferencia', 'cortesia'];

const todayStr = () => hoyYmd();

export default function BackfillCortePage() {
  const { user } = useAuthStore();
  const { activeCompany, activeBranch } = useCompanyStore();
  const isAuthorized = user?.roleCode === 'ADMIN' || user?.roleCode === 'SOPORTE';

  const [fields, setFields] = useState<CorteField[]>(DEFAULT_FIELDS);
  const [fecha, setFecha] = useState(todayStr());
  const [values, setValues] = useState<Record<string, string>>({});
  const [fondoInicial, setFondoInicial] = useState('');
  const [aplicoFondoInicial, setAplicoFondoInicial] = useState(false);
  const [notas, setNotas] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isAuthorized) return;
    api.get('/pos/corte-fields')
      .then(r => {
        const active = (r.data as any[])
          .filter(f => f.isActive)
          .sort((a, b) => a.order - b.order)
          .map(f => ({ key: f.key, label: f.label, resta: f.resta }));
        if (active.length > 0) setFields(active);
      })
      .catch(() => { /* usa DEFAULT_FIELDS */ });
  }, [isAuthorized]);

  const num = (key: string) => parseFloat(values[key] || '') || 0;

  const total = fields.reduce((sum, f) => {
    const v = num(f.key);
    return f.resta ? sum - v : sum + v;
  }, 0);

  const resetValues = () => {
    setValues({});
    setFondoInicial('');
    setAplicoFondoInicial(false);
    setNotas('');
    setError('');
  };

  const guardar = async () => {
    if (!activeCompany || !activeBranch) {
      setError('Selecciona empresa y sucursal en la barra superior antes de continuar.');
      return;
    }
    if (!fecha) {
      setError('Selecciona la fecha del corte a capturar.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const extraFields = fields.filter(f => !KNOWN_KEYS.includes(f.key));
      const extraNotas = extraFields
        .map(f => `${f.label}: $${num(f.key).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`)
        .join(' / ');
      const notasFinal = [extraNotas, notas.trim()].filter(Boolean).join(' — ');

      await api.post('/pos/shifts/backfill', {
        sucursalId: activeBranch.id,
        fecha,
        fondoInicial: aplicoFondoInicial ? (parseFloat(fondoInicial || '') || 0) : 0,
        totalVentas: total,
        totalEfectivo: num('efectivo'),
        totalTarjeta: num('tarjeta'),
        totalTransferencia: num('transferencia'),
        totalCortesia: num('cortesia'),
        efectivoContado: num('efectivo'),
        notas: notasFinal,
      });
      setSuccess(true);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Error al guardar el corte retroactivo');
    }
    setLoading(false);
  };

  const capturarOtroDia = () => {
    resetValues();
    setSuccess(false);
  };

  if (!isAuthorized) {
    return (
      <MainLayout>
        <div style={{ padding: 40, color: 'rgb(var(--text-soft))', fontSize: 14 }}>
          No tienes permisos para acceder a esta sección.
        </div>
      </MainLayout>
    );
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 12px', borderRadius: 8,
    border: '1px solid rgb(var(--veil) / 0.1)', background: 'rgb(var(--canvas))',
    color: 'rgb(var(--text-soft))', fontSize: 14, boxSizing: 'border-box',
  };
  const labelStyle: React.CSSProperties = {
    fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', marginBottom: 6, display: 'block',
  };

  return (
    <MainLayout>
      <div className="compacta" style={{ maxWidth: 560, padding: '24px 24px 60px' }}>
        <h1 className="titulo-pagina" style={{ fontSize: 18, fontWeight: 500, color: 'rgb(var(--text-soft))', marginBottom: 6 }}>
          Captura Retroactiva de Corte
        </h1>
        <p style={{ fontSize: 13, color: 'rgb(var(--veil) / max(0.55, var(--alfa-texto-min)))', marginBottom: 24 }}>
          Registra el corte de un día pasado que no quedó capturado en el sistema. Solo disponible para ADMIN/SOPORTE.
        </p>

        {!activeCompany || !activeBranch ? (
          <div style={{ padding: 16, borderRadius: 10, border: '1px solid rgb(var(--tono-danger-300) / 0.3)', background: 'rgb(var(--tono-danger-300) / 0.08)', color: 'rgb(var(--tono-danger-300))', fontSize: 13, marginBottom: 20 }}>
            Selecciona una empresa y sucursal en la barra superior para continuar.
          </div>
        ) : (
          <div style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid rgb(var(--veil) / 0.07)', background: 'rgb(var(--panel))', color: 'rgb(var(--veil) / max(0.6, var(--alfa-texto-min)))', fontSize: 12, marginBottom: 20 }}>
            {activeCompany.name} — {activeBranch.name}
          </div>
        )}

        {success ? (
          <div style={{ borderRadius: 10, border: '1px solid rgb(var(--viz-1) / 0.3)', background: 'rgb(var(--viz-1) / 0.08)', padding: 24 }}>
            <div style={{ fontSize: 15, color: 'rgb(var(--viz-1))', fontWeight: 600, marginBottom: 8 }}>
              Corte retroactivo guardado ✓
            </div>
            <div style={{ fontSize: 13, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', marginBottom: 20 }}>
              Fecha capturada: {fecha}
            </div>
            <button
              onClick={capturarOtroDia}
              style={{ padding: '12px 20px', borderRadius: 8, border: 'none', background: 'rgb(var(--papel-azul))', color: 'rgb(var(--papel))', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Capturar otro día
            </button>
          </div>
        ) : (
          <div className="en-rejilla-3 formulario" style={{ borderRadius: 10, border: '1px solid rgb(var(--veil) / 0.07)', background: 'rgb(var(--panel))', padding: 20 }}>
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>Fecha del corte</label>
              <input aria-label="Fecha del corte"
                type="date"
                value={fecha}
                max={todayStr()}
                onChange={e => setFecha(e.target.value)}
                style={inputStyle}
              />
            </div>

            {fields.map(f => (
              <div key={f.key} style={{ marginBottom: 16 }}>
                <label style={labelStyle}>{f.label}{f.resta ? ' (resta del total)' : ''}</label>
                <input aria-label={f.label}
                  type="number"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={values[f.key] || ''}
                  onChange={e => setValues(prev => ({ ...prev, [f.key]: e.target.value }))}
                  style={inputStyle}
                />
              </div>
            ))}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid rgb(var(--veil) / 0.07)', marginBottom: 16 }}>
              <span style={{ fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total</span>
              <span style={{ fontSize: 20, fontWeight: 700, color: 'rgb(var(--viz-1))' }}>
                ${total.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'rgb(var(--veil) / max(0.7, var(--alfa-texto-min)))', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={aplicoFondoInicial}
                  onChange={e => setAplicoFondoInicial(e.target.checked)}
                />
                Este día aplicó fondo inicial de caja
              </label>
            </div>

            {aplicoFondoInicial && (
              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}>Fondo inicial de caja</label>
                <input aria-label="Fondo inicial de caja"
                  type="number"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={fondoInicial}
                  onChange={e => setFondoInicial(e.target.value)}
                  style={inputStyle}
                />
              </div>
            )}

            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>Notas</label>
              <textarea aria-label="Notas"
                value={notas}
                onChange={e => setNotas(e.target.value)}
                rows={3}
                style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
              />
            </div>

            {error && (
              <div style={{ color: 'rgb(var(--tono-danger-300))', fontSize: 13, marginBottom: 16 }}>{error}</div>
            )}

            <button
              onClick={guardar}
              disabled={loading}
              style={{
                width: '100%', padding: 14, borderRadius: 10, border: 'none',
                background: 'rgb(var(--papel-azul))', color: 'rgb(var(--papel))', fontSize: 15, fontWeight: 600,
                cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.6 : 1,
              }}
            >
              {loading ? 'Guardando...' : 'Guardar corte retroactivo'}
            </button>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
