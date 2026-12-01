import { useCallback, useEffect, useState } from 'react';
import { api } from '../../core/api/api';
import { mensajeErrorApi } from './fiscalLogic';

interface EstadoCsd { cargado: boolean; numeroCertificado?: string; rfc?: string; vigenteHasta?: string; vencido?: boolean }

const aBase64 = (archivo: File) => new Promise<string>((resolver, rechazar) => {
  const lector = new FileReader();
  lector.onload = () => resolver(String(lector.result).split(',')[1] ?? '');
  lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'));
  lector.readAsDataURL(archivo);
});

// Certificado de sello digital (.cer, .key y su contraseña). El servidor valida el par y lo guarda cifrado; nunca lo devuelve.
export default function CargarCertificado({ empresa, alCargar }: { empresa: string; alCargar: () => void }) {
  const [estado, setEstado] = useState<EstadoCsd | null>(null);
  const [cer, setCer] = useState<File | null>(null);
  const [llave, setLlave] = useState<File | null>(null);
  const [clave, setClave] = useState('');
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const leer = useCallback(() => {
    api.get<EstadoCsd>(`/facturacion/csd/${empresa}`).then((r) => setEstado(r.data)).catch(() => setEstado(null));
  }, [empresa]);
  useEffect(() => { setCer(null); setLlave(null); setClave(''); setMsg(null); leer(); }, [leer]);

  async function cargar() {
    if (!cer || !llave || !clave) { setMsg({ t: 'Elige el archivo .cer, el .key y escribe la contraseña.', ok: false }); return; }
    setOcupado(true); setMsg(null);
    try {
      await api.put(`/facturacion/csd/${empresa}`, { cerB64: await aBase64(cer), keyB64: await aBase64(llave), password: clave });
      setClave(''); setMsg({ t: 'Certificado cargado y guardado cifrado.', ok: true }); leer(); alCargar();
    } catch (e) { setMsg({ t: mensajeErrorApi(e, 'No se pudo cargar el certificado.'), ok: false }); }
    finally { setOcupado(false); }
  }

  const campo = 'w-full rounded border border-line bg-surface-1 px-2 py-1 text-xs text-content-1';
  const rotulo = 'mb-0.5 block text-xs text-content-3';
  return (
    <fieldset className="rounded border border-line px-2 pb-2" aria-label="Certificado de sello digital">
      <legend className="px-1 text-xs font-semibold text-content-1">Certificado de sello digital</legend>
      <p className="mb-1 text-xs text-content-3">
        {estado?.cargado ? `Cargado: ${estado.rfc ?? ''} · núm. ${estado.numeroCertificado ?? ''}${estado.vigenteHasta ? ` · vence ${new Date(estado.vigenteHasta).toLocaleDateString('es-MX')}` : ''}${estado.vencido ? ' (VENCIDO)' : ''}` : 'Todavía no hay certificado cargado.'}
      </p>
      <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-4">
        <label><span className={rotulo}>Archivo .cer</span><input type="file" accept=".cer" className={campo} onChange={(e) => setCer(e.target.files?.[0] ?? null)} /></label>
        <label><span className={rotulo}>Archivo .key</span><input type="file" accept=".key" className={campo} onChange={(e) => setLlave(e.target.files?.[0] ?? null)} /></label>
        <label><span className={rotulo}>Contraseña de la llave</span><input type="password" autoComplete="new-password" className={campo} value={clave} onChange={(e) => setClave(e.target.value)} /></label>
        <button type="button" disabled={ocupado} className="rounded border border-line bg-surface-1 px-3 py-1 text-sm font-semibold text-content-1 disabled:opacity-50" onClick={() => void cargar()}>Cargar certificado</button>
      </div>
      {msg ? <p role={msg.ok ? 'status' : 'alert'} className={`mt-1 text-xs ${msg.ok ? '!text-ok' : '!text-danger'}`}>{msg.t}</p> : null}
    </fieldset>
  );
}
