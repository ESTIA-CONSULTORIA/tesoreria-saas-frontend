import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import { useAlturaRestante } from '../../core/hooks/useAlturaRestante';
import { api } from '../../core/api/api';
import { alternarFavorito, anotarUso, armarTarjetas, buscar, CATEGORIAS, destacados, ultimaVez, type Categoria, type Tarjeta } from './centroLogic';
import { boton, botonPrincipal, campo, descargar, EncabezadoReportes, enlace, mensajeDe, useUsoReportes } from './marcoReportes';
import { hoyYmd, restarDias } from './reportesNegocioLogic';

interface DeNegocio { clave: string; titulo: string; descripcion: string }
interface Plantilla { clave: string; nombre: string; descripcion: string; definicion: unknown }
interface Guardado { id: string; nombre: string; descripcion: string; definicion: unknown; fijado: boolean; esMio: boolean }
interface Anterior { id: string; nombre: string }

const lista = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
const ICONOS: Record<Categoria, string> = {
  Ventas: 'M4 20V10m6 10V4m6 16v-7m4 7H2', Caja: 'M3 7h18v12H3zM3 11h18M7 15h4', Propinas: 'M12 3v18M16 7c-1-2-8-2-8 2s8 2 8 6-7 4-8 2',
  'Costos e inventario': 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8', 'Compras y gastos': 'M4 4h2l2 12h10l2-8H7M9 20h.01M17 20h.01',
  Personal: 'M16 19c0-3-2-5-6-5s-6 2-6 5M10 11a3 3 0 100-6 3 3 0 000 6M20 19c0-2-1-4-3-4', 'Mis reportes': 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', Finanzas: 'M3 10l9-6 9 6M5 10v8m5-8v8m4-8v8m5-8v8M3 20h18',
};
const Icono = ({ categoria }: { categoria: Categoria }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-accent"><path d={ICONOS[categoria]} /></svg>
);

// Centro de reportes: una sola puerta. Buscador, «Crear reporte», la IA en una línea, favoritos y fijados, y las tarjetas por categoría.
export default function CentroReportesPage() {
  const navegar = useNavigate();
  const movil = useEsMovil();
  const [refPagina, alturaPagina] = useAlturaRestante<HTMLDivElement>();
  const [params, setParams] = useSearchParams();
  const [uso, cambiarUso] = useUsoReportes();
  const [negocio, setNegocio] = useState<DeNegocio[]>([]);
  const [plantillas, setPlantillas] = useState<Plantilla[]>([]);
  const [guardados, setGuardados] = useState<Guardado[]>([]);
  const [anteriores, setAnteriores] = useState<Anterior[]>([]);
  const [cargando, setCargando] = useState(true);
  const [texto, setTexto] = useState('');
  const [pregunta, setPregunta] = useState('');
  const [ia, setIa] = useState<{ activa: boolean; mensaje: string | null } | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const rejilla = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const pedir = (url: string) => api.get(url).then((r) => r.data as unknown);
    void Promise.allSettled([pedir('/reports/negocio/catalogo'), pedir('/reports/generador/catalogo'), pedir('/reports/generador'), pedir('/reports/builder/plantillas')]).then(([n, g, mios, viejos]) => {
      if (n.status === 'fulfilled') setNegocio(lista<DeNegocio>(n.value));
      if (g.status === 'fulfilled') setPlantillas(lista<Plantilla>((g.value as { plantillas?: unknown })?.plantillas));
      if (mios.status === 'fulfilled') setGuardados(lista<Guardado>(mios.value));
      if (viejos.status === 'fulfilled') setAnteriores(lista<Anterior>(viejos.value));
      if (n.status === 'rejected') setError(mensajeDe(n.reason, 'No se pudo cargar la lista de reportes.'));
      setCargando(false);
    });
    api.get('/reports/builder/ia').then((r) => setIa(r.data)).catch(() => setIa(null));
  }, []);

  // Las vistas financieras no se abren en el celular.
  const tarjetas = useMemo(() => armarTarjetas({ negocio, plantillas, guardados, anteriores, conFinanzas: !movil }), [negocio, plantillas, guardados, anteriores, movil]);
  const categorias = CATEGORIAS.filter((c) => c !== 'Finanzas' || !movil);
  const categoria = categorias.find((c) => c === params.get('c')) ?? 'Ventas';
  const encontradas = useMemo(() => buscar(tarjetas, texto), [tarjetas, texto]);
  const visibles = texto.trim() ? encontradas : tarjetas.filter((t) => t.categoria === categoria);
  const arriba = destacados(tarjetas, uso).slice(0, movil ? 4 : 6);

  const esFavorito = (t: Tarjeta) => (t.origen === 'guardado' ? !!t.fijado : uso.favoritos.includes(t.id));
  async function estrella(t: Tarjeta) {
    setError('');
    if (t.origen !== 'guardado') { cambiarUso((u) => alternarFavorito(u, t.id)); return; }
    try {
      await api.put(`/reports/generador/${t.clave}/fijar`, { fijado: !t.fijado });
      setGuardados((l) => l.map((g) => (g.id === t.clave ? { ...g, fijado: !t.fijado } : g)));
    } catch (e) { setError(mensajeDe(e, 'No se pudo fijar el reporte.')); }
  }

  const conExcel = (t: Tarjeta) => t.origen === 'negocio' || t.origen === 'plantilla' || t.origen === 'guardado';
  async function excel(t: Tarjeta) {
    setError(''); setOcupado(true);
    try {
      if (t.origen === 'negocio') {
        const hasta = hoyYmd(); const desde = restarDias(hasta, 29); // los mismos 30 días que abre la pantalla
        descargar((await api.get(`/reports/negocio/${t.clave}.xlsx`, { params: { desde, hasta }, responseType: 'blob' })).data, `${t.clave}-${desde}-a-${hasta}.xlsx`);
      } else {
        const definicion = t.origen === 'plantilla' ? plantillas.find((p) => p.clave === t.clave)?.definicion : guardados.find((g) => g.id === t.clave)?.definicion;
        descargar((await api.post('/reports/generador/exportar', { definicion, nombre: t.nombre }, { responseType: 'blob' })).data, `${t.nombre}.xlsx`);
      }
      cambiarUso((u) => anotarUso(u, t.id));
    } catch { setError(`No se pudo descargar «${t.nombre}».`); } finally { setOcupado(false); }
  }

  async function preguntar(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setOcupado(true);
    try {
      const propuesta = (await api.post('/reports/generador/asistente', { pregunta })).data;
      navegar('/reports/generador', { state: { propuesta } });
    } catch (err) { setError(mensajeDe(err, 'No se pudo armar el reporte.')); } finally { setOcupado(false); }
  }

  return (
    <LayoutAdaptable titulo="Reportes">
      <div ref={refPagina} className={`mx-auto flex w-full max-w-[1366px] flex-col gap-2 px-4 py-2 text-content-1 ${movil ? '' : 'overflow-hidden'}`} style={movil ? undefined : { height: alturaPagina ?? 'calc(100vh - 92px)' }}>
        <EncabezadoReportes titulo="Reportes" centro={false}>
          <Link to="/dashboard/mis-reportes" className={enlace}>Tablero de fijados</Link>
        </EncabezadoReportes>

        <div className="flex flex-wrap items-center gap-2">
          <form role="search" className="min-w-[13rem] flex-1" onSubmit={(e) => { e.preventDefault(); if (texto.trim() && encontradas[0]) navegar(encontradas[0].abrir); }}>
            <input type="search" autoFocus={!movil} className={`${campo} block w-full`} aria-label="Buscar un reporte" placeholder="Busca un reporte… (Enter abre el primero)" value={texto} onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); rejilla.current?.querySelector<HTMLAnchorElement>('a')?.focus(); } }} />
          </form>
          <Link to="/reports/generador?nuevo=1" className={`${botonPrincipal} inline-flex items-center`}>Crear reporte</Link>
          <form className="flex min-w-[16rem] flex-[1.4] items-center gap-2" onSubmit={preguntar} aria-label="Pedir un reporte a la IA">
            <input className={`${campo} min-w-0 flex-1`} aria-label="Pídele un reporte a la IA" placeholder="Pídele un reporte a la IA…" maxLength={400} value={pregunta} onChange={(e) => setPregunta(e.target.value)} />
            <button type="submit" className={boton} disabled={ocupado || ia?.activa === false || pregunta.trim().length < 5}>Pedir</button>
          </form>
        </div>
        {ia && !ia.activa ? <p className="text-xs text-content-2">{ia.mensaje}</p> : null}
        {error ? <p role="alert" className="text-sm !text-danger">{error}</p> : null}

        <section aria-label="Favoritos y fijados" className="flex flex-wrap items-center gap-2">
          <h2 className="text-xs font-semibold text-content-2">Favoritos y fijados</h2>
          {arriba.length === 0 ? <p className="text-xs text-content-2">Marca ★ en una tarjeta y aparecerá aquí.</p> : arriba.map((t) => (
            <Link key={t.id} to={t.abrir} className="inline-flex max-w-[15rem] items-center gap-2 rounded-full border border-line bg-surface-1 px-3 py-1 text-sm hover:border-accent max-md:min-h-[44px]">
              <span className="truncate font-semibold">{t.nombre}</span><span className="shrink-0 text-xs text-content-2">{ultimaVez(uso, t.id)}</span>
            </Link>
          ))}
        </section>

        <div className={`grid min-h-0 flex-1 gap-3 ${movil ? '' : 'grid-cols-[190px_minmax(0,1fr)]'}`}>
          <nav aria-label="Categorías" className={`sin-barra ${movil ? 'flex flex-wrap gap-2' : 'min-h-0 space-y-1 overflow-y-auto'}`}>
            {categorias.map((c) => {
              const activa = !texto.trim() && c === categoria;
              return (
                <button key={c} type="button" aria-current={activa ? 'true' : undefined} onClick={() => { setTexto(''); setParams({ c }, { replace: true }); }}
                  className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-left text-sm max-md:min-h-[44px] md:w-full ${activa ? 'border-accent bg-surface-2 font-semibold' : 'border-transparent hover:border-line max-md:border-line'}`}>
                  <span>{c}</span><span className="text-xs text-content-2">{tarjetas.filter((t) => t.categoria === c).length}</span>
                </button>
              );
            })}
          </nav>

          <section aria-label={texto.trim() ? 'Resultados de la búsqueda' : categoria} className={`sin-barra min-w-0 ${movil ? '' : 'min-h-0 overflow-y-auto'}`}>
            {visibles.length === 0 ? (
              <p className="py-3 text-sm text-content-2">{cargando ? 'Cargando…' : texto.trim() ? 'Ningún reporte coincide. Prueba con otra palabra o crea el tuyo.' : categoria === 'Mis reportes' ? 'Todavía no guardas ninguno. Usa «Crear reporte».' : 'No hay reportes en esta categoría.'}</p>
            ) : (
              <ul ref={rejilla} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibles.map((t) => (
                  <li key={t.id} className="flex flex-col rounded-lg border border-line bg-surface-1 p-2">
                    <div className="flex items-start gap-2">
                      <Icono categoria={t.categoria} />
                      <h3 className="line-clamp-2 flex-1 text-sm font-semibold leading-snug">{t.nombre}</h3>
                    </div>
                    <p className="mt-0.5 line-clamp-1 flex-1 text-xs text-content-2" title={t.descripcion}>{t.origen === 'plantilla' ? 'Editable · ' : ''}{t.descripcion}</p>
                    <div className="mt-1 flex items-center gap-1">
                      <Link to={t.abrir} className={`${boton} inline-flex items-center`} aria-label={`Abrir ${t.nombre}`}>Abrir</Link>
                      {conExcel(t) ? <button type="button" className={boton} disabled={ocupado} onClick={() => void excel(t)} aria-label={`Excel de ${t.nombre}`}>Excel</button> : null}
                      <button type="button" aria-pressed={esFavorito(t)} aria-label={`${esFavorito(t) ? 'Quitar de' : 'Fijar en'} favoritos: ${t.nombre}`} onClick={() => void estrella(t)}
                        className={`ml-auto min-w-[36px] rounded px-2 py-1 text-base leading-none max-md:min-h-[44px] max-md:min-w-[44px] ${esFavorito(t) ? 'text-accent' : 'text-content-2'}`}>{esFavorito(t) ? '★' : '☆'}</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </LayoutAdaptable>
  );
}
