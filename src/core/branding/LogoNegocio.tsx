import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { negocioDeAjustes } from '../api/negocioActivo';
import { useAuthStore } from '../store/useAuthStore';
import { esOscuro } from './luminosidad';
import { useLogoNegocio } from './useLogos';
import './logo.css';

/** Negocio cuyo logo toca mostrar con sesión: el propio; SOPORTE usa el elegido en la barra. */
export function useNegocioActual(): string {
  const deSesion = useAuthStore((s) => s.tenantId);
  return deSesion || negocioDeAjustes(localStorage);
}

/** Logo de ESTIA ERP (el de la portada), recortado para que se lea en espacios chicos. */
export function LogoEstia({ alto = 34 }: { alto?: number }) {
  return (
    <span className="logo-estia" role="img" aria-label="ESTIA ERP" style={{ height: alto, width: Math.round(alto * 3.18) }}>
      <img src="/logo-estia-erp.png" alt="" />
    </span>
  );
}

function Imagen({ src, nombre, alto, anchoMax, respaldo }: { src: string; nombre: string; alto: number; anchoMax: number; respaldo: ReactNode }) {
  const [oscuro, setOscuro] = useState(false);
  const [rota, setRota] = useState(false);
  if (rota) return <>{respaldo}</>;
  const alCargar = (e: SyntheticEvent<HTMLImageElement>) => setOscuro(esOscuro(e.currentTarget));
  return (
    <span className={oscuro ? 'logo-negocio claro' : 'logo-negocio'}>
      <img src={src} alt={nombre ? `Logo de ${nombre}` : 'Logo de la empresa'} style={{ height: alto, maxWidth: anchoMax }} onLoad={alCargar} onError={() => setRota(true)} />
    </span>
  );
}

/** Logo del cliente `tenantId`; si no tiene, `respaldo` (por defecto ESTIA ERP). Mientras no se sabe, solo guarda el hueco. */
export function LogoNegocio({ tenantId, alto = 32, anchoMax = 160, respaldo }: { tenantId: string | null | undefined; alto?: number; anchoMax?: number; respaldo?: ReactNode }) {
  const datos = useLogoNegocio(tenantId);
  const sinLogo = respaldo === undefined ? <LogoEstia alto={alto} /> : respaldo;
  if (!datos) return <span aria-hidden="true" style={{ display: 'inline-block', height: alto }} />;
  if (!datos.logo) return <>{sinLogo}</>;
  return <Imagen key={datos.logo} src={datos.logo} nombre={datos.nombre} alto={alto} anchoMax={anchoMax} respaldo={sinLogo} />;
}

/** Pie de marca: ESTIA Systems en pequeño. */
export function PieEstia() {
  return (
    <div className="pie-estia">
      <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" />
    </div>
  );
}
