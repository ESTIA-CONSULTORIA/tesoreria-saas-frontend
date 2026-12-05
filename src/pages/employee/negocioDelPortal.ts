// Negocio del empleado con sesión en el portal (lo devolvió el servidor al entrar). Sin sesión, vacío: se ve ESTIA.
export function negocioDelPortal(): string {
  try { return JSON.parse(sessionStorage.getItem('employee_user') || 'null')?.tenantId || ''; } catch { return ''; }
}
