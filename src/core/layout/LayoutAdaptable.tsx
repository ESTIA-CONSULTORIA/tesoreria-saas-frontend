import type { ReactNode } from 'react';
import MainLayout from './MainLayout';
import MovilLayout from './MovilLayout';
import { useEsMovil } from '../hooks/useEsMovil';

/** En computadora, el marco de siempre (barra del ERP); en teléfono, el marco móvil. */
export default function LayoutAdaptable({ children, titulo }: { children: ReactNode; titulo?: string }) {
  const movil = useEsMovil();
  return movil ? <MovilLayout titulo={titulo}>{children}</MovilLayout> : <MainLayout>{children}</MainLayout>;
}
