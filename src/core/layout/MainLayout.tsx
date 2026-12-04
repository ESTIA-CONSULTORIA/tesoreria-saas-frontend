import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import TopBar from "./TopBar";
import { useBrandingStore } from "../store/useBrandingStore";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import GlobalSearchModal from "../components/GlobalSearchModal";
import AvisoRuta from "./AvisoRuta";

interface Props {
  children: React.ReactNode;
}

// Pantallas sin margen propio: con el marco nuevo reciben el mismo que las demás.
const SIN_MARGEN_PROPIO = ['/purchases', '/reconciliation', '/costs', '/companies', '/branches', '/solutions', '/settings/login-config', '/settings/corte-fields'];

export default function MainLayout({ children }: Props) {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const { backgroundImage } = useBrandingStore();

  // El botón «Buscar» de la cabecera abre el mismo buscador que Ctrl+K
  useEffect(() => {
    const abrir = () => setSearchOpen(true);
    window.addEventListener('estia:buscar', abrir);
    return () => window.removeEventListener('estia:buscar', abrir);
  }, []);

  useKeyboardShortcuts([
    { key: "k", ctrl: true, action: () => setSearchOpen(true) },
    { key: "Escape", action: () => { if (searchOpen) setSearchOpen(false); } },
    { key: "1", alt: true, action: () => navigate("/dashboard") },
    { key: "2", alt: true, action: () => navigate("/movements") },
    { key: "3", alt: true, action: () => navigate("/transfers") },
    { key: "4", alt: true, action: () => navigate("/reports") },
  ]);

  return (
    <div className="layout-principal" style={{
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      color: 'rgb(var(--text-soft))',
      ...(backgroundImage ? {
        backgroundImage: `url(${backgroundImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      } : { backgroundColor: 'rgb(var(--canvas))' }),
    }}>
      {backgroundImage && (
        <div style={{
          position: 'absolute', inset: 0,
          backgroundColor: 'rgb(var(--scrim) / 0.65)',
          zIndex: 0, pointerEvents: 'none',
        }} />
      )}

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <TopBar />
        <AvisoRuta />
        <main className={SIN_MARGEN_PROPIO.includes(window.location.pathname) ? 'con-margen' : undefined} style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          position: 'relative',
          backgroundColor: backgroundImage ? 'transparent' : 'rgb(var(--canvas))',
        }}>
          {children}
        </main>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
