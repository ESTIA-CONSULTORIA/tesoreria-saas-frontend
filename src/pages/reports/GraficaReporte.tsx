import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface DatosGrafica { tipo: 'ninguna' | 'barras' | 'linea' | 'pastel' | 'kpi'; x?: string; y?: string }
type Fila = Record<string, string | number | null>;
const fmt = (n: unknown) => (typeof n === 'number' ? n.toLocaleString('es-MX', { maximumFractionDigits: 2 }) : String(n ?? ''));

// Gráficas simples (barras, línea, pastel) y tarjeta de un número (KPI). El color sale del tema (accent), sin colores fijos.
export default function GraficaReporte({ grafica, filas, totales, etiquetaY, alto = 220 }: { grafica: DatosGrafica; filas: Fila[]; totales?: Fila | null; etiquetaY?: string; alto?: number | string }) {
  const { tipo, x, y } = grafica;
  if (tipo === 'ninguna' || !y) return null;
  if (tipo === 'kpi') {
    const valor = totales?.[y] ?? filas[0]?.[y] ?? 0;
    return (
      <div role="img" aria-label={`${etiquetaY ?? 'Dato'}: ${fmt(valor)}`} className="rounded border border-line p-3">
        <p className="text-xs text-content-3">{etiquetaY ?? 'Dato'}</p>
        <p className="text-3xl font-bold tabular-nums text-content-1">{fmt(valor)}</p>
      </div>
    );
  }
  const datos = filas.slice(0, 40).map((f) => ({ nombre: String(f[x ?? ''] ?? ''), valor: Number(f[y]) || 0 }));
  if (datos.length === 0) return <p className="text-xs text-content-3">No hay datos para la gráfica.</p>;
  return (
    <div role="img" aria-label={`Gráfica de ${etiquetaY ?? 'datos'}`} style={{ height: alto, color: 'rgb(var(--accent))' }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {tipo === 'barras' ? (
          <BarChart data={datos}><CartesianGrid strokeOpacity={0.2} vertical={false} /><XAxis dataKey="nombre" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 11 }} width={60} tickFormatter={fmt} /><Tooltip formatter={(v) => fmt(v)} /><Bar dataKey="valor" name={etiquetaY} fill="currentColor" radius={[3, 3, 0, 0]} /></BarChart>
        ) : tipo === 'linea' ? (
          <LineChart data={datos}><CartesianGrid strokeOpacity={0.2} vertical={false} /><XAxis dataKey="nombre" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 11 }} width={60} tickFormatter={fmt} /><Tooltip formatter={(v) => fmt(v)} /><Line type="monotone" dataKey="valor" name={etiquetaY} stroke="currentColor" strokeWidth={2} dot={false} /></LineChart>
        ) : (
          <PieChart><Tooltip formatter={(v) => fmt(v)} /><Pie data={datos.slice(0, 12)} dataKey="valor" nameKey="nombre" outerRadius="80%" fill="currentColor" label={(e) => String(e.name)}>{datos.slice(0, 12).map((_, i) => <Cell key={i} fill="currentColor" fillOpacity={Math.max(0.25, 1 - i * 0.08)} />)}</Pie></PieChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
