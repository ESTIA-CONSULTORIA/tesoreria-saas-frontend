import { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../core/layout/MainLayout';
import { api } from '../../core/api/api';
import { useAuthStore } from '../../core/store/useAuthStore';
import { useConfirm } from '../../core/components/confirmContext';

type Tipo = 'categorias' | 'productos' | 'insumos' | 'proveedores';
const TIPOS: Array<{ clave: Tipo; etiqueta: string; ayuda: string }> = [
  { clave: 'productos', etiqueta: 'Productos del menú', ayuda: 'nombre, categoría, precio, estación (cocina o barra) e IVA. Las categorías que falten se crean solas.' },
  { clave: 'categorias', etiqueta: 'Categorías', ayuda: 'solo el nombre.' },
  { clave: 'insumos', etiqueta: 'Insumos (inventario)', ayuda: 'nombre, familia, unidad, costo y mínimo. Las familias que falten se crean solas.' },
  { clave: 'proveedores', etiqueta: 'Proveedores', ayuda: 'nombre, razón social, RFC, correo, teléfono y condiciones de pago.' },
];
interface Previa { tipo: Tipo; total: number; crear: number; omitir: number; errores: number; sinUsar: string[]; creaCategorias: string[]; creaFamilias: string[]; problemas: Array<{ fila: number; accion: string; nombre: string; detalle?: string }>; muestra: Array<{ fila: number; nombre: string }>; columnas: Array<{ encabezado: string; campo: string | null }> }
interface Lote { loteId: string; tipo: Tipo; fecha: string; por: string; resumen: { crear: number; omitir: number; errores: number }; revertido: boolean; reversa: { eliminados: number; desactivados: number; conservados: number } | null }
interface Sucursal { id: string; name: string }

const campo = 'rounded border border-line bg-surface-1 px-2 py-1 text-sm text-content-1';
const boton = 'rounded border border-line bg-surface-1 px-3 py-1 text-sm font-semibold text-content-1 disabled:opacity-60';
const mensaje = (e: unknown, d: string) => { const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message; return typeof m === 'string' && m ? m : d; };
const leerArchivo = (a: File) => new Promise<string>((ok, mal) => { const l = new FileReader(); l.onload = () => ok(String(l.result)); l.onerror = () => mal(new Error('No se pudo leer el archivo.')); l.readAsText(a, 'utf-8'); });

// Migrador de catálogos: sube un CSV (Excel → «Guardar como CSV»), mira qué se crearía, aplícalo y, si algo salió mal, revierte el lote.
export default function ImportadorPage() {
  const rol = useAuthStore((s) => s.user?.roleCode);
  const confirmar = useConfirm();
  const [tipo, setTipo] = useState<Tipo>('productos');
  const [csv, setCsv] = useState('');
  const [nombreArchivo, setNombreArchivo] = useState('');
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [sucursalId, setSucursalId] = useState('');
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargarLotes = useCallback(() => { api.get<Lote[]>('/importador/lotes').then((r) => setLotes(r.data)).catch(() => setLotes([])); }, []);
  useEffect(() => {
    cargarLotes();
    api.get<Sucursal[]>('/branches').then((r) => { const l = Array.isArray(r.data) ? r.data : []; setSucursales(l); if (l.length === 1) setSucursalId(l[0].id); }).catch(() => setSucursales([]));
  }, [cargarLotes]);

  const necesitaSucursal = tipo === 'productos' || tipo === 'categorias';
  const cuerpo = { csv, ...(sucursalId ? { sucursalId } : {}) };

  async function plantilla() {
    const r = await api.get(`/importador/plantilla/${tipo}`, { responseType: 'blob' });
    const url = URL.createObjectURL(r.data); const a = document.createElement('a'); a.href = url; a.download = `plantilla-${tipo}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const a = e.target.files?.[0]; setPrevia(null); setMsg(null);
    if (!a) return;
    if (!/\.(csv|txt)$/i.test(a.name)) { setMsg({ t: 'Guarda tu Excel como «CSV (delimitado por comas)» y vuelve a elegirlo.', ok: false }); return; }
    setNombreArchivo(a.name); setCsv(await leerArchivo(a));
  }
  async function verPrevia() {
    setOcupado(true); setMsg(null);
    try { setPrevia((await api.post<Previa>(`/importador/${tipo}/vista-previa`, cuerpo)).data); } catch (e) { setPrevia(null); setMsg({ t: mensaje(e, 'No se pudo revisar el archivo.'), ok: false }); } finally { setOcupado(false); }
  }
  async function aplicar() {
    setOcupado(true); setMsg(null);
    try {
      const r = (await api.post<{ crear: number; omitir: number; errores: number }>(`/importador/${tipo}/aplicar`, cuerpo)).data;
      setMsg({ t: `Listo: se crearon ${r.crear}. Omitidos: ${r.omitir}. Con error: ${r.errores}.`, ok: true }); setPrevia(null); setCsv(''); setNombreArchivo(''); cargarLotes();
    } catch (e) { setMsg({ t: mensaje(e, 'No se pudo importar.'), ok: false }); } finally { setOcupado(false); }
  }
  async function revertir(l: Lote) {
    if (!(await confirmar({ titulo: 'Revertir esta importación', mensaje: 'Se quitará lo que creó este lote.', consecuencia: 'Lo que ya se usó (vendido, en recetas o compras) solo se desactiva.', textoConfirmar: 'Revertir', destructiva: true }))) return;
    setOcupado(true); setMsg(null);
    try {
      const r = (await api.post<{ eliminados: number; desactivados: number; conservados: number }>(`/importador/lotes/${l.loteId}/revertir`)).data;
      setMsg({ t: `Lote revertido: ${r.eliminados} borrados, ${r.desactivados} desactivados por estar en uso, ${r.conservados} conservados.`, ok: true }); cargarLotes();
    } catch (e) { setMsg({ t: mensaje(e, 'No se pudo revertir.'), ok: false }); } finally { setOcupado(false); }
  }

  if (!['ADMIN', 'GERENTE', 'SOPORTE'].includes(rol ?? '')) return <MainLayout><p className="p-6 text-content-3">Tu rol no puede importar catálogos.</p></MainLayout>;
  const def = TIPOS.find((t) => t.clave === tipo)!;

  return (
    <MainLayout>
      <div className="mx-auto grid w-full max-w-[1366px] gap-3 px-4 py-2 text-content-1 lg:grid-cols-2">
        <section aria-label="Importar" className="rounded border border-line p-3">
          <h1 className="titulo-pagina text-lg font-bold">Importar catálogos</h1>
          <p className="mb-2 text-xs text-content-3">Trae tu menú, inventario y proveedores desde Excel o desde la exportación de tu sistema anterior (por ejemplo Soft Restaurant): guárdalo como CSV. Solo se agrega lo nuevo; lo que ya existe no se toca.</p>
          <div className="grid gap-2">
            <label className="text-xs text-content-3">¿Qué vas a importar?
              <select className={`${campo} mt-1 block w-full`} value={tipo} onChange={(e) => { setTipo(e.target.value as Tipo); setPrevia(null); setMsg(null); }}>
                {TIPOS.map((t) => <option key={t.clave} value={t.clave}>{t.etiqueta}</option>)}
              </select>
            </label>
            <p className="text-xs text-content-3">Columnas: {def.ayuda}</p>
            {necesitaSucursal && sucursales.length > 1 ? (
              <label className="text-xs text-content-3">Sucursal destino
                <select className={`${campo} mt-1 block w-full`} value={sucursalId} onChange={(e) => { setSucursalId(e.target.value); setPrevia(null); }}>
                  <option value="">Elegir…</option>
                  {sucursales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={boton} onClick={() => void plantilla()}>Descargar plantilla</button>
              <label className={`${boton} cursor-pointer`}>Elegir archivo CSV<input type="file" accept=".csv,.txt" className="sr-only" onChange={(e) => void elegir(e)} /></label>
              <span className="text-xs text-content-3">{nombreArchivo || 'Ningún archivo'}</span>
            </div>
            <div className="flex gap-2">
              <button type="button" className={boton} disabled={ocupado || !csv} onClick={() => void verPrevia()}>Revisar</button>
              <button type="button" className={boton} disabled={ocupado || !previa || previa.crear === 0} onClick={() => void aplicar()}>Importar {previa ? previa.crear : ''}</button>
            </div>
          </div>
          {msg ? <p role={msg.ok ? 'status' : 'alert'} className={`mt-2 text-sm ${msg.ok ? '!text-ok' : '!text-danger'}`}>{msg.t}</p> : null}
          {previa ? (
            <div className="mt-2 text-sm" aria-label="Vista previa">
              <p><strong>{previa.crear}</strong> se crearían · <strong>{previa.omitir}</strong> ya existen o se repiten · <strong className={previa.errores ? '!text-danger' : ''}>{previa.errores}</strong> con error · {previa.total} renglones.</p>
              {previa.creaCategorias.length ? <p className="text-xs text-content-3">Categorías nuevas: {previa.creaCategorias.join(', ')}</p> : null}
              {previa.creaFamilias.length ? <p className="text-xs text-content-3">Familias nuevas: {previa.creaFamilias.join(', ')}</p> : null}
              {previa.sinUsar.length ? <p className="text-xs text-content-3">Columnas que no se usan: {previa.sinUsar.join(', ')}</p> : null}
              {previa.problemas.length ? (
                <ul className="mt-1 max-h-40 overflow-auto text-xs">
                  {previa.problemas.map((p) => <li key={`${p.fila}-${p.accion}`} className={p.accion === 'error' ? '!text-danger' : 'text-content-3'}>Renglón {p.fila} · {p.nombre || '(sin nombre)'}: {p.detalle}</li>)}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>

        <section aria-label="Importaciones anteriores" className="rounded border border-line p-3">
          <h2 className="text-base font-semibold">Importaciones anteriores</h2>
          {lotes.length === 0 ? <p className="text-sm text-content-3">Todavía no has importado nada.</p> : (
            <table className="mt-1 w-full text-left text-sm">
              <thead className="text-xs text-content-3"><tr><th scope="col" className="py-1">Fecha</th><th scope="col">Qué</th><th scope="col" className="text-right">Creados</th><th scope="col">Estado</th></tr></thead>
              <tbody>
                {lotes.map((l) => (
                  <tr key={l.loteId} className="border-t border-line">
                    <td className="py-1">{new Date(l.fecha).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    <td>{TIPOS.find((t) => t.clave === l.tipo)?.etiqueta ?? l.tipo}</td>
                    <td className="text-right">{l.resumen?.crear ?? 0}</td>
                    <td>{l.revertido ? 'Revertido' : <button type="button" className="underline" disabled={ocupado} onClick={() => void revertir(l)}>Revertir</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </MainLayout>
  );
}
