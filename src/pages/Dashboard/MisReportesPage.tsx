import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import { useAlturaRestante } from '../../core/hooks/useAlturaRestante';
import { Panel, Tablero } from '../../core/layout/relleno';
import { api } from '../../core/api/api';
import ReportesFijados from './ReportesFijados';
import { botonPrincipal, EncabezadoReportes, enlace } from '../reports/marcoReportes';

interface Definicion { clave: string; titulo: string; descripcion: string }

// Tablero del dueño: los reportes que fijó desde el generador, siempre al día, y al lado los del negocio a un clic.
export default function MisReportesPage() {
  const movil = useEsMovil();
  const [refPagina, alto] = useAlturaRestante<HTMLDivElement>();
  const [catalogo, setCatalogo] = useState<Definicion[]>([]);
  useEffect(() => { api.get<Definicion[]>('/reports/negocio/catalogo').then((r) => setCatalogo(Array.isArray(r.data) ? r.data : [])).catch(() => setCatalogo([])); }, []);
  return (
    <LayoutAdaptable titulo="Mis reportes fijados">
      <div ref={refPagina} className="mx-auto flex w-full max-w-[1366px] flex-col gap-2 px-4 py-2 text-content-1" style={movil ? undefined : { height: alto ?? 'calc(100vh - 92px)' }}>
        <EncabezadoReportes titulo="Mis reportes fijados">
          {movil ? null : <Link to="/dashboard" className={enlace}>Dashboard</Link>}
          <Link to="/reports/generador?nuevo=1" className={`${botonPrincipal} inline-flex items-center`}>Crear reporte</Link>
        </EncabezadoReportes>
        <Tablero lateral={catalogo.length === 0 ? undefined : (
          <Panel titulo="Reportes del negocio" crece>
            {catalogo.map((c) => <Link key={c.clave} to={`/reports/negocio?r=${c.clave}`} className="block border-b border-line py-1.5 text-xs text-content-1 underline last:border-b-0 max-md:min-h-[44px]">{c.titulo}</Link>)}
          </Panel>
        )}>
          <Panel titulo="Fijados" crece>
            <div className="pt-2"><ReportesFijados /></div>
            <p className="text-xs text-content-2">Para ver aquí un reporte: ábrelo en el generador y pulsa «Fijar en el dashboard».</p>
          </Panel>
        </Tablero>
      </div>
    </LayoutAdaptable>
  );
}
