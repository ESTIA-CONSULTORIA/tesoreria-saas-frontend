import { Component, Suspense, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { esFalloDeDescarga } from './falloDeDescarga';

// Las pantallas se descargan al abrirlas. Mientras llegan se ve «Cargando…»; si no llegan (sin conexión en la primera visita, o una
// pestaña vieja después de un despliegue) se ofrece recargar en vez de dejar la pantalla en blanco.
class Limite extends Component<{ ruta: string; children: ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: null };
  static getDerivedStateFromError(error: unknown) { return { error }; }
  componentDidUpdate(previo: { ruta: string }) {
    if (previo.ruta !== this.props.ruta && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    if (!esFalloDeDescarga(this.state.error)) throw this.state.error; // cualquier otro error sigue como antes
    return (
      <div role="alert" style={{ padding: 24 }}>
        <p>No se pudo cargar esta pantalla. Revisa tu conexión y vuelve a intentarlo.</p>
        <button type="button" onClick={() => window.location.reload()} style={{ marginTop: 12, padding: '8px 16px', cursor: 'pointer' }}>
          Reintentar
        </button>
      </div>
    );
  }
}

export function CargaDiferida({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <Limite ruta={pathname}>
      <Suspense fallback={<p style={{ padding: 24 }}>Cargando…</p>}>{children}</Suspense>
    </Limite>
  );
}
