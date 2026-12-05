// Marca en el marco del ERP (COLA-11). La COLA-12 sustituye el logo de arriba por el del cliente: basta cambiar este archivo.
export function MarcaBarra({ plegada }: { plegada: boolean }) {
  if (plegada) return null;
  return (
    <span className="marca-consultoria" role="img" aria-label="ESTIA Consultoría">
      <img src="/marca/logo-estia-consultoria-splash.png" alt="" />
    </span>
  );
}

export function MarcaPie() {
  return (
    <div className="lateral-pie">
      <img src="/marca/logo-estia-systems.png" alt="ESTIA Systems" />
    </div>
  );
}
