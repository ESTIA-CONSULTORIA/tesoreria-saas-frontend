/** ¿El error es que no se pudo descargar un trozo de la app? (los mensajes de Chrome, Firefox y Safari). */
export const esFalloDeDescarga = (e: unknown): boolean =>
  /dynamically imported module|Importing a module script failed|Unable to preload|Failed to fetch|valid JavaScript MIME type/i.test(
    e instanceof Error ? e.message : String(e),
  );
