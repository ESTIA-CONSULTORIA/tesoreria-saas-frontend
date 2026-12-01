// Las fotos de celular suelen pesar más de 2 MB (el límite del chat): se reducen en el equipo antes de enviarlas.
export const MAX_ADJUNTO = 2 * 1024 * 1024;
/** Margen para que el archivo final quede claramente por debajo del límite. */
export const OBJETIVO = 1.8 * 1024 * 1024;

/** Intentos de tamaño (lado mayor en píxeles) y calidad JPEG, del que más se parece al original al más pequeño. */
export const PASOS: Array<{ lado: number; calidad: number }> = [
  { lado: 2400, calidad: 0.85 }, { lado: 2000, calidad: 0.8 }, { lado: 1600, calidad: 0.75 }, { lado: 1280, calidad: 0.7 }, { lado: 1000, calidad: 0.6 },
];

export function medidas(ancho: number, alto: number, lado: number): { ancho: number; alto: number } {
  const escala = Math.min(1, lado / Math.max(ancho, alto));
  return { ancho: Math.max(1, Math.round(ancho * escala)), alto: Math.max(1, Math.round(alto * escala)) };
}

export const nombreReducido = (nombre: string) => `${nombre.replace(/\.[A-Za-z0-9]+$/, '') || 'foto'}.jpg`;

/** Devuelve el mismo archivo si ya cabe o no es una imagen; si es una foto grande, una copia JPEG reducida. */
export async function reducirFoto(archivo: File): Promise<File> {
  if (archivo.size <= MAX_ADJUNTO || !/^image\/(jpeg|png|webp)$/.test(archivo.type)) return archivo;
  const imagen = await createImageBitmap(archivo); // respeta la orientación de la cámara
  try {
    for (const paso of PASOS) {
      const m = medidas(imagen.width, imagen.height, paso.lado);
      const lienzo = document.createElement('canvas');
      lienzo.width = m.ancho;
      lienzo.height = m.alto;
      const ctx = lienzo.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = 'white'; // un PNG con transparencia no sale negro al pasar a JPEG
      ctx.fillRect(0, 0, m.ancho, m.alto);
      ctx.drawImage(imagen, 0, 0, m.ancho, m.alto);
      const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', paso.calidad));
      if (blob && blob.size <= OBJETIVO) return new File([blob], nombreReducido(archivo.name), { type: 'image/jpeg' });
    }
  } finally {
    imagen.close();
  }
  return archivo; // no se pudo bajar lo suficiente: la pantalla avisa
}
