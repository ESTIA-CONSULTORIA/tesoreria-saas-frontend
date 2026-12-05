import { useEffect, useState } from "react";
import { api } from "../../core/api/api";

interface Tenant {
  id: string;
  legalName?: string;
  tradeName?: string;
  isActive?: boolean;
  plan: string;
  createdAt: string;
}

export default function SoporteDashboard() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTenants();
  }, []);

  async function loadTenants() {
    try {
      const response = await api.get("/tenants");
      setTenants(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Error loading tenants:", error);
    } finally {
      setLoading(false);
    }
  }

  const totalTenants = tenants.length;
  const activeTenants = tenants.filter((t) => t.isActive).length;
  const tenantsByPlan = tenants.reduce((acc, tenant) => {
    acc[tenant.plan] = (acc[tenant.plan] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const recentTenants = [...tenants]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  return (
    <div className="pagina-llena space-y-4">
      <div className="titulo-pagina">
        <h1 className="text-3xl font-bold">Dashboard de Soporte</h1>
        <p className="text-slate-400">Vista general de los negocios</p>
      </div>

      {loading ? (
        <div className="rounded-xl bg-slate-900 p-6">Cargando datos...</div>
      ) : (
        <div className="llena rueda space-y-3">
          {/* KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3">
              <div className="text-sm text-slate-400">Negocios en total</div>
              <div className="text-3xl font-bold text-white mt-2">{totalTenants}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3">
              <div className="text-sm text-slate-400">Negocios activos</div>
              <div className="text-3xl font-bold text-green-400 mt-2">{activeTenants}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3">
              <div className="text-sm text-slate-400">Plan BASIC</div>
              <div className="text-3xl font-bold text-blue-400 mt-2">{tenantsByPlan["BASIC"] || 0}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3">
              <div className="text-sm text-slate-400">Plan PRO</div>
              <div className="text-3xl font-bold text-purple-400 mt-2">{tenantsByPlan["PRO"] || 0}</div>
            </div>
          </div>

          {/* Tenants por plan */}
          <div className="rounded-xl border border-line bg-surface-1 p-4">
            <h3 className="text-base font-semibold mb-2">Negocios por plan</h3>
            <div className="space-y-3">
              {Object.entries(tenantsByPlan).map(([plan, count]) => (
                <div key={plan} className="flex items-center justify-between">
                  <span className="text-slate-300">{plan}</span>
                  <span className="font-semibold text-white">{count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Últimos tenants */}
          <div className="rounded-xl border border-line bg-surface-1 p-4">
            <h3 className="text-base font-semibold mb-2">Últimos negocios registrados</h3>
            {recentTenants.length === 0 ? (
              <p className="text-slate-400">No hay negocios registrados</p>
            ) : (
              <div className="space-y-3">
                {recentTenants.map((tenant) => (
                  <div key={tenant.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-800">
                    <div>
                      <div className="font-medium text-white">{tenant.tradeName || tenant.legalName || "Sin nombre"}</div>
                      <div className="text-sm text-slate-400">{tenant.plan}</div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm ${
                      tenant.isActive ? "bg-green-900/40 text-green-300" : "bg-red-900/40 text-red-300"
                    }`}>
                      {tenant.isActive ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
