import { LogoNegocio, useNegocioActual } from '../branding/LogoNegocio';

// Marca en el marco del ERP: arriba el logo del cliente (o ESTIA ERP si no ha cargado uno); ESTIA Systems pequeño al pie.
export function MarcaBarra({ plegada }: { plegada: boolean }) {
  const tenantId = useNegocioActual();
  if (plegada) return null;
  return <LogoNegocio tenantId={tenantId} alto={34} anchoMax={130} />;
}

export function MarcaPie() {
  return (
    <div className="lateral-pie">
      <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" />
    </div>
  );
}
