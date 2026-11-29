/** Quién ve los botones de crear y editar catálogo en el POS. La misma regla la impone el servidor (403). */
export const puedeAdministrarCatalogo = (rol?: string | null): boolean => rol === 'ADMIN' || rol === 'GERENTE' || rol === 'SOPORTE';
