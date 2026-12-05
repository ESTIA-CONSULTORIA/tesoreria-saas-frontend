import { useState, type ReactNode } from 'react';
import { api } from '../../core/api/api';
import { useAuthStore } from '../../core/store/useAuthStore';
import { pidePin } from './ejecutivoLogic';
import { LogoNegocio, PieEstia, useNegocioActual } from '../../core/branding/LogoNegocio';

export const CLAVE_PIN_OK = 'ejecutivo_pin_ok';

// Puerta del celular: ADMIN y GERENTE teclean su PIN ejecutivo (se valida en el servidor, con límite de intentos); el contador y soporte entran
// con su sesión para consultar. Vale mientras la pestaña esté abierta.
export default function PuertaPin({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const tenantId = useNegocioActual();
  const [ok, setOk] = useState(() => !pidePin(user?.roleCode) || sessionStorage.getItem(CLAVE_PIN_OK) === String(user?.id));
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  if (ok) return <>{children}</>;

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (pin.length < 6) { setError('El PIN ejecutivo tiene entre 6 y 12 dígitos.'); return; }
    setOcupado(true); setError('');
    try { await api.post('/auth/executive-verify', { pin }); sessionStorage.setItem(CLAVE_PIN_OK, String(user?.id)); setOk(true); }
    catch (err) { const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message; setError(typeof m === 'string' ? m : 'No se pudo validar el PIN.'); setPin(''); }
    finally { setOcupado(false); }
  }

  return (
    <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-bg p-6 text-content-1">
      <LogoNegocio tenantId={tenantId} alto={56} anchoMax={240} />
      <h1 className="text-lg">Vista ejecutiva</h1>
      <form onSubmit={entrar} className="grid w-full max-w-xs gap-3">
        <label className="text-sm text-content-3">PIN ejecutivo
          <input type="password" inputMode="numeric" autoComplete="off" maxLength={12} className="mt-1 block min-h-[48px] w-full rounded-lg border border-line bg-surface-1 px-3 text-center text-xl tracking-widest text-content-1" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError(''); }} autoFocus />
        </label>
        {error ? <p role="alert" className="text-sm !text-danger">{error}</p> : null}
        <button type="submit" disabled={ocupado} className="min-h-[48px] rounded-lg border border-line bg-surface-1 text-sm font-semibold disabled:opacity-60">{ocupado ? 'Validando…' : 'Entrar'}</button>
        <button type="button" onClick={() => { sessionStorage.removeItem(CLAVE_PIN_OK); useAuthStore.getState().logout(); }} className="min-h-[44px] rounded-lg border border-line text-sm font-semibold text-content-2">Salir</button>
      </form>
      <PieEstia />
    </div>
  );
}
