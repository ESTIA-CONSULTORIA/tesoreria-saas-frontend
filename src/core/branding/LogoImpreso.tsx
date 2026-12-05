import { useState } from 'react';
import { useNegocioActual } from './LogoNegocio';
import { esOscuro } from './luminosidad';
import { useLogoNegocio } from './useLogos';

// Logo de los documentos internos de caja: el del cliente; si no tiene, ESTIA Systems como siempre.
// Un logo oscuro va directo sobre el papel; uno claro conserva la franja oscura para que se vea.
export function LogoImpreso() {
  const datos = useLogoNegocio(useNegocioActual());
  const [oscuro, setOscuro] = useState(false);
  if (!datos?.logo) return <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" className="imp-logo" />;
  return <img src={datos.logo} alt={datos.nombre ? `Logo de ${datos.nombre}` : 'Logo de la empresa'} className={oscuro ? 'imp-logo imp-logo-sin-franja' : 'imp-logo'} onLoad={(e) => setOscuro(esOscuro(e.currentTarget))} />;
}
