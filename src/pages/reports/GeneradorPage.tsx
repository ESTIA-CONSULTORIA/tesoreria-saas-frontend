import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import LayoutAdaptable from '../../core/layout/LayoutAdaptable';
import { useEsMovil } from '../../core/hooks/useEsMovil';
import { useAlturaRestante } from '../../core/hooks/useAlturaRestante';
import { api } from '../../core/api/api';
import { useAuthStore } from '../../core/store/useAuthStore';
import { useConfirm } from '../../core/components/confirmContext';
import GraficaReporte from './GraficaReporte';
import { formatearCelda } from './reportesNegocioLogic';
import { armarDefinicion, columnasDeSalida, desarmarDefinicion, ETIQUETA_AGG, type Agregacion, type Definicion, type Fuente } from './generadorLogic';

interface Guardado { id: string; nombre: string; descripcion: string; definicion: Definicion; compartidoCon: string[]; fijado: boolean; programacion: { frecuencia: string; hora: number; diaSemana?: number; diaMes?: number; correos: string[] } | null; esMio: boolean }
interface Plantilla { clave: string; nombre: string; descripcion: string; definicion: Definicion }
interface Catalogo { fuentes: Fuente[]; periodos: Record<string, string>; agregaciones: Agregacion[]; plantillas: Plantilla[]; rolesCompartibles: string[] }
interface Salida { columnas: Array<{ clave: string; etiqueta: string; tipo: 'texto' | 'fecha' | 'numero' | 'dinero' | 'porcentaje' }>; filas: Array<Record<string, string | number | null>>; totales: Record<string, string | number | null> | null; truncado: boolean; periodo: { desde: string; hasta: string } | null }
interface Persona { id: string; name?: string; email: string }
interface Sucursal { id: string; name: string }

const campo = 'rounded border border-line bg-surface-1 px-2 py-1 text-sm text-content-1 max-md:min-h-[44px]';
const boton = 'rounded border border-line bg-surface-1 px-3 py-1 text-sm font-semibold text-content-1 disabled:opacity-60 max-md:min-h-[44px]';
const rotulo = 'mb-0.5 block text-xs text-content-3';
const FORMAS = [['EFECTIVO', 'Efectivo'], ['DEBITO', 'Débito'], ['CREDITO', 'Crédito'], ['TRANSFERENCIA', 'Transferencia'], ['CORTESIA', 'Cortesía']];
const mensaje = (e: unknown, d: string) => { const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message; return typeof m === 'string' && m ? m : d; };

// Generador de reportes: el cliente arma el suyo (fuente, columnas, filtros, agrupaciones, gráfica), lo guarda, lo comparte con roles, lo programa
// por correo, lo fija en su dashboard o se lo pide a la IA. Solo lectura: nunca se escribe SQL, todo sale de un catálogo cerrado.
export default function GeneradorPage() {
  const user = useAuthStore((s) => s.user);
  const confirmar = useConfirm();
  const [cat, setCat] = useState<Catalogo | null>(null);
  const [guardados, setGuardados] = useState<Guardado[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [idActual, setIdActual] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [fuente, setFuente] = useState('ventas');
  const [modo, setModo] = useState<'resumen' | 'detalle'>('resumen');
  const [separar, setSeparar] = useState<string[]>(['fecha']);
  const [calcular, setCalcular] = useState<Array<{ campo: string; agregacion: Agregacion }>>([{ campo: 'ventas', agregacion: 'suma' }]);
  const [detalle, setDetalle] = useState<string[]>([]);
  const [filtros, setFiltros] = useState<Definicion['filtros']>({ periodo: 'mes' });
  const [ordenCampo, setOrdenCampo] = useState('');
  const [ordenDir, setOrdenDir] = useState<'asc' | 'desc'>('desc');
  const [limite, setLimite] = useState(500);
  const [grafica, setGrafica] = useState<Definicion['grafica']>({ tipo: 'ninguna' });
  const [res, setRes] = useState<Salida | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [pregunta, setPregunta] = useState('');
  const [panel, setPanel] = useState<'' | 'compartir' | 'programar'>('');
  const [prog, setProg] = useState({ frecuencia: 'diaria', hora: 8, diaSemana: 1, diaMes: 1, correos: '' });
  const [refPagina, alturaPagina] = useAlturaRestante<HTMLDivElement>();
  const movil = useEsMovil();

  const f = useMemo(() => cat?.fuentes.find((x) => x.clave === fuente), [cat, fuente]);
  const dims = useMemo(() => (f?.campos ?? []).filter((c) => c.dim), [f]);
  const medidas = useMemo(() => (f?.campos ?? []).filter((c) => c.medida), [f]);
  const actual = guardados.find((g) => g.id === idActual) ?? null;

  const definicion = useMemo(() => armarDefinicion({ fuente, modo, separar, calcular, detalle, filtros, orden: ordenCampo ? { campo: ordenCampo, dir: ordenDir } : undefined, limite, grafica }), [fuente, modo, separar, calcular, detalle, filtros, ordenCampo, ordenDir, limite, grafica]);
  const salida = useMemo(() => columnasDeSalida(definicion, f), [definicion, f]);
  // Si al cambiar columnas o el modo la gráfica o el orden quedan apuntando a algo que ya no está en el reporte, se ajustan solos.
  useEffect(() => {
    const claves = salida.map((c) => c.clave);
    if (ordenCampo && !claves.includes(ordenCampo)) setOrdenCampo('');
    setGrafica((g) => {
      if (g.tipo === 'ninguna') return g;
      const x = g.x && claves.includes(g.x) ? g.x : claves[0];
      const y = g.y && claves.includes(g.y) ? g.y : claves[claves.length - 1];
      return x === g.x && y === g.y ? g : { ...g, x, y };
    });
  }, [salida, ordenCampo]);

  const cargarGuardados = useCallback(() => { api.get<Guardado[]>('/reports/generador').then((r) => setGuardados(r.data)).catch(() => setGuardados([])); }, []);
  useEffect(() => {
    api.get<Catalogo>('/reports/generador/catalogo').then((r) => setCat(r.data)).catch((e) => setMsg({ t: mensaje(e, 'No se pudo cargar el generador.'), ok: false }));
    cargarGuardados();
    api.get<Sucursal[]>('/branches').then((r) => setSucursales(Array.isArray(r.data) ? r.data : [])).catch(() => undefined);
    api.get<Persona[]>('/users').then((r) => setPersonas(Array.isArray(r.data) ? r.data : [])).catch(() => undefined);
  }, [cargarGuardados]);

  function cargar(d: Definicion, nombreNuevo: string, id: string | null) {
    const fu = cat?.fuentes.find((x) => x.clave === d.fuente);
    const v = desarmarDefinicion(d, fu);
    setFuente(d.fuente); setModo(v.modo); setSeparar(v.separar); setCalcular(v.calcular); setDetalle(v.detalle);
    setFiltros(d.filtros); setOrdenCampo(d.orden?.campo ?? ''); setOrdenDir(d.orden?.dir ?? 'desc'); setLimite(d.limite); setGrafica(d.grafica);
    setNombre(nombreNuevo); setIdActual(id); setRes(null); setPanel('');
  }
  function cambiarFuente(clave: string) {
    const fu = cat?.fuentes.find((x) => x.clave === clave);
    setFuente(clave); setIdActual(null); setRes(null); setOrdenCampo(''); setGrafica({ tipo: 'ninguna' });
    setSeparar([]); setDetalle([]);
    setCalcular(fu?.campos.filter((c) => c.medida).slice(0, 1).map((c) => ({ campo: c.campo, agregacion: 'suma' as Agregacion })) ?? []);
    setFiltros({ periodo: 'mes' });
  }
  const alternar = (lista: string[], set: (l: string[]) => void, v: string) => set(lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);
  const alternarCalculo = (campoNombre: string) => setCalcular((l) => (l.some((c) => c.campo === campoNombre) ? l.filter((c) => c.campo !== campoNombre) : [...l, { campo: campoNombre, agregacion: 'suma' }]));

  async function ejecutar() {
    setOcupado(true); setMsg(null);
    try { setRes((await api.post<Salida>('/reports/generador/ejecutar', { definicion })).data); } catch (e) { setRes(null); setMsg({ t: mensaje(e, 'No se pudo generar el reporte.'), ok: false }); } finally { setOcupado(false); }
  }
  async function excel() {
    try {
      const r = await api.post('/reports/generador/exportar', { definicion, nombre: nombre || 'Reporte' }, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data); const a = document.createElement('a'); a.href = url; a.download = `${nombre || 'reporte'}.xlsx`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setMsg({ t: mensaje(e, 'No se pudo descargar el Excel.'), ok: false }); }
  }
  async function guardar(comoNuevo = false) {
    setOcupado(true); setMsg(null);
    try {
      const r = idActual && !comoNuevo ? await api.put<Guardado>(`/reports/generador/${idActual}`, { nombre, definicion }) : await api.post<Guardado>('/reports/generador', { nombre, definicion });
      setIdActual(r.data.id); cargarGuardados(); setMsg({ t: 'Reporte guardado.', ok: true });
    } catch (e) { setMsg({ t: mensaje(e, 'No se pudo guardar.'), ok: false }); } finally { setOcupado(false); }
  }
  async function accion(fn: () => Promise<unknown>, ok: string) { setOcupado(true); setMsg(null); try { await fn(); cargarGuardados(); setMsg({ t: ok, ok: true }); } catch (e) { setMsg({ t: mensaje(e, 'No se pudo completar.'), ok: false }); } finally { setOcupado(false); } }
  async function borrar(g: Guardado) {
    if (!(await confirmar({ titulo: 'Borrar reporte', mensaje: `¿Borrar «${g.nombre}»?`, consecuencia: 'Dejará de verse para quienes lo tenían compartido.', textoConfirmar: 'Borrar', destructiva: true }))) return;
    await accion(async () => { await api.delete(`/reports/generador/${g.id}`); if (idActual === g.id) setIdActual(null); }, 'Reporte borrado.');
  }
  async function preguntarIA() {
    setOcupado(true); setMsg(null);
    try {
      const r = (await api.post<{ titulo: string; definicion: Definicion }>('/reports/generador/asistente', { pregunta })).data;
      cargar(r.definicion, r.titulo || 'Reporte propuesto', null);
      setMsg({ t: 'Esto es lo que entendí. Revísalo, genera el reporte y guárdalo si te sirve.', ok: true });
    } catch (e) { setMsg({ t: mensaje(e, 'No se pudo armar el reporte.'), ok: false }); } finally { setOcupado(false); }
  }
  function abrirProgramar() {
    const p = actual?.programacion;
    setProg({ frecuencia: p?.frecuencia ?? 'diaria', hora: p?.hora ?? 8, diaSemana: p?.diaSemana ?? 1, diaMes: p?.diaMes ?? 1, correos: (p?.correos ?? []).join('\n') });
    setPanel('programar');
  }

  if (!cat) return <LayoutAdaptable titulo="Generador de reportes"><p className="p-6 text-content-3">{msg?.t ?? 'Cargando…'}</p></LayoutAdaptable>;
  const puedeCambiar = !!actual && (actual.esMio || ['ADMIN', 'SOPORTE'].includes(user?.roleCode ?? ''));

  return (
    <LayoutAdaptable titulo="Generador de reportes">
      <style>{'@media print { body * { visibility: hidden } #reporte-generado, #reporte-generado * { visibility: visible } #reporte-generado { position: absolute; left: 0; top: 0; width: 100% } .no-imprimir { display: none } }'}</style>
      <div ref={refPagina} className={`mx-auto grid w-full max-w-[1366px] gap-3 px-4 py-2 text-content-1 lg:grid-cols-[260px_1fr] ${movil ? '' : 'overflow-hidden'}`} style={movil ? undefined : { height: alturaPagina ?? 'calc(100vh - 92px)' }}>
        <aside className={`no-imprimir min-h-0 rounded border border-line p-2 ${movil ? 'max-h-60 overflow-auto' : 'overflow-auto'}`} aria-label="Mis reportes y plantillas">
          <div className="mb-1 flex items-baseline justify-between"><h1 className="text-base font-bold">Generador</h1><Link to="/reports/negocio" className="inline-flex items-center text-xs text-content-3 underline max-md:min-h-[44px]">Reportes listos</Link></div>
          <h2 className="mt-1 text-xs font-semibold text-content-3">Mis reportes</h2>
          {guardados.length === 0 ? <p className="text-xs text-content-3">Todavía no guardas ninguno.</p> : (
            <ul className="space-y-1">
              {guardados.map((g) => (
                <li key={g.id} className={`rounded border px-2 py-1 text-sm ${g.id === idActual ? 'border-accent' : 'border-line'}`}>
                  <button type="button" className="block w-full text-left font-semibold max-md:min-h-[44px]" onClick={() => { cargar(g.definicion, g.nombre, g.id); }}>{g.nombre}</button>
                  <span className="text-xs text-content-3">{g.fijado ? 'En el dashboard · ' : ''}{g.compartidoCon.length ? `Compartido: ${g.compartidoCon.join(', ')}` : g.esMio ? 'Solo tuyo' : 'Compartido contigo'}{g.programacion ? ' · Programado' : ''}</span>
                </li>
              ))}
            </ul>
          )}
          <h2 className="mt-3 text-xs font-semibold text-content-3">Plantillas (se copian y se editan)</h2>
          <ul className="space-y-1">
            {cat.plantillas.map((p) => <li key={p.clave}><button type="button" className="w-full rounded border border-line px-2 py-1 text-left text-sm max-md:min-h-[44px]" onClick={() => cargar(p.definicion, p.nombre, null)} title={p.descripcion}>{p.nombre}</button></li>)}
          </ul>
        </aside>

        <section className={`flex min-h-0 flex-col gap-2 ${movil ? 'min-w-0' : 'overflow-auto'}`} aria-label="Constructor de reportes">
          <form className="no-imprimir grid gap-2 rounded border border-line p-2" onSubmit={(e) => { e.preventDefault(); void ejecutar(); }}>
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-[14rem] flex-1 text-xs text-content-3">Pídelo con tus palabras (IA)
                <input className={`${campo} mt-1 block w-full`} value={pregunta} maxLength={400} onChange={(e) => setPregunta(e.target.value)} placeholder="Quiero ventas por mesero de la semana pasada con propinas" />
              </label>
              <button type="button" className={boton} disabled={ocupado || pregunta.trim().length < 5} onClick={() => void preguntarIA()}>Proponer reporte</button>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs text-content-3">Nombre<input className={`${campo} mt-1 block w-52`} value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Mi reporte" /></label>
              <label className="text-xs text-content-3">Datos de
                <select className={`${campo} mt-1 block`} value={fuente} onChange={(e) => cambiarFuente(e.target.value)}>
                  {cat.fuentes.map((x) => <option key={x.clave} value={x.clave} disabled={!x.disponible}>{x.nombre}{x.disponible ? '' : ' (aún no existe)'}</option>)}
                </select>
              </label>
              <fieldset className="flex items-center gap-3 pb-1 text-sm"><legend className="sr-only">Cómo mostrarlo</legend>
                <label><input type="radio" name="modo" checked={modo === 'resumen'} onChange={() => setModo('resumen')} /> Resumen</label>
                <label><input type="radio" name="modo" checked={modo === 'detalle'} onChange={() => setModo('detalle')} /> Detalle</label>
              </fieldset>
              {f?.conPeriodo ? (
                <label className="text-xs text-content-3">Periodo
                  <select className={`${campo} mt-1 block`} value={filtros.periodo} onChange={(e) => setFiltros({ ...filtros, periodo: e.target.value })}>
                    {Object.entries(cat.periodos).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              ) : <p className="pb-1 text-xs text-content-3">Datos de hoy (no depende del periodo)</p>}
              {f?.conPeriodo && filtros.periodo === 'personalizado' ? (<>
                <label className="text-xs text-content-3">Desde<input type="date" className={`${campo} mt-1 block`} value={filtros.desde ?? ''} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} /></label>
                <label className="text-xs text-content-3">Hasta<input type="date" className={`${campo} mt-1 block`} value={filtros.hasta ?? ''} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} /></label>
              </>) : null}
              {f?.filtros.includes('sucursal') && sucursales.length > 1 ? (
                <label className="text-xs text-content-3">Sucursal<select className={`${campo} mt-1 block`} value={filtros.sucursalId ?? ''} onChange={(e) => setFiltros({ ...filtros, sucursalId: e.target.value })}><option value="">Todas</option>{sucursales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
              ) : null}
              {f?.filtros.includes('usuario') ? (
                <label className="text-xs text-content-3">Mesero o cajera<select className={`${campo} mt-1 block`} value={filtros.usuarioId ?? ''} onChange={(e) => setFiltros({ ...filtros, usuarioId: e.target.value })}><option value="">Todos</option>{personas.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}</select></label>
              ) : null}
              {f?.filtros.includes('formaPago') ? (
                <label className="text-xs text-content-3">Forma de pago<select className={`${campo} mt-1 block`} value={filtros.formaPago ?? ''} onChange={(e) => setFiltros({ ...filtros, formaPago: e.target.value })}><option value="">Todas</option>{FORMAS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              ) : null}
            </div>

            {modo === 'resumen' ? (
              <div className="grid gap-2 md:grid-cols-2">
                <fieldset><legend className={rotulo}>Separar por (agrupar)</legend>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">{dims.map((c) => <label key={c.campo} className="text-sm"><input type="checkbox" checked={separar.includes(c.campo)} onChange={() => alternar(separar, setSeparar, c.campo)} /> {c.etiqueta}</label>)}</div>
                </fieldset>
                <fieldset><legend className={rotulo}>Calcular</legend>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {medidas.map((c) => {
                      const cal = calcular.find((x) => x.campo === c.campo);
                      return (
                        <span key={c.campo} className="text-sm">
                          <label><input type="checkbox" checked={!!cal} onChange={() => alternarCalculo(c.campo)} /> {c.etiqueta}</label>
                          {cal ? <select aria-label={`Cómo calcular ${c.etiqueta}`} className="ml-1 rounded border border-line bg-surface-1 text-xs max-md:min-h-[44px]" value={cal.agregacion} onChange={(e) => setCalcular(calcular.map((x) => (x.campo === c.campo ? { ...x, agregacion: e.target.value as Agregacion } : x)))}>{cat.agregaciones.map((a) => <option key={a} value={a}>{ETIQUETA_AGG[a]}</option>)}</select> : null}
                        </span>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            ) : (
              <fieldset><legend className={rotulo}>Columnas (una fila por registro)</legend>
                <div className="flex flex-wrap gap-x-3 gap-y-1">{(f?.campos ?? []).map((c) => <label key={c.campo} className="text-sm"><input type="checkbox" checked={detalle.includes(c.campo)} onChange={() => alternar(detalle, setDetalle, c.campo)} /> {c.etiqueta}</label>)}</div>
              </fieldset>
            )}

            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs text-content-3">Ordenar por<select className={`${campo} mt-1 block`} value={ordenCampo} onChange={(e) => setOrdenCampo(e.target.value)}><option value="">Como salga</option>{salida.map((c) => <option key={c.clave} value={c.clave}>{c.etiqueta}</option>)}</select></label>
              <label className="text-xs text-content-3">Sentido<select className={`${campo} mt-1 block`} value={ordenDir} onChange={(e) => setOrdenDir(e.target.value as 'asc' | 'desc')}><option value="desc">Mayor a menor</option><option value="asc">Menor a mayor</option></select></label>
              <label className="text-xs text-content-3">Filas máximo<input type="number" min={1} max={2000} className={`${campo} mt-1 block w-24`} value={limite} onChange={(e) => setLimite(Number(e.target.value))} /></label>
              <label className="text-xs text-content-3">Gráfica
                <select className={`${campo} mt-1 block`} value={grafica.tipo} onChange={(e) => setGrafica({ tipo: e.target.value as Definicion['grafica']['tipo'], x: grafica.x ?? salida[0]?.clave, y: grafica.y ?? salida[salida.length - 1]?.clave })}>
                  <option value="ninguna">Sin gráfica</option><option value="barras">Barras</option><option value="linea">Línea</option><option value="pastel">Pastel</option><option value="kpi">Tarjeta con un número</option>
                </select>
              </label>
              {grafica.tipo !== 'ninguna' && grafica.tipo !== 'kpi' ? <label className="text-xs text-content-3">Eje<select className={`${campo} mt-1 block`} value={grafica.x ?? ''} onChange={(e) => setGrafica({ ...grafica, x: e.target.value })}>{salida.map((c) => <option key={c.clave} value={c.clave}>{c.etiqueta}</option>)}</select></label> : null}
              {grafica.tipo !== 'ninguna' ? <label className="text-xs text-content-3">Valor<select className={`${campo} mt-1 block`} value={grafica.y ?? ''} onChange={(e) => setGrafica({ ...grafica, y: e.target.value })}>{salida.map((c) => <option key={c.clave} value={c.clave}>{c.etiqueta}</option>)}</select></label> : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="submit" className={boton} disabled={ocupado}>{ocupado ? 'Trabajando…' : 'Generar'}</button>
              <button type="button" className={boton} disabled={ocupado || nombre.trim().length < 3} onClick={() => void guardar()}>{idActual ? 'Guardar cambios' : 'Guardar'}</button>
              {idActual ? <button type="button" className={boton} disabled={ocupado || nombre.trim().length < 3} onClick={() => void guardar(true)}>Guardar como nuevo</button> : null}
              <button type="button" className={boton} disabled={!res} onClick={() => void excel()}>Excel</button>
              <button type="button" className={boton} disabled={!res} onClick={() => window.print()}>Imprimir / PDF</button>
              {actual ? <>
                <button type="button" className={boton} disabled={ocupado} onClick={() => void accion(() => api.post(`/reports/generador/${actual.id}/duplicar`), 'Copia creada.')}>Duplicar</button>
                <button type="button" className={boton} disabled={ocupado} onClick={() => void accion(() => api.put(`/reports/generador/${actual.id}/fijar`, { fijado: !actual.fijado }), actual.fijado ? 'Quitado del dashboard.' : 'Fijado en el dashboard.')}>{actual.fijado ? 'Quitar del dashboard' : 'Fijar en el dashboard'}</button>
                {puedeCambiar ? <>
                  <button type="button" className={boton} onClick={() => setPanel(panel === 'compartir' ? '' : 'compartir')}>Compartir</button>
                  <button type="button" className={boton} onClick={abrirProgramar}>Programar envío</button>
                  <button type="button" className={boton} disabled={ocupado} onClick={() => void borrar(actual)}>Borrar</button>
                </> : null}
              </> : null}
            </div>

            {panel === 'compartir' && actual ? (
              <fieldset className="flex flex-wrap items-center gap-3 rounded border border-line p-2"><legend className={rotulo}>Quién más puede ver este reporte</legend>
                {cat.rolesCompartibles.map((r) => <label key={r} className="text-sm"><input type="checkbox" checked={actual.compartidoCon.includes(r)} onChange={(e) => void accion(() => api.put(`/reports/generador/${actual.id}/compartir`, { roles: e.target.checked ? [...actual.compartidoCon, r] : actual.compartidoCon.filter((x) => x !== r) }), 'Compartido actualizado.')} /> {r === 'ADMIN' ? 'Administradores' : r === 'GERENTE' ? 'Gerentes' : 'Contadores'}</label>)}
                <span className="text-xs text-content-3">La caja nunca ve reportes.</span>
              </fieldset>
            ) : null}
            {panel === 'programar' && actual ? (
              <div className="grid gap-2 rounded border border-line p-2 md:grid-cols-4">
                <label className="text-xs text-content-3">Frecuencia<select className={`${campo} mt-1 block w-full`} value={prog.frecuencia} onChange={(e) => setProg({ ...prog, frecuencia: e.target.value })}><option value="diaria">Diaria</option><option value="semanal">Semanal</option><option value="mensual">Mensual</option></select></label>
                <label className="text-xs text-content-3">Hora (0 a 23)<input type="number" min={0} max={23} className={`${campo} mt-1 block w-full`} value={prog.hora} onChange={(e) => setProg({ ...prog, hora: Number(e.target.value) })} /></label>
                {prog.frecuencia === 'semanal' ? <label className="text-xs text-content-3">Día<select className={`${campo} mt-1 block w-full`} value={prog.diaSemana} onChange={(e) => setProg({ ...prog, diaSemana: Number(e.target.value) })}>{['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label> : null}
                {prog.frecuencia === 'mensual' ? <label className="text-xs text-content-3">Día del mes (1 a 28)<input type="number" min={1} max={28} className={`${campo} mt-1 block w-full`} value={prog.diaMes} onChange={(e) => setProg({ ...prog, diaMes: Number(e.target.value) })} /></label> : null}
                <label className="text-xs text-content-3 md:col-span-2">Correos (uno por línea)<textarea className={`${campo} mt-1 block w-full`} rows={2} value={prog.correos} onChange={(e) => setProg({ ...prog, correos: e.target.value })} /></label>
                <div className="flex items-end gap-2">
                  <button type="button" className={boton} disabled={ocupado} onClick={() => void accion(() => api.put(`/reports/generador/${actual.id}/programar`, { programacion: { frecuencia: prog.frecuencia, hora: prog.hora, ...(prog.frecuencia === 'semanal' ? { diaSemana: prog.diaSemana } : {}), ...(prog.frecuencia === 'mensual' ? { diaMes: prog.diaMes } : {}), correos: prog.correos.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean) } }), 'Envío programado.')}>Guardar envío</button>
                  {actual.programacion ? <button type="button" className={boton} disabled={ocupado} onClick={() => void accion(() => api.put(`/reports/generador/${actual.id}/programar`, { programacion: null }), 'Envío cancelado.')}>Cancelar envío</button> : null}
                </div>
              </div>
            ) : null}
          </form>

          {msg ? <p role={msg.ok ? 'status' : 'alert'} className={`no-imprimir text-sm ${msg.ok ? '!text-ok' : '!text-danger'}`}>{msg.t}</p> : null}

          <div id="reporte-generado" className="min-h-0" aria-live="polite">
            {res ? (
              <>
                <h2 className="text-base font-semibold">{nombre || 'Reporte'}</h2>
                <p className="mb-1 text-xs text-content-3">{res.periodo ? `Del ${res.periodo.desde} al ${res.periodo.hasta}` : 'Datos de hoy'}{res.truncado ? ` · solo las primeras ${limite} filas` : ''}</p>
                <GraficaReporte grafica={grafica} filas={res.filas} totales={res.totales} etiquetaY={res.columnas.find((c) => c.clave === grafica.y)?.etiqueta} />
                {res.filas.length === 0 ? <p className="py-3 text-sm text-content-3">No hay datos con esos filtros.</p> : (
                  <div className="overflow-auto">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">{nombre || 'Reporte'}</caption>
                      <thead className="text-xs text-content-3"><tr>{res.columnas.map((c) => <th key={c.clave} scope="col" className={`px-2 py-1 ${c.tipo === 'texto' || c.tipo === 'fecha' ? '' : 'text-right'}`}>{c.etiqueta}</th>)}</tr></thead>
                      <tbody>{res.filas.map((fila, i) => <tr key={i} className="border-t border-line">{res.columnas.map((c) => <td key={c.clave} className={`px-2 py-1 ${c.tipo === 'texto' || c.tipo === 'fecha' ? '' : 'text-right tabular-nums'}`}>{formatearCelda(fila[c.clave], c.tipo === 'fecha' ? 'texto' : c.tipo)}</td>)}</tr>)}</tbody>
                      {res.totales ? <tfoot><tr className="border-t-2 border-line font-semibold">{res.columnas.map((c) => <td key={c.clave} className={`px-2 py-1 ${c.tipo === 'texto' || c.tipo === 'fecha' ? '' : 'text-right tabular-nums'}`}>{formatearCelda(res.totales![c.clave], c.tipo === 'fecha' ? 'texto' : c.tipo)}</td>)}</tr></tfoot> : null}
                    </table>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </section>
      </div>
    </LayoutAdaptable>
  );
}
