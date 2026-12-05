import { hoyYmd } from '../../core/utils/tiempo';
import { useEffect, useState } from "react";
import { usePestanasPagina } from "../../core/layout/marco";
import MainLayout from "../../core/layout/MainLayout";
import { api } from "../../core/api/api";
import LogsPage from "./LogsPage";
import GlobalConfigPage from "./GlobalConfigPage";

interface Tenant {
  id: string;
  legalName: string;
  tradeName: string;
  taxId?: string;
  plan?: string;
  isActive: boolean;
}

const PLAN_MODULES: Record<string, string[]> = {
  BASIC: ["dashboard", "empresas", "sucursales", "usuarios", "bancos", "movimientos", "traslados", "reportes", "tesoreria", "conciliacion", "configuracion"],
  PROFESIONAL: ["dashboard", "empresas", "sucursales", "usuarios", "bancos", "movimientos", "traslados", "proveedores", "compras", "reportes", "tesoreria", "conciliacion", "configuracion"],
  BUSINESS: ["dashboard", "empresas", "sucursales", "usuarios", "bancos", "movimientos", "traslados", "proveedores", "compras", "costos", "reportes", "tesoreria", "conciliacion", "configuracion", "configuracion-pos"],
  ENTERPRISE: ["dashboard", "empresas", "sucursales", "usuarios", "bancos", "movimientos", "traslados", "proveedores", "compras", "costos", "reportes", "tesoreria", "conciliacion", "configuracion", "configuracion-pos", "integraciones", "rh", "sat-cfdi", "white-label"],
};

const MODULE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  empresas: "Empresas",
  sucursales: "Sucursales",
  usuarios: "Usuarios y Roles",
  bancos: "Bancos",
  movimientos: "Movimientos",
  transferencias: "Traslado de Fondos",
  proveedores: "Proveedores",
  compras: "Compras",
  costos: "Costos y Producción",
  reportes: "Reportes",
  tesoreria: "Tesorería",
  conciliacion: "Conciliación",
  configuracion: "Configuración",
  "configuracion-pos": "Configuración POS",
  integraciones: "Integraciones",
  rh: "Recursos Humanos",
  "sat-cfdi": "SAT CFDI",
  "white-label": "White Label",
};

export default function AdministrationPage() {
  const [activeTab, setActiveTab] = useState<"audit" | "tenants" | "sessions" | "config" | "global-config">("audit");
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [selectedTenantForPlan, setSelectedTenantForPlan] = useState<Tenant | null>(null);
  const [newPlan, setNewPlan] = useState("");

  useEffect(() => {
    loadData();
  }, [activeTab]);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      if (activeTab === "tenants") {
        const response = await api.get("/administration/tenants");
        setTenants(Array.isArray(response.data) ? response.data : []);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible cargar los datos");
    } finally {
      setLoading(false);
    }
  }

  async function updateTenant(id: string, data: { legalName?: string; tradeName?: string; isActive?: boolean }) {
    try {
      await api.put(`/administration/tenants/${id}`, data);
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible actualizar el negocio");
    }
  }

  function handleOpenChangePlanModal(tenant: Tenant) {
    setSelectedTenantForPlan(tenant);
    setNewPlan(tenant.plan || "BASIC");
    setPlanModalOpen(true);
  }

  async function handleChangePlan() {
    if (!selectedTenantForPlan || !newPlan) return;
    try {
      await api.put(`/subscriptions/${selectedTenantForPlan.id}/plan`, { planCode: newPlan });
      setPlanModalOpen(false);
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible cambiar el plan");
    }
  }

  const enMarco = usePestanasPagina(
    [{ id: "audit", label: "Bitácora" }, { id: "tenants", label: "Negocios" }, { id: "global-config", label: "Configuración global" }],
    activeTab,
    (id) => setActiveTab(id as typeof activeTab),
  );

  return (
    <MainLayout>
      <div className="pagina-llena p-6 space-y-4">
        <div className="titulo-pagina">
          <h2 className="text-3xl font-bold">Administración</h2>
          <p className="text-slate-400">Panel de control del sistema</p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-700 bg-red-900/30 p-4 text-red-300">
            {error}
          </div>
        )}

        {/* Tabs (solo con el diseño anterior: en el nuevo van en la barra del marco) */}
        {!enMarco && <div className="flex gap-2 border-b border-slate-800 overflow-x-auto">
          <button
            onClick={() => setActiveTab("audit")}
            className={`px-4 py-2 text-sm font-medium ${
              activeTab === "audit" ? "text-blue-400 border-b-2 border-blue-400" : "text-slate-400"
            }`}
          >
            Logs y Auditoría
          </button>
          <button
            onClick={() => setActiveTab("tenants")}
            className={`px-4 py-2 text-sm font-medium ${
              activeTab === "tenants" ? "text-blue-400 border-b-2 border-blue-400" : "text-slate-400"
            }`}
          >
            Negocios
          </button>
          <button
            onClick={() => setActiveTab("global-config")}
            className={`px-4 py-2 text-sm font-medium ${
              activeTab === "global-config" ? "text-blue-400 border-b-2 border-blue-400" : "text-slate-400"
            }`}
          >
            Configuración Global
          </button>
        </div>}

        {/* Tab Content */}
        {activeTab === "audit" && <LogsPage incrustado />}
        {activeTab === "global-config" && <div className="llena rueda"><GlobalConfigPage /></div>}
        {activeTab === "tenants" && (
          <div className="llena rueda space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <h3 className="mb-3 text-lg font-semibold">Negocios registrados</h3>
              {loading ? (
                <p className="text-slate-400">Cargando...</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="text-slate-400">
                      <tr>
                        <th className="p-2">Nombre Legal</th>
                        <th className="p-2">Nombre Comercial</th>
                        <th className="p-2">RFC</th>
                        <th className="p-2">Plan Actual</th>
                        <th className="p-2">Estado</th>
                        <th className="p-2">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tenants.map((tenant) => (
                        <tr key={tenant.id} className="border-t border-slate-800">
                          <td className="p-2">{tenant.legalName}</td>
                          <td className="p-2">{tenant.tradeName}</td>
                          <td className="p-2">{tenant.taxId || "-"}</td>
                          <td className="p-2">
                            <span className="rounded-full px-2 py-1 text-xs bg-blue-900/40 text-blue-300">
                              {tenant.plan || "BASIC"}
                            </span>
                          </td>
                          <td className="p-2">
                            <span
                              className={`rounded-full px-2 py-1 text-xs ${
                                tenant.isActive ? "bg-green-900/40 text-green-300" : "bg-red-900/40 text-red-300"
                              }`}
                            >
                              {tenant.isActive ? "Activo" : "Inactivo"}
                            </span>
                          </td>
                          <td className="p-2">
                            <button
                              onClick={() => updateTenant(tenant.id, { isActive: !tenant.isActive })}
                              className="rounded bg-blue-600 px-2 py-1 text-xs text-white hover:bg-blue-700 mr-2"
                            >
                              {tenant.isActive ? "Desactivar" : "Activar"}
                            </button>
                            <button
                              onClick={() => handleOpenChangePlanModal(tenant)}
                              className="rounded bg-purple-600 px-2 py-1 text-xs text-white hover:bg-purple-700"
                            >
                              Cambiar Plan
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        )}

        {/* Modal Cambiar Plan */}
        {planModalOpen && selectedTenantForPlan && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
            <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6">
              <div className="mb-4">
                <h3 className="text-xl font-bold text-white">Cambiar Plan</h3>
                <p className="text-sm text-slate-400">{selectedTenantForPlan.tradeName}</p>
              </div>

              <div className="mb-4">
                <label className="block text-sm text-slate-400 mb-2">Nuevo Plan</label>
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-white outline-none focus:border-blue-500"
                >
                  <option value="BASIC">BASIC</option>
                  <option value="PROFESIONAL">PROFESIONAL</option>
                  <option value="BUSINESS">BUSINESS</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </div>

              <div className="mb-4 p-3 rounded-lg bg-slate-800">
                <p className="text-xs text-slate-400">Plan actual: <span className="text-white font-medium">{selectedTenantForPlan.plan || "BASIC"}</span></p>
                <p className="text-xs text-slate-400">Nuevo plan: <span className="text-white font-medium">{newPlan}</span></p>
              </div>

              <div className="mb-4 p-3 rounded-lg bg-slate-800">
                <p className="text-xs text-slate-400 mb-2">Módulos incluidos en {newPlan}:</p>
                <div className="flex flex-wrap gap-2">
                  {PLAN_MODULES[newPlan]?.map((mod) => (
                    <span key={mod} className="text-xs bg-blue-900/40 text-blue-300 px-2 py-1 rounded">
                      {MODULE_LABELS[mod] || mod}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleChangePlan}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Cambiar Plan
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
