import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { api } from '../../../core/api/api';
import { formatoFechaHora } from '../../../core/utils/tiempo';
import { Boton } from '../../../core/components/Boton';
import type { MensajeCorte } from './tipos';

const MAX = 2 * 1024 * 1024;
const ROL: Record<string, string> = { CAJERO: 'Cajera', GERENTE: 'Gerente', ADMIN: 'Administrador', SOPORTE: 'Soporte', RECEPCION: 'Recepción', MESERO: 'Mesero', CAPITAN: 'Capitán' };
const TIPO: Record<string, string> = { APPROVAL_REQUEST: 'Solicita aprobación', APPROVAL: 'Aprobado', REJECTION: 'Corrección solicitada' };
const motivoDe = (e: any, porDefecto: string) => { const m = e?.response?.data?.message; return (Array.isArray(m) ? m.join('. ') : m) || porDefecto; };

const aBase64 = (f: File) => new Promise<string>((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, '')); r.onerror = () => mal(new Error('lectura')); r.readAsDataURL(f); });

/** Chat del turno como evidencia: los mensajes no se editan ni se borran. `soloLectura` para quien entra con PIN desde la caja. */
export function ChatCorte({ turnoId, mensajes, soloLectura = false, alto = 260 }: { turnoId: string; mensajes?: MensajeCorte[]; soloLectura?: boolean; alto?: number }) {
  const [lista, setLista] = useState<MensajeCorte[]>(mensajes ?? []);
  const [texto, setTexto] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const selector = useRef<HTMLInputElement>(null);
  const caja = useRef<HTMLDivElement>(null);

  const cargar = () => api.get(`/pos-chat/${turnoId}/messages`).then((r) => setLista(Array.isArray(r.data) ? r.data : [])).catch(() => undefined);
  useEffect(() => {
    if (soloLectura) { setLista(mensajes ?? []); return undefined; }
    void cargar();
    const t = window.setInterval(() => void cargar(), 5000);
    return () => window.clearInterval(t);
  }, [turnoId, soloLectura, mensajes]);
  useEffect(() => { if (caja.current) caja.current.scrollTop = caja.current.scrollHeight; }, [lista.length]);

  function elegir(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setError(f && f.size > MAX ? 'El archivo supera 2 MB. Toma la foto con menor resolución.' : '');
    setArchivo(f && f.size <= MAX ? f : null);
  }

  async function enviar(tipo = 'TEXT', fijo?: string) {
    const msg = fijo ?? texto.trim();
    if (!msg && !archivo) return;
    setEnviando(true);
    setError('');
    try {
      const adjunto = archivo && !fijo ? { nombre: archivo.name, base64: await aBase64(archivo) } : undefined;
      await api.post(`/pos-chat/${turnoId}/messages`, { message: msg, type: tipo, ...(adjunto ? { adjunto } : {}) });
      if (!fijo) { setTexto(''); setArchivo(null); if (selector.current) selector.current.value = ''; }
      await cargar();
    } catch (e) {
      setError(motivoDe(e, 'No se pudo enviar el mensaje. Revisa tu conexión.'));
    } finally {
      setEnviando(false);
    }
  }

  async function abrir(m: MensajeCorte) {
    try {
      const r = await api.get(`/pos-chat/${turnoId}/messages/${m.id}/adjunto`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data as Blob);
      window.open(url, '_blank', 'noopener');
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError(motivoDe(e, 'No se pudo abrir el archivo.'));
    }
  }

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div ref={caja} className="overflow-y-auto rounded-lg border border-line bg-surface-1 p-2" style={{ maxHeight: alto, minHeight: 80 }} aria-live="polite">
        {lista.length === 0 ? <p className="p-2 text-center text-xs text-content-3">Sin mensajes en este turno.</p> : lista.map((m) => (
          <div key={m.id} className="mb-2 rounded-md border border-line bg-surface-2 px-2 py-1.5 text-xs">
            <div className="text-content-3">{m.userName} · {ROL[m.role] ?? m.role} · {formatoFechaHora(m.createdAt)}{TIPO[m.type] ? <strong className="ml-1 text-content-1">· {TIPO[m.type]}</strong> : null}</div>
            <div className="whitespace-pre-wrap break-words text-content-1">{m.message}</div>
            {m.adjuntoNombre ? <button type="button" onClick={() => void abrir(m)} className="mt-0.5 underline text-content-1">Ver adjunto: {m.adjuntoNombre}</button> : null}
          </div>
        ))}
      </div>
      {error ? <div role="alert" className="text-xs text-danger">{error}</div> : null}
      {!soloLectura && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Mensaje para el chat del turno" placeholder="Escribe un mensaje…" maxLength={1000}
            className="min-w-0 flex-1 rounded-md border border-line bg-surface-1 px-2 py-1.5 text-xs text-content-1" />
          <input ref={selector} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={elegir} aria-label="Adjuntar foto o PDF (máximo 2 MB)" className="max-w-[190px] text-xs text-content-3" />
          <button type="submit" disabled={enviando || (!texto.trim() && !archivo)} className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-xs text-content-1 disabled:opacity-50">{enviando ? 'Enviando…' : 'Enviar'}</button>
        </form>
      )}
      {!soloLectura && <Boton variante="secundario" tamano="sm" confirma={false} onClick={() => void enviar('APPROVAL_REQUEST', 'Precorte completado. Solicito revisión del corte.')}>Pedir revisión del corte</Boton>}
    </div>
  );
}
