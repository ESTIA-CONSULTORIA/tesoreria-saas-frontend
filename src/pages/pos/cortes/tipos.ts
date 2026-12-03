// Datos del corte tal como los entrega GET /pos/cortes/:turnoId (solo ADMIN, GERENTE y SOPORTE, o con el PIN de un supervisor).
export interface MensajeCorte { id: string; userId: string; userName: string; role: string; message: string; type: string; adjuntoNombre?: string | null; adjuntoTipo?: string | null; createdAt: string }
export interface DolaresCorte { esperadoUsd: number; declaradoUsd: number | null; diferenciaUsd: number | null; tipoCambio: number; esperadoPesos: number; diferenciaPesos: number | null; ventasPesos: number; cambioEntregado: number }
export interface Totales3 { efectivo: number; tarjeta: number; transferencia: number; total: number }
export interface DetalleCorte {
  tipo: 'X' | 'Z';
  generadoEn: string;
  zona: string;
  encabezado: { nombreComercial: string | null; direccion: string | null; rfc: string | null; telefono: string | null; sucursal: string | null };
  turnoId: string;
  folioTurno: string | null;
  folioCorte: string | null;
  cajero: string;
  status: string;
  abiertoEn: string | null;
  cerradoEn: string | null;
  cerradoPor: string | null;
  notas: string | null;
  fondoInicial: number;
  ventas: { total: number; tickets: number; abiertas: number; porForma: Array<{ clave: string; tickets: number; monto: number }> };
  devoluciones: Array<{ folio: string; monto: number; referencia: string | null; motivo?: string | null; devueltoPor?: string | null; autorizadoPor?: string | null }>;
  canceladas: Array<{ folio: string; monto: number; cobrada: boolean; motivo: string | null; canceladoPor: string | null; autorizadoPor: string | null }>;
  descuentos: Array<{ folio: string; monto: number; motivo: string | null; autorizadoPor: string | null }>;
  cortesias: Array<{ folio: string; monto: number; motivo: string | null; autorizadoPor: string | null }>;
  movimientos: Array<{ folio: string | null; tipo: 'RETIRO' | 'DEPOSITO'; monto: number; motivo: string; solicitadoPor: string | null; autorizadoPor: string | null; momento: string }>;
  totalRetiros: number;
  /** Propinas cobradas en el turno por forma de pago (incluidas ya en esa forma del corte). null en cortes viejos. */
  propinas?: { efectivo: number; tarjeta: number; otras: number; total: number } | null;
  totalDepositos: number;
  esperado: Totales3 & { efectivoEnCaja: number };
  declarado: (Totales3 & { debito: number; credito: number; vales: number; denominaciones: Record<string, number>; precorteEn: string | null; precorteHechoPor: string | null }) | null;
  diferencias: Totales3 | null;
  /** Solo si el turno tuvo dólares. Los totales de pesos no los incluyen; la diferencia total sí. */
  dolares?: DolaresCorte;
  revision: { estado: 'ABIERTO' | 'PENDIENTE' | 'CORRECCION' | 'APROBADO'; revisadoPor: string | null; revisadoPorRol: string | null; revisadoEn: string | null; motivo: string | null; historial: Array<{ accion: string; por: string; rol: string; en: string; motivo: string | null }> };
  reaperturas: Array<{ por: string; rol: string; en: string; motivo: string | null }>;
  chat: MensajeCorte[];
  supervisor?: string;
  /** false mientras no esté aplicada la actualización de base de datos de cortes: no hay aprobar / corregir ni adjuntos. */
  revisionDisponible?: boolean;
}

export const money = (v: unknown) => { const n = Number(v) || 0; return `${n < 0 ? '-' : ''}$${Math.abs(n).toFixed(2)}`; };
export const conSigno = (n: number) => `${n > 0 ? '+' : ''}${money(n)}`;
export const etiquetaDiferencia = (n: number) => (n < 0 ? '(faltante)' : n > 0 ? '(sobrante)' : '✓');
export const colorDiferencia = (n: number) => (n === 0 ? 'text-content-2' : n < 0 ? 'text-danger' : 'text-ok');
export const ESTADOS_CORTE: Record<string, string> = { ABIERTO: 'Turno abierto', PENDIENTE: 'Pendiente de revisión', CORRECCION: 'Corrección solicitada', APROBADO: 'Aprobado' };
/** Línea de texto de los dólares de un corte. */
export const textoDolares = (d: DolaresCorte) => `US$${d.esperadoUsd.toFixed(2)} esperados${d.declaradoUsd === null ? '' : ` · US$${d.declaradoUsd.toFixed(2)} declarados · diferencia ${d.diferenciaUsd! > 0 ? '+' : ''}US$${d.diferenciaUsd!.toFixed(2)}`} · $${d.tipoCambio} por dólar · cambio entregado en pesos $${d.cambioEntregado.toFixed(2)}`;
export const NOMBRE_FORMA: Record<string, string> = { efectivo: 'Efectivo', debito: 'Tarjeta débito', credito: 'Tarjeta crédito', transferencia: 'Transferencia', cortesia: 'Cortesía', dolares: 'Dólares (en pesos)', tarjeta: 'Tarjeta (débito + crédito)' };
export const nombreDenominacion = (k: string) => (k.startsWith('m') ? `Moneda $${k.slice(1)}` : `Billete $${k}`);
export const ordenDenominaciones = (d: Record<string, number>) => Object.entries(d).sort(([a], [b]) => Number(b.replace('m', '')) - Number(a.replace('m', '')) || (a.startsWith('m') ? 1 : -1));
export const valorDenominacion = (k: string) => Number(k.replace('m', ''));
