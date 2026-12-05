// ¿El logo es oscuro? Sobre el fondo oscuro del sistema un logo oscuro no se ve, así que va sobre una cápsula clara.

/** Luminosidad media (0 a 1) de los píxeles visibles de una imagen RGBA; null si no hay ninguno. */
export function luminosidadMedia(rgba: ArrayLike<number>): number | null {
  let suma = 0;
  let n = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 40) continue;
    suma += (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255;
    n += 1;
  }
  return n ? suma / n : null;
}

export const UMBRAL_OSCURO = 0.4;

export function esOscuro(img: HTMLImageElement): boolean {
  try {
    const lienzo = document.createElement('canvas');
    lienzo.width = 48;
    lienzo.height = 48;
    const ctx = lienzo.getContext('2d');
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, 48, 48);
    const media = luminosidadMedia(ctx.getImageData(0, 0, 48, 48).data);
    return media !== null && media < UMBRAL_OSCURO;
  } catch {
    return false; // imagen de otro sitio: el navegador no deja leerla
  }
}
