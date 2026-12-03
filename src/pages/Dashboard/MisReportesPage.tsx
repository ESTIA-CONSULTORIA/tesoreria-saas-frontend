import { Link } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import ReportesFijados from './ReportesFijados';
import { botonPrincipal, EncabezadoReportes, enlace } from '../reports/marcoReportes';

// Tablero del dueño: los reportes que fijó desde el generador, siempre al día.
export default function MisReportesPage() {
  const movil = useEsMovil();
  return (
    <LayoutAdaptable titulo="Mis reportes fijados">
      <div className="mx-auto w-full max-w-[1366px] px-4 py-2 text-content-1">
        <div className="mb-2">
          <EncabezadoReportes titulo="Mis reportes fijados">
            {movil ? null : <Link to="/dashboard" className={enlace}>Dashboard</Link>}
            <Link to="/reports/generador?nuevo=1" className={`${botonPrincipal} inline-flex items-center`}>Crear reporte</Link>
          </EncabezadoReportes>
        </div>
        <ReportesFijados />
        <p className="text-xs text-content-2">Para ver aquí un reporte: ábrelo en el generador y pulsa «Fijar en el dashboard».</p>
      </div>
    </LayoutAdaptable>
  );
}
