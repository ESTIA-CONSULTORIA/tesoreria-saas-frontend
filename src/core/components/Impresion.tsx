import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type FormatoImpresion = '58' | '80' | 'carta';
const PAGINA: Record<FormatoImpresion, string> = { '58': '@page { size: 58mm auto; margin: 2mm; }', '80': '@page { size: 80mm auto; margin: 3mm; }', carta: '@page { size: letter; margin: 12mm; }' };

/**
 * Imprime SOLO `children` (el resto de la página se oculta) en ticket de 58/80 mm o en carta. Con «Guardar como PDF» del navegador sale el PDF.
 * Se monta, espera las imágenes, abre el diálogo de impresión y avisa con `onFin`.
 */
export function Impresion({ formato, onFin, children }: { formato: FormatoImpresion; onFin: () => void; children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const fin = useRef(onFin);
  fin.current = onFin;
  useEffect(() => {
    document.body.classList.add('imprimiendo');
    let cancelado = false;
    const imagenes = [...(caja.current?.querySelectorAll('img') ?? [])];
    const listas = imagenes.map((i) => (i.complete ? Promise.resolve() : new Promise<void>((r) => { i.onload = () => r(); i.onerror = () => r(); })));
    void Promise.all(listas).then(() => {
      if (cancelado) return;
      window.print();
      fin.current();
    });
    return () => { cancelado = true; document.body.classList.remove('imprimiendo'); };
  }, [formato]);
  return createPortal(
    <div id="print-area" ref={caja} className={`hoja-impresion hoja-${formato}`}>
      <style>{PAGINA[formato]}</style>
      {children}
    </div>,
    document.body,
  );
}
