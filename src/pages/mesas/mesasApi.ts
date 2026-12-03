import axios, { type AxiosInstance } from 'axios';
import { api } from '../../core/api/api';
import type { Area, Cuenta, ItemCuenta, Mesa, PoliticasMesas } from './mesasLogic';

const baseURL = ((import.meta.env.VITE_API_URL as string) ||
  (window.location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://api.estiaconsultoria.com')) + '/api/v1';

// /mesas usa la sesión ERP (cookie access_token, el cliente `api` de siempre). /mesero usa la sesión POS Lite:
// cookie pos_access_token + x-session-scope: pos-lite, igual que CorteCajaLite y NotasCocinaLite.
export const liteClient: AxiosInstance = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 30000,
  headers: { 'x-session-scope': 'pos-lite' },
});
export const erpClient: AxiosInstance = api;

export interface Producto { id: string; name: string; price: number | string; isActive?: boolean; categoryId?: string; tasaIva?: string | null; agotadoEn?: string[] }
export interface Mesero { id: string; nombre: string; email: string; rol: string }
export type FormaPago = 'EFECTIVO' | 'DEBITO' | 'CREDITO' | 'TRANSFERENCIA' | 'DOLARES';

// Ninguna de estas llamadas pasa por la cola offline (enqueueOperation): una cuenta abierta necesita al backend.
export function mesasApi(c: AxiosInstance) {
  return {
    capacidadMesas: async (tenantId: string): Promise<boolean> => {
      const r = await c.get(`/tenant-settings/${tenantId}`);
      return r.data?.posCapabilities?.mesas_cuenta_abierta === true;
    },
    politicas: async (): Promise<PoliticasMesas> => (await c.get('/pos/sales/politicas-mesas')).data,
    areas: async (): Promise<Area[]> => {
      const r = await c.get('/pos/areas');
      return Array.isArray(r.data) ? r.data : [];
    },
    cuentas: async (sucursalId?: string): Promise<Cuenta[]> => {
      const r = await c.get('/pos/sales/cuentas-abiertas', { params: sucursalId ? { sucursalId } : undefined });
      return Array.isArray(r.data) ? r.data : [];
    },
    productos: async (): Promise<Producto[]> => {
      const [r, a] = await Promise.all([c.get('/pos/products'), c.get('/pos/agotados').catch(() => ({ data: null }))]);
      const agotados = new Set<string>((Array.isArray(a.data?.agotados) ? a.data.agotados : []).map((x: { productoId: string; sucursalId: string }) => `${x.sucursalId}:${x.productoId}`));
      return (Array.isArray(r.data) ? r.data : []).filter((p: Producto) => p.isActive !== false)
        .map((p: Producto) => ({ ...p, agotadoEn: [...agotados].filter((k) => k.endsWith(`:${p.id}`)).map((k) => k.split(':')[0]) }));
    },
    abrirCuenta: async (p: { tableId: string; sucursalId: string; items: ItemCuenta[]; total: number; cajero: string }): Promise<Cuenta> =>
      (await c.post('/pos/sales', { items: p.items, subtotal: p.total, descuento: 0, impuestos: 0, total: p.total, cajero: p.cajero, sucursalId: p.sucursalId, tableId: p.tableId })).data,
    agregarItems: async (id: string, items: ItemCuenta[]) => (await c.post(`/pos/sales/${id}/items`, { items })).data,
    quitarItem: async (id: string, indice: number) => (await c.delete(`/pos/sales/${id}/items/${indice}`)).data,
    cobrar: async (id: string, body: { formaPago: FormaPago; monto?: number; itemIndexes?: number[]; montoRecibido?: number; cambio?: number; ultimos4Digitos?: string; usd?: number; tipoCambio?: number }) =>
      (await c.post(`/pos/sales/${id}/pagos`, body)).data,
    tipoCambio: async (): Promise<number | null> => Number((await c.get('/pos/tipo-cambio')).data?.vigente) || null,
    cancelar: async (id: string, motivo: string, supervisorPin?: string) => (await c.put(`/pos/sales/${id}/cancel`, { motivo, ...(supervisorPin ? { supervisorPin } : {}) })).data,
    // Mover cuentas: ninguna cobra; el servidor pide el PIN cuando la venta cambia de dueño.
    meseros: async (sucursalId?: string): Promise<Mesero[]> => (await c.get('/pos/cuentas/meseros', { params: sucursalId ? { sucursalId } : undefined })).data,
    cambiarMesa: async (id: string, body: { tableId: string; supervisorPin?: string }) => (await c.post(`/pos/cuentas/${id}/mesa`, body)).data,
    traspasar: async (id: string, body: { userId: string; supervisorPin?: string }) => (await c.post(`/pos/cuentas/${id}/mesero`, body)).data,
    unir: async (id: string, body: { origenId: string; supervisorPin?: string }) => (await c.post(`/pos/cuentas/${id}/unir`, body)).data,
    separar: async (id: string, body: { itemIndexes: number[]; tableId: string; supervisorPin?: string }) => (await c.post(`/pos/cuentas/${id}/separar`, body)).data,
    // Alta mínima de áreas y mesas
    crearArea: async (b: { name: string; branchId: string }) => (await c.post('/pos/areas', b)).data,
    editarArea: async (id: string, b: { name?: string; isActive?: boolean }) => (await c.put(`/pos/areas/${id}`, b)).data,
    crearMesa: async (b: { number: number; capacity: number; areaId: string; branchId: string }) => (await c.post('/pos/tables', b)).data as Mesa,
    editarMesa: async (id: string, b: { number?: number; capacity?: number; isActive?: boolean }) => (await c.put(`/pos/tables/${id}`, b)).data as Mesa,
  };
}
export type MesasApi = ReturnType<typeof mesasApi>;
