import { useEffect, useState } from 'react';

// ¿La pantalla es de teléfono? (mismo corte que usa la aplicación para bloquear el ERP en móvil: menos de 768 px).
export const ANCHO_MOVIL = 768;
export function useEsMovil(): boolean {
  const [movil, setMovil] = useState(() => typeof window !== 'undefined' && window.innerWidth < ANCHO_MOVIL);
  useEffect(() => {
    const al = () => setMovil(window.innerWidth < ANCHO_MOVIL);
    window.addEventListener('resize', al);
    return () => window.removeEventListener('resize', al);
  }, []);
  return movil;
}
