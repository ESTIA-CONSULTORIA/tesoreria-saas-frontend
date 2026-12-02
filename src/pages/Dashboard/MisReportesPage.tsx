import { Link } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import ReportesFijados from './ReportesFijados';

// Tablero del dueño: los reportes que fijó desde el generador, siempre al día.
export default function MisReportesPage() {
  return (
    <LayoutAdaptable titulo="Mis reportes fijados">
      <div className="mx-auto w-full max-w-[1366px] px-4 py-2 text-content-1">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h1 className="text-lg font-bold">Mis reportes fijados</h1>
          <span className="text-sm"><Link to="/reports/generador" className="underline">Generador de reportes</Link> · <Link to="/dashboard" className="underline">Dashboard</Link></span>
        </div>
        <ReportesFijados />
        <p className="text-xs text-content-3">Para ver aquí un reporte: ábrelo en el generador y pulsa «Fijar en el dashboard».</p>
      </div>
    </LayoutAdaptable>
  );
}
