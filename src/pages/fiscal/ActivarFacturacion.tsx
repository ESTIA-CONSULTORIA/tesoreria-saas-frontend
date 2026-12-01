import { useCallback, useEffect, useState } from 'react';
import { api } from '../../core/api/api';
import { mensajeErrorApi } from './fiscalLogic';
import CargarCertificado from './CargarCertificado';
import { Modal } from '../../core/components/Modal';

interface Requisito { clave: string; texto: string; cumple: boolean; ayuda?: string }
interface Estado { activo: boolean; ambiente: 'sandbox' | 'produccion'; alias: string; modo: string; conValidezFiscal: boolean; requisitos: Requisito[] }
interface Empresa { id: string; tradeName?: string; legalName?: string }

// «Activar facturación real» (ADMIN/SOPORTE). El servidor valida todo y bloquea si falta algo; aquí solo se muestra qué falta.
// Ni la llave ni la dirección del PAC pasan por esta pantalla: viven en las variables del servidor.
export default function ActivarFacturacion() {
  const [abierto, setAbierto] = useState(false);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresa, setEmpresa] = useState('');
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ambiente, setAmbiente] = useState<'sandbox' | 'produccion'>('sandbox');
  const [alias, setAlias] = useState('PRINCIPAL');
  const [requisitos, setRequisitos] = useState<Requisito[]>([]);
  const [entiendo, setEntiendo] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    api.get('/companies').then((r) => {
      const lista: Empresa[] = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
      setEmpresas(lista);
      setEmpresa((actual) => actual || lista[0]?.id || '');
    }).catch((e) => setMsg({ t: mensajeErrorApi(e, 'No se pudieron cargar las empresas.'), ok: false }));
  }, [abierto]);

  const aplicar = useCallback((e: Estado) => {
    setEstado(e); setAmbiente(e.ambiente); setAlias(e.alias); setRequisitos(e.requisitos); setEntiendo(false);
  }, []);

  useEffect(() => {
    if (!abierto || !empresa) return;
    setEstado(null); setMsg(null);
    api.get<Estado>(`/facturacion/activacion/${empresa}`).then((r) => aplicar(r.data)).catch((e) => setMsg({ t: mensajeErrorApi(e, 'No se pudo leer el estado.'), ok: false }));
  }, [abierto, empresa, aplicar]);

  async function accion(ruta: 'probar' | 'activar' | 'desactivar') {
    setOcupado(true); setMsg(null);
    try {
      const r = await api.post(`/facturacion/activacion/${empresa}/${ruta}`, ruta === 'desactivar' ? {} : { alias, ambiente });
      if (ruta === 'probar') {
        setRequisitos(r.data.requisitos);
        setMsg(r.data.listo ? { t: 'Todo listo: puedes activar.', ok: true } : { t: 'Todavía falta algo (marcado abajo).', ok: false });
      } else {
        aplicar(r.data);
        setMsg({ t: ruta === 'activar' ? 'Facturación activada.' : 'Se volvió al modo simulado.', ok: true });
      }
    } catch (e) { setMsg({ t: mensajeErrorApi(e, 'No se pudo completar.'), ok: false }); }
    finally { setOcupado(false); }
  }

  const listaParaActivar = !!empresa && (ambiente === 'sandbox' || entiendo);

  const boton = 'rounded border border-line bg-surface-1 px-3 py-1 text-sm font-semibold text-content-1 disabled:opacity-50';
  const campo = 'w-full rounded border border-line bg-surface-1 px-2 py-1 text-sm text-content-1';
  const rotulo = 'mb-0.5 block text-xs text-content-3';

  return (
    <>
      <button type="button" className={`${boton} shrink-0`} onClick={() => setAbierto(true)}>Activar facturación real</button>
      {abierto ? (
        <Modal
          title="Activar facturación real"
          size="lg"
          onClose={() => setAbierto(false)}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={boton} onClick={() => setAbierto(false)}>Cerrar</button>
              {estado?.activo ? <button type="button" disabled={ocupado} className={boton} onClick={() => void accion('desactivar')}>Volver a simulado</button> : null}
              <button type="button" disabled={ocupado || !empresa} className={boton} onClick={() => void accion('probar')}>Probar conexión</button>
              <button type="button" data-primary disabled={ocupado || !listaParaActivar} className={boton} onClick={() => void accion('activar')}>Activar</button>
            </div>
          }
        >
          <div className="flex flex-col gap-2 text-sm text-content-1">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label><span className={rotulo}>Empresa</span>
                <select className={campo} value={empresa} onChange={(e) => setEmpresa(e.target.value)}>
                  {empresas.map((x) => <option key={x.id} value={x.id}>{x.tradeName || x.legalName}</option>)}
                </select>
              </label>
              <label><span className={rotulo}>Ambiente</span>
                <select className={campo} value={ambiente} onChange={(e) => { setAmbiente(e.target.value as 'sandbox' | 'produccion'); setEntiendo(false); }}>
                  <option value="sandbox">Pruebas (sin validez fiscal)</option>
                  <option value="produccion">Producción (con validez fiscal)</option>
                </select>
              </label>
              <label><span className={rotulo}>Nombre del PAC en el servidor</span>
                <input className={campo} value={alias} maxLength={20} onChange={(e) => setAlias(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
              </label>
            </div>
            {estado ? <p className="font-semibold">Modo actual: {estado.modo}</p> : <p className="text-content-3">Cargando…</p>}
            <ul aria-label="Requisitos" className="space-y-1">
              {requisitos.map((r) => (
                <li key={r.clave} className={r.cumple ? '!text-ok' : '!text-danger'}>
                  {r.cumple ? '✔' : '✖'} {r.texto}{!r.cumple && r.ayuda ? <span className="text-content-3"> — {r.ayuda}</span> : null}
                </li>
              ))}
            </ul>
            {empresa ? <CargarCertificado empresa={empresa} alCargar={() => { api.get<Estado>(`/facturacion/activacion/${empresa}`).then((r) => setRequisitos(r.data.requisitos)).catch(() => undefined); }} /> : null}
            {ambiente === 'produccion' ? (
              <label className="flex items-center gap-2"><input type="checkbox" checked={entiendo} onChange={(e) => setEntiendo(e.target.checked)} />Entiendo que a partir de activar, las facturas tendrán validez fiscal ante el SAT.</label>
            ) : null}
            {msg ? <p role={msg.ok ? 'status' : 'alert'} className={msg.ok ? '!text-ok' : '!text-danger'}>{msg.t}</p> : null}
          </div>
        </Modal>
      ) : null}
    </>
  );
}
