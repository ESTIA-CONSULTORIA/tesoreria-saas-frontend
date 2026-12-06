import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePuede } from "../../core/hooks/usePuede";
import { rutaPagarFactura } from "../purchases/pagarFactura";
import { api } from "../../core/api/api";
import MainLayout from "../../core/layout/MainLayout";
import { FilaTitulo, usePestanasPagina } from "../../core/layout/marco";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import ExecutiveKPI from "../../components/ExecutiveKPI";
import { pesosKpi, tendenciaMes } from "../../core/utils/dinero";
import { useCompanyStore } from "../../core/store/useCompanyStore";
import { useDirectorioUsuarios } from "../../core/hooks/useDirectorioUsuarios";
import { nombreUsuario } from "../../core/utils/nombreUsuario";
import { useAuthStore } from "../../core/store/useAuthStore";
import BloqueAlertas from './BloqueAlertas';
import { filasDeAlertas } from './alertasTesoreria';


type TabType = "resumen" | "posicion" | "traslados" | "cxp" | "cxc" | "alertas" | "antiguedad" | "depositos";
type PeriodType = "week" | "month" | "quarter";

const PESTANAS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'posicion', label: 'Posición Bancaria' },
  { id: 'traslados', label: 'Traslado de Fondos' },
  { id: 'cxp', label: 'CxP' },
  { id: 'cxc', label: 'Cobros' },
  { id: 'alertas', label: 'Alertas' },
  { id: 'antiguedad', label: 'Antigüedad' },
  { id: 'depositos', label: 'Depósitos' },
];

export default function TreasuryPage() {
  const navigate = useNavigate();
  const directorioUsuarios = useDirectorioUsuarios(); // nombre del cajero en vez de su id (solo presentación)
  const { activeBranch, activeCompany } = useCompanyStore();
  const authUser = useAuthStore((state) => state.user);
  const isAdminOrSoporte = authUser?.roleCode === "ADMIN" || authUser?.roleCode === "SOPORTE";
  const [activeTab, setActiveTab] = useState<TabType>("resumen");
  const [period, setPeriod] = useState<PeriodType>("month");
  const puedeCrearTes = usePuede("tesoreria", "crear");
  const puedeEditarTes = usePuede("tesoreria", "editar");
  const [executiveSummary, setExecutiveSummary] = useState<any>(null);
  const [cashFlow, setCashFlow] = useState<any>(null);
  const [bankPosition, setBankPosition] = useState<any>(null);
  const [alerts, setAlerts] = useState<any>(null);
  const [scheduledPayments, setScheduledPayments] = useState<any[]>([]);
  const [accountsPayable, setAccountsPayable] = useState<any[]>([]);
  const [accountsReceivable, setAccountsReceivable] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [alertConfig, setAlertConfig] = useState<any>(null);
  const [banks, setBanks] = useState<any[]>([]);
  const [agingReport, setAgingReport] = useState<any>(null);
  const [pendingDeposits, setPendingDeposits] = useState<any[]>([]);
  const [selectedShift, setSelectedShift] = useState<any>(null);
  const [depositBankId, setDepositBankId] = useState("");
  const [depositAmount, setDepositAmountTreas] = useState("");
  const [confirmingDeposit, setConfirmingDeposit] = useState(false);
  const [showScheduledPayments, setShowScheduledPayments] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transferForm, setTransferForm] = useState({
    tipo: "INTERNA" as "INTERNA" | "INTERCOMPAÑIA",
    cuentaOrigenId: "",
    cuentaDestinoId: "",
    amount: "",
    concept: "",
    referencia: "",
    empresaOrigenId: "",
    empresaDestinoId: "",
    motivo: "",
  });
  const [transferHistory, setTransferHistory] = useState<any[]>([]);
  // Auditoría BUSINESS (recomendación #3): antes esta tab tenía su propia lista de empresas
  // para nada — createTransfer() en treasury.service.ts ni siquiera leía el campo `tipo`.
  // Ahora que pasa por /transfers (TransfersService), sí necesita el listado real de
  // empresas para armar el payload de una INTERCOMPAÑIA, igual que CreateTransferModal.tsx.
  const [transferCompanies, setTransferCompanies] = useState<any[]>([]);
  const [alertForm, setAlertForm] = useState({
    saldoMinimo: "",
    diasAnticipacionAlerta: "",
  });

  useEffect(() => {
    loadData();
  }, [activeTab, period, activeBranch?.id, activeCompany?.id]);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const days = period === "week" ? 7 : period === "month" ? 30 : 90;

      switch (activeTab) {
        case "resumen":
          const execResponse = await api.get("/treasury/executive-summary");
          setExecutiveSummary(execResponse.data);
          const cashResponse = await api.get(`/treasury/cash-flow-forecast?days=${days}`);
          setCashFlow(cashResponse.data);
          const alertsResponse = await api.get("/treasury/alerts");
          setAlerts(alertsResponse.data);
          break;
        case "posicion":
          const bankResponse = await api.get("/treasury/bank-position");
          setBankPosition(bankResponse.data);
          break;
        case "traslados":
          // Auditoría BUSINESS (recomendación #3): antes leía /treasury/transfers, que
          // nunca escribía en la tabla `transfer` — el historial de esta misma tab jamás
          // reflejaba lo que su propio formulario creaba. Ahora usa /transfers, la misma
          // fuente que TransfersPage.tsx.
          const banksRes = await api.get("/banks");
          setBanks(Array.isArray(banksRes.data) ? banksRes.data : []);
          const historyRes = await api.get("/transfers");
          setTransferHistory(Array.isArray(historyRes.data) ? historyRes.data : []);
          if (isAdminOrSoporte) {
            const companiesRes = await api.get("/companies");
            setTransferCompanies(Array.isArray(companiesRes.data) ? companiesRes.data : []);
          }
          break;
        case "cxp":
          const cxpRes = await api.get("/treasury/accounts-payable");
          const cxpData = Array.isArray(cxpRes.data) ? cxpRes.data : [];
          setAccountsPayable(cxpData);
          const suppliersRes = await api.get("/suppliers");
          setSuppliers(Array.isArray(suppliersRes.data) ? suppliersRes.data : []);
          break;
        case "cxc":
          const cxcRes = await api.get("/treasury/accounts-receivable");
          setAccountsReceivable(Array.isArray(cxcRes.data) ? cxcRes.data : []);
          break;
        case "alertas":
          const configRes = await api.get("/treasury/alert-config");
          setAlertConfig(configRes.data);
          const alertsData = await api.get("/treasury/alerts");
          setAlerts(alertsData.data);
          break;
        case "antiguedad":
          const agingRes = await api.get("/treasury/aging-report");
          setAgingReport(agingRes.data);
          break;
        case "depositos":
          const depositsRes = await api.get("/treasury/pending-deposits");
          const depositsArr = Array.isArray(depositsRes.data) ? depositsRes.data : (depositsRes.data?.deposits ?? []);
          // Normalize: backend uses shiftId, frontend uses id
          setPendingDeposits(depositsArr.map((d: any) => ({ ...d, id: d.id ?? d.shiftId })));
          const banksForDep = await api.get("/banks");
          setBanks(Array.isArray(banksForDep.data) ? banksForDep.data : []);
          break;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al cargar datos");
    } finally {
      setLoading(false);
    }
  }

  function getDaysUntilPayment(date: string | Date): number {
    const paymentDate = new Date(date);
    const now = new Date();
    const diffTime = paymentDate.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  function getPaymentColor(days: number): string {
    if (days < 7) return "bg-red-500";
    if (days < 15) return "bg-yellow-500";
    return "bg-green-500";
  }

  // Mismo patrón que TransfersPage.tsx::getAccountName() — el historial de esta tab debe
  // mostrar los mismos datos que la página dedicada de Transferencias.
  function getTransferAccountName(accountId: string): string {
    const account = banks.find((b: any) => b.id === accountId);
    return account?.name || accountId;
  }

  async function handleTransferSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      // Auditoría BUSINESS (recomendación #3): antes posteaba a /treasury/transfers, que
      // ignoraba `tipo` por completo — un "Traslado Intercompañía" se ejecutaba de inmediato,
      // igual que uno interno, sin el flujo de autorización real. Ahora usa /transfers
      // (TransfersService), mismo payload y misma lógica que CreateTransferModal.tsx.
      const payload: any = {
        fromAccountId: transferForm.cuentaOrigenId,
        toAccountId: transferForm.cuentaDestinoId,
        amount: Number(transferForm.amount),
        concept: transferForm.concept,
        tipo: transferForm.tipo,
        referencia: transferForm.referencia,
      };
      if (transferForm.tipo === "INTERCOMPAÑIA") {
        payload.empresaOrigenId = transferForm.empresaOrigenId;
        payload.empresaDestinoId = transferForm.empresaDestinoId;
        payload.motivo = transferForm.motivo;
      }
      await api.post("/transfers", payload);
      setError("");
      alert(
        transferForm.tipo === "INTERCOMPAÑIA"
          ? "Traslado intercompañía creado — queda pendiente de autorización"
          : "Traslado realizado exitosamente",
      );
      setTransferForm({
        tipo: "INTERNA",
        cuentaOrigenId: "",
        cuentaDestinoId: "",
        amount: "",
        concept: "",
        referencia: "",
        empresaOrigenId: "",
        empresaDestinoId: "",
        motivo: "",
      });
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible realizar el traslado");
    }
  }

  async function handleAlertConfigSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.put("/treasury/alert-config", {
        saldoMinimo: Number(alertForm.saldoMinimo),
        diasAnticipacionAlerta: Number(alertForm.diasAnticipacionAlerta),
      });
      alert("Configuración de alertas guardada exitosamente");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible guardar la configuración");
    }
  }

  const enMarco = usePestanasPagina(PESTANAS, activeTab, (id) => setActiveTab(id as TabType));

  return (
    <MainLayout>
        <div className="pagina-llena space-y-6 px-6 py-4">
        <FilaTitulo className="flex items-center justify-between" titulo={(
          <div>
            <h1 className="text-3xl font-bold text-content-1">Tesorería</h1>
            <p className="text-content-2" style={{ fontSize: '14px' }}>Gestión financiera integral</p>
          </div>
        )}>
          <select
            aria-label="Periodo"
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodType)}
            className="px-4 py-2 text-sm font-medium"
            style={{
              backgroundColor: 'rgb(var(--border))',
              color: 'rgb(var(--text-1))',
              borderRadius: '4px',
              border: '1px solid rgb(var(--border))',
            }}
          >
            <option value="week">Semana</option>
            <option value="month">Mes</option>
            <option value="quarter">Trimestre</option>
          </select>
        </FilaTitulo>

      {error && (
        <div style={{ backgroundColor: 'rgb(var(--border))', border: '1px solid rgb(var(--danger))', borderRadius: '6px', padding: '16px', color: 'rgb(var(--text-1))' }}>
          {error}
        </div>
      )}

      {/* Tabs: con el marco nuevo van en la barra de arriba */}
      {!enMarco && (
      <div className="flex gap-2 border-b overflow-x-auto" style={{ borderColor: 'rgb(var(--border))' }}>
        {PESTANAS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as TabType)}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            className={`px-4 py-2 font-medium transition-colors text-sm bg-transparent border-b-2 ${activeTab === tab.id ? 'text-content-1 border-current' : 'text-content-2 border-transparent hover:text-content-1'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      )}

      <div className="llena rueda">
      {loading ? (
        <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px', color: 'rgb(var(--text-2))' }}>
          Cargando...
        </div>
      ) : (
        <>
          {/* TAB 1: Resumen - 4 KPIs + Gráfica + Próximos vencimientos + Alertas */}
          {activeTab === "resumen" && executiveSummary && (
            <div className="space-y-6 llena-col h-full">
              {/* Executive KPIs */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <ExecutiveKPI
                  label="Saldo Total"
                  value={pesosKpi(executiveSummary.totalBalance)}
                  context="Liquidez total consolidada"
                  trend={tendenciaMes(executiveSummary.comparison?.netChangePercent).trend}
                  trendValue={tendenciaMes(executiveSummary.comparison?.netChangePercent).texto}
                />
                <ExecutiveKPI
                  label="Ingresos del Período"
                  value={pesosKpi(executiveSummary.monthlyFlow?.income)}
                  context="Total ingresos del período"
                />
                <ExecutiveKPI
                  label="Egresos del Período"
                  value={pesosKpi(executiveSummary.monthlyFlow?.expense)}
                  context="Total egresos del período"
                />
                <ExecutiveKPI
                  label="Flujo Neto"
                  value={pesosKpi(executiveSummary.monthlyFlow?.net)}
                  context="Diferencia ingresos - egresos"
                  trend={executiveSummary.monthlyFlow?.net >= 0 ? 'up' : 'down'}
                />
              </div>

              <div className="llena grid grid-cols-1 lg:grid-cols-3 gap-3">
              {/* Gráfica flujo proyectado */}
              {cashFlow && (
                <div className="lg:col-span-2 flex flex-col min-h-0" style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '16px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Flujo de Caja Proyectado (30 días)</h3>
                  <div className="llena" style={enMarco ? { minHeight: 220 } : { height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={cashFlow.dailyForecast}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        stroke="rgb(var(--text-2))"
                        tick={{ fill: 'rgb(var(--text-2))' }}
                        tickFormatter={(value) => new Date(value).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}
                      />
                      <YAxis width={72} 
                        stroke="rgb(var(--text-2))"
                        tick={{ fill: 'rgb(var(--text-2))' }}
                        tickFormatter={(value) => `$${value}`}
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'rgb(var(--surface-2))', border: '1px solid rgb(var(--border))', borderRadius: '4px', color: 'rgb(var(--text-1))' }}
                        labelStyle={{ color: 'rgb(var(--text-1))' }}
                        formatter={(value: number) => `$${value.toFixed(2)}`}
                        labelFormatter={(value) => new Date(value).toLocaleDateString('es-ES')}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="income" 
                        stackId="1"
                        stroke="rgb(var(--text-2))" 
                        fill="rgb(var(--text-2))" 
                        fillOpacity={0.2}
                        name="Ingresos"
                      />
                      <Area 
                        type="monotone" 
                        dataKey="expense" 
                        stackId="2"
                        stroke="rgb(var(--danger))" 
                        fill="rgb(var(--danger))" 
                        fillOpacity={0.2}
                        name="Egresos"
                      />
                      <Line 
                        type="monotone" 
                        dataKey="balance" 
                        stroke="rgb(var(--ok))" 
                        strokeWidth={2}
                        name="Saldo"
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="rueda space-y-3">
              {/* Próximos 5 vencimientos CxP */}
              {alerts?.upcomingAlerts?.length > 0 && (
                <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Próximos 5 Vencimientos (CxP)</h3>
                  <div className="space-y-2">
                    {alerts.upcomingAlerts
                      .sort((a: any, b: any) => a.daysUntil - b.daysUntil)
                      .slice(0, 5)
                      .map((alert: any, index: number) => (
                        <div 
                          key={index} 
                          className="flex items-center justify-between p-3 transition-colors"
                          style={{ backgroundColor: 'rgb(var(--bg))', borderRadius: '4px', border: '1px solid rgb(var(--border))' }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--surface-2))'}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--bg))'}
                        >
                          <div className="flex items-center gap-3">
                            <div style={{
                              width: '12px',
                              height: '12px',
                              borderRadius: '50%',
                              backgroundColor: alert.daysUntil < 7 ? 'rgb(var(--danger))' : alert.daysUntil < 15 ? 'rgb(var(--warn))' : 'rgb(var(--ok))'
                            }} />
                            <div>
                              <p style={{ fontWeight: 500, color: 'rgb(var(--text-1))' }}>{alert.concept || alert.message}</p>
                              <p style={{ fontSize: '13px', color: 'rgb(var(--text-2))' }}>
                                ${Number(alert.amount).toFixed(2)} - En {alert.daysUntil} días
                              </p>
                            </div>
                          </div>
                          <span style={{
                            fontSize: '12px',
                            fontWeight: 600,
                            padding: '4px 8px',
                            borderRadius: '4px',
                            backgroundColor: alert.daysUntil < 7 ? 'rgb(var(--border))' : alert.daysUntil < 15 ? 'rgb(var(--border))' : 'rgb(var(--border))',
                            color: alert.daysUntil < 7 ? 'rgb(var(--danger))' : alert.daysUntil < 15 ? 'rgb(var(--warn))' : 'rgb(var(--ok))',
                          }}>
                            {alert.daysUntil < 7 ? "CRÍTICO" : alert.daysUntil < 15 ? "ADVERTENCIA" : "PROGRAMADO"}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Alertas activas */}
              {alerts && (
                <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Alertas Activas</h3>
                  <div className="grid grid-cols-1 gap-2">
                    {alerts.lowBalanceAccounts?.length > 0 && (
                      <div style={{ padding: '16px', borderRadius: '4px', backgroundColor: 'rgb(var(--bg))', border: '1px solid rgb(var(--danger))' }}>
                        <p style={{ color: 'rgb(var(--danger))', fontWeight: 600 }}>🏦 Saldo Bajo: {alerts.lowBalanceAccounts.length}</p>
                      </div>
                    )}
                    {alerts.overdueAlerts?.length > 0 && (
                      <div style={{ padding: '16px', borderRadius: '4px', backgroundColor: 'rgb(var(--bg))', border: '1px solid rgb(var(--danger))' }}>
                        <p style={{ color: 'rgb(var(--danger))', fontWeight: 600 }}>📄 Vencidos: {alerts.overdueAlerts.length}</p>
                      </div>
                    )}
                    {alerts.pendingAlerts?.length > 0 && (
                      <div style={{ padding: '16px', borderRadius: '4px', backgroundColor: 'rgb(var(--bg))', border: '1px solid rgb(var(--warn))' }}>
                        <p style={{ color: 'rgb(var(--warn))', fontWeight: 600 }}>💸 Pendientes: {alerts.pendingAlerts.length}</p>
                      </div>
                    )}
                  </div>
                  {alerts.totalAlerts === 0 && (
                    <p style={{ color: 'rgb(var(--ok))', textAlign: 'center', padding: '16px' }}>✅ No hay alertas activas</p>
                  )}
                </div>
              )}
              </div>
              </div>
            </div>
          )}

          {/* TAB 2: Posición Bancaria - Tabla con botón transferir */}
          {activeTab === "posicion" && bankPosition && (
            <div className="space-y-6">
              {/* Resumen */}
              <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px' }}>
                <p style={{ fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '8px', letterSpacing: '0.05em' }}>TOTAL CONSOLIDADO</p>
                <p style={{ fontSize: '36px', fontWeight: 600, color: 'rgb(var(--text-1))', fontFamily: 'monospace' }}>
                  ${Number(bankPosition.totalBalance || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>

              {/* Tabla de cuentas */}
              <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', overflow: 'hidden' }} className="sin-recorte">
                <h3 style={{ padding: '16px 24px', fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))' }}>Posición por Cuenta</h3>
                <div className="overflow-x-auto sin-recorte">
                  <table className="w-full min-w-[700px]">
                    <thead style={{ backgroundColor: 'rgb(var(--bg))', borderBottom: '1px solid rgb(var(--border))' }}>
                      <tr>
                        <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Cuenta</th>
                        <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Banco</th>
                        <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Saldo</th>
                        <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Variación Hoy</th>
                        <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Status</th>
                        <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bankPosition.accounts?.map((account: any, index: number) => (
                        <tr 
                          key={account.id} 
                          style={{ 
                            backgroundColor: index % 2 === 0 ? 'rgb(var(--bg))' : 'rgb(var(--bg))',
                            borderBottom: index < bankPosition.accounts.length - 1 ? '1px solid rgb(var(--border))' : 'none',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--surface-2))'}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = index % 2 === 0 ? 'rgb(var(--bg))' : 'rgb(var(--bg))'}
                        >
                          <td style={{ padding: '12px 16px' }}>
                            <p style={{ fontWeight: 500, color: 'rgb(var(--text-1))', fontSize: '13px' }}>{account.name}</p>
                            <p style={{ fontSize: '12px', color: 'rgb(var(--text-3))' }}>{account.accountNumber}</p>
                          </td>
                          <td style={{ padding: '12px 16px', fontSize: '13px', color: 'rgb(var(--text-2))' }}>{account.bank}</td>
                          <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: 'rgb(var(--text-1))', fontSize: '13px' }}>
                            ${Number(account.balance).toFixed(2)}
                          </td>
                          <td style={{ 
                            padding: '12px 16px', 
                            textAlign: 'right', 
                            fontSize: '13px', 
                            fontWeight: 600,
                            color: account.todayNet >= 0 ? 'rgb(var(--ok))' : 'rgb(var(--danger))'
                          }}>
                            {account.todayNet >= 0 ? "+" : ""}${Number(account.todayNet).toFixed(2)}
                          </td>
                          <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                            <span style={{
                              padding: '4px 8px',
                              borderRadius: '4px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: account.balance >= 0 ? 'rgb(var(--bg))' : 'rgb(var(--bg))',
                              color: account.balance >= 0 ? 'rgb(var(--ok))' : 'rgb(var(--danger))',
                              border: `1px solid ${account.balance >= 0 ? 'rgb(var(--ok))' : 'rgb(var(--danger))'}`
                            }}>
                              {account.balance >= 0 ? "ACTIVO" : "NEGATIVO"}
                            </span>
                          </td>
                          <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                            <button
                              onClick={() => setActiveTab("traslados")}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: 600,
                                backgroundColor: 'rgb(var(--btn))',
                                color: 'rgb(var(--on-solid))',
                                border: '1px solid rgb(var(--btn))',
                              }}
                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn-hover))'}
                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn))'}
                            >
                              Transferir
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot style={{ backgroundColor: 'rgb(var(--bg))', borderTop: '1px solid rgb(var(--border))' }}>
                      <tr>
                        <td colSpan={2} style={{ padding: '12px 16px', fontWeight: 600, color: 'rgb(var(--text-1))', fontSize: '13px' }}>Total</td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: 'rgb(var(--text-1))', fontSize: '14px' }}>
                          ${Number(bankPosition.totalBalance || 0).toFixed(2)}
                        </td>
                        <td style={{ 
                          padding: '12px 16px', 
                          textAlign: 'right', 
                          fontWeight: 700, 
                          fontSize: '14px',
                          color: (bankPosition.totalTodayIncome - bankPosition.totalTodayExpense) >= 0 ? 'rgb(var(--ok))' : 'rgb(var(--danger))'
                        }}>
                          ${(bankPosition.totalTodayIncome - bankPosition.totalTodayExpense).toFixed(2)}
                        </td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Traslado de Fondos - Form e historial */}
          {activeTab === "traslados" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Formulario de traslado */}
                <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Nuevo Traslado</h3>
                  <form onSubmit={handleTransferSubmit} className="space-y-4">
                    {/* Mismo criterio que CreateTransferModal.tsx: solo ADMIN/SOPORTE puede
                        siquiera elegir INTERCOMPAÑIA — el resto de los roles solo hace
                        traslados internos. */}
                    {isAdminOrSoporte && (
                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Tipo de Traslado</label>
                        <select
                          value={transferForm.tipo}
                          onChange={(e) => setTransferForm({ ...transferForm, tipo: e.target.value as any })}
                          className="w-full" style={{
                          backgroundColor: 'rgb(var(--bg))',
                          color: 'rgb(var(--text-1))',
                          borderRadius: '4px',
                          border: '1px solid rgb(var(--border))',
                          padding: '10px 12px',
                          fontSize: '13px',
                        }}>
                          <option value="INTERNA">Traslado Interno</option>
                          <option value="INTERCOMPAÑIA">Traslado Intercompañía</option>
                        </select>
                      </div>
                    )}
                    {transferForm.tipo === "INTERCOMPAÑIA" && isAdminOrSoporte && (
                      <>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Empresa Origen</label>
                          <select
                            value={transferForm.empresaOrigenId}
                            onChange={(e) => setTransferForm({ ...transferForm, empresaOrigenId: e.target.value })}
                            required
                            className="w-full" style={{
                            backgroundColor: 'rgb(var(--bg))',
                            color: 'rgb(var(--text-1))',
                            borderRadius: '4px',
                            border: '1px solid rgb(var(--border))',
                            padding: '10px 12px',
                            fontSize: '13px',
                          }}>
                            <option value="">Seleccionar empresa origen</option>
                            {transferCompanies.map((comp: any) => (
                              <option key={comp.id} value={comp.id}>{comp.legalName || comp.tradeName}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Empresa Destino</label>
                          <select
                            value={transferForm.empresaDestinoId}
                            onChange={(e) => setTransferForm({ ...transferForm, empresaDestinoId: e.target.value })}
                            required
                            className="w-full" style={{
                            backgroundColor: 'rgb(var(--bg))',
                            color: 'rgb(var(--text-1))',
                            borderRadius: '4px',
                            border: '1px solid rgb(var(--border))',
                            padding: '10px 12px',
                            fontSize: '13px',
                          }}>
                            <option value="">Seleccionar empresa destino</option>
                            {transferCompanies.map((comp: any) => (
                              <option key={comp.id} value={comp.id}>{comp.legalName || comp.tradeName}</option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Cuenta Origen</label>
                      <select 
                        value={transferForm.cuentaOrigenId}
                        onChange={(e) => setTransferForm({ ...transferForm, cuentaOrigenId: e.target.value })}
                        className="w-full" style={{
                        backgroundColor: 'rgb(var(--bg))',
                        color: 'rgb(var(--text-1))',
                        borderRadius: '4px',
                        border: '1px solid rgb(var(--border))',
                        padding: '10px 12px',
                        fontSize: '13px',
                      }}>
                        <option value="">Seleccionar cuenta</option>
                        {banks.map((bank: any) => (
                          <option key={bank.id} value={bank.id}>
                            {bank.name} - ${Number(bank.balance).toFixed(2)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Cuenta Destino</label>
                      <select 
                        value={transferForm.cuentaDestinoId}
                        onChange={(e) => setTransferForm({ ...transferForm, cuentaDestinoId: e.target.value })}
                        className="w-full" style={{
                        backgroundColor: 'rgb(var(--bg))',
                        color: 'rgb(var(--text-1))',
                        borderRadius: '4px',
                        border: '1px solid rgb(var(--border))',
                        padding: '10px 12px',
                        fontSize: '13px',
                      }}>
                        <option value="">Seleccionar cuenta</option>
                        {banks.map((bank: any) => (
                          <option key={bank.id} value={bank.id}>
                            {bank.name} - ${Number(bank.balance).toFixed(2)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Monto</label>
                      <input
                        type="number"
                        step="0.01"
                        value={transferForm.amount}
                        onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                        placeholder="0.00"
                        required
                        style={{
                          width: '100%',
                          backgroundColor: 'rgb(var(--bg))',
                          color: 'rgb(var(--text-1))',
                          borderRadius: '4px',
                          border: '1px solid rgb(var(--border))',
                          padding: '10px 12px',
                          fontSize: '13px',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Concepto</label>
                      <input
                        type="text"
                        value={transferForm.concept}
                        onChange={(e) => setTransferForm({ ...transferForm, concept: e.target.value })}
                        placeholder="Descripción del traslado"
                        required
                        style={{
                          width: '100%',
                          backgroundColor: 'rgb(var(--bg))',
                          color: 'rgb(var(--text-1))',
                          borderRadius: '4px',
                          border: '1px solid rgb(var(--border))',
                          padding: '10px 12px',
                          fontSize: '13px',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Referencia (opcional)</label>
                      <input
                        type="text"
                        value={transferForm.referencia}
                        onChange={(e) => setTransferForm({ ...transferForm, referencia: e.target.value })}
                        placeholder="Número de referencia"
                        style={{
                          width: '100%',
                          backgroundColor: 'rgb(var(--bg))',
                          color: 'rgb(var(--text-1))',
                          borderRadius: '4px',
                          border: '1px solid rgb(var(--border))',
                          padding: '10px 12px',
                          fontSize: '13px',
                        }}
                      />
                    </div>
                    {transferForm.tipo === "INTERCOMPAÑIA" && (
                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Motivo del traslado (opcional)</label>
                        <input
                          type="text"
                          value={transferForm.motivo}
                          onChange={(e) => setTransferForm({ ...transferForm, motivo: e.target.value })}
                          placeholder="Motivo del traslado intercompañía"
                          style={{
                            width: '100%',
                            backgroundColor: 'rgb(var(--bg))',
                            color: 'rgb(var(--text-1))',
                            borderRadius: '4px',
                            border: '1px solid rgb(var(--border))',
                            padding: '10px 12px',
                            fontSize: '13px',
                          }}
                        />
                      </div>
                    )}
                    {puedeCrearTes && (<button
                      type="submit"
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderRadius: '4px',
                        backgroundColor: 'rgb(var(--btn))',
                        color: 'rgb(var(--on-solid))',
                        border: '1px solid rgb(var(--btn))',
                        fontSize: '14px',
                        fontWeight: 600,
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn-hover))'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn))'}
                    >
                      Realizar Traslado
                    </button>)}
                  </form>
                </div>

                {/* Historial reciente */}
                <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Historial de Traslados</h3>
                  <div className="space-y-2">
                    {transferHistory.length === 0 ? (
                      <p style={{ color: 'rgb(var(--text-3))', textAlign: 'center', padding: '32px' }}>No hay traslados recientes</p>
                    ) : (
                      transferHistory.map((t: any) => (
                        <div key={t.id} style={{ padding: '12px', borderRadius: '4px', border: '1px solid rgb(var(--border))', backgroundColor: 'rgb(var(--bg))' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              <span style={{ color: 'rgb(var(--text-1))', fontSize: '14px', fontWeight: 500 }}>
                                ${Number(t.amount).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                              </span>
                              <span style={{ marginLeft: '8px', fontSize: '12px', padding: '2px 6px', borderRadius: '4px', backgroundColor: t.tipo === 'INTERNA' ? 'rgb(var(--chip))' : 'rgb(var(--surface-2))', color: t.tipo === 'INTERNA' ? 'rgb(var(--link))' : 'rgb(var(--text-2))' }}>
                                {t.tipo === 'INTERNA' ? 'Interno' : 'Intercompañía'}
                              </span>
                            </div>
                            <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '4px',
                              backgroundColor: t.status === 'AUTORIZADA' ? 'rgb(var(--ok-soft))' : t.status === 'RECHAZADA' ? 'rgb(var(--danger-soft))' : 'rgb(var(--warn) / 0.14)',
                              color: t.status === 'AUTORIZADA' ? 'rgb(var(--ok))' : t.status === 'RECHAZADA' ? 'rgb(var(--danger))' : 'rgb(var(--warn))'
                            }}>
                              {t.status}
                            </span>
                          </div>
                          <p style={{ color: 'rgb(var(--text-3))', fontSize: '12px', marginTop: '4px' }}>
                            {getTransferAccountName(t.fromAccountId)} → {getTransferAccountName(t.toAccountId)}
                          </p>
                          <p style={{ color: 'rgb(var(--text-3))', fontSize: '12px', marginTop: '2px' }}>
                            {t.concept || 'Sin concepto'} · {new Date(t.createdAt).toLocaleDateString('es-MX')}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CxP - Facturas por pagar con sub-secciones */}
          {activeTab === "cxp" && (
            <div className="space-y-6">
              <div className="flex gap-4 border-b" style={{ borderColor: 'rgb(var(--border))' }}>
                <button 
                  onClick={() => setShowScheduledPayments(!showScheduledPayments)}
                  className="px-4 py-2 font-medium transition-colors text-sm"
                  style={{
                    color: 'rgb(var(--text-2))',
                    borderBottom: '2px solid transparent',
                    backgroundColor: 'transparent',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'rgb(var(--text-1))'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'rgb(var(--text-2))'}
                >
                  Pagos programados {showScheduledPayments ? '▼' : '▶'}
                </button>
              </div>

              {/* SECCIÓN 1: Facturas pendientes de pago */}
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Facturas pendientes de pago</h3>
                {accountsPayable.length === 0 ? (
                  <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '32px', textAlign: 'center', color: 'rgb(var(--text-3))' }}>
                    No hay facturas pendientes de pago
                  </div>
                ) : (
                  <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px' }}>
                    <div className="sin-recorte" style={{ overflowX: 'auto' }}>
                    <table className="w-full" style={{ minWidth: '700px' }}>
                      <thead style={{ backgroundColor: 'rgb(var(--bg))', borderBottom: '1px solid rgb(var(--border))' }}>
                        <tr>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Proveedor</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Factura #</th>
                          <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Saldo pendiente</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Vencimiento</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Días restantes</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Status</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {accountsPayable.map((cxp: any, index: number) => {
                          const daysRemaining = cxp.diasHastaVencimiento || 0;
                          const urgencyColor = daysRemaining < 0 ? 'rgb(var(--danger))' : daysRemaining < 7 ? 'rgb(var(--danger))' : daysRemaining < 15 ? 'rgb(var(--warn))' : 'rgb(var(--ok))';
                          const urgencyBorder = daysRemaining < 0 ? 'rgb(var(--danger))' : daysRemaining < 7 ? 'rgb(var(--danger))' : daysRemaining < 15 ? 'rgb(var(--warn))' : 'rgb(var(--ok))';
                          const saldoPendiente = Number(cxp.saldoPendiente || 0).toFixed(2);
                          return (
                            <tr 
                              key={cxp.id}
                              style={{ 
                                backgroundColor: index % 2 === 0 ? 'rgb(var(--bg))' : 'rgb(var(--bg))',
                                borderBottom: index < accountsPayable.length - 1 ? '1px solid rgb(var(--border))' : 'none',
                              }}
                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--surface-2))'}
                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = index % 2 === 0 ? 'rgb(var(--bg))' : 'rgb(var(--bg))'}
                            >
                              <td style={{ padding: '12px 16px', fontSize: '13px', color: 'rgb(var(--text-1))' }}>{cxp.supplierName || 'N/A'}</td>
                              <td style={{ padding: '12px 16px', fontSize: '13px', color: 'rgb(var(--text-1))' }}>{cxp.numero || 'Sin número'}</td>
                              <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: 'rgb(var(--text-1))', fontSize: '13px' }}>${saldoPendiente}</td>
                              <td style={{ padding: '12px 16px', fontSize: '13px', color: 'rgb(var(--text-2))' }}>{cxp.fechaVencimiento ? new Date(cxp.fechaVencimiento).toLocaleDateString() : 'Sin fecha'}</td>
                              <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                <span style={{
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  backgroundColor: 'rgb(var(--bg))',
                                  color: urgencyColor,
                                  border: `1px solid ${urgencyBorder}`
                                }}>
                                  {daysRemaining} días
                                </span>
                              </td>
                              <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                <span style={{
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  backgroundColor: 'rgb(var(--bg))',
                                  color: 'rgb(var(--text-2))',
                                  border: '1px solid rgb(var(--border))'
                                }}>{cxp.status}</span>
                              </td>
                              <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                {/* "Programar pago" se quitó: no existe programación de pagos en el backend. */}
                                {puedeCrearTes && (<button 
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: '4px',
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    backgroundColor: 'rgb(var(--btn))',
                                    color: 'rgb(var(--on-solid))',
                                    border: '1px solid rgb(var(--btn))',
                                  }}
                                  onClick={() => navigate(rutaPagarFactura(cxp.id))}
                                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn-hover))'}
                                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn))'}
                                >
                                  Pagar ahora
                                </button>)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    </div>
                  </div>
                )}
              </div>

              {/* SECCIÓN 2: Pagos programados (toggle) */}
              {showScheduledPayments && (
                <div style={{ borderTop: '1px solid rgb(var(--border))', paddingTop: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Pagos programados</h3>
                  <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '32px', textAlign: 'center', color: 'rgb(var(--text-3))' }}>
                    No hay pagos programados
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: ingresos YA cobrados (últimos 90 días). No son cuentas por cobrar pendientes: el sistema aún no tiene facturas de venta a crédito. */}
          {activeTab === "cxc" && (
            <div className="space-y-6">
              <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '4px' }}>Ingresos cobrados (últimos 90 días)</h3>
              <p className="text-content-2" style={{ fontSize: '12px', marginTop: 0, marginBottom: '16px' }}>Son cobros que ya entraron a tus cuentas, no saldos pendientes de clientes.</p>

              {accountsReceivable.length === 0 ? (
                <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '32px', textAlign: 'center', color: 'rgb(var(--text-3))' }}>
                  No hay ingresos cobrados en los últimos 90 días
                </div>
              ) : (
                <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px' }}>
                  <div className="sin-recorte" style={{ overflowX: 'auto' }}>
                  <table className="w-full" style={{ minWidth: '600px' }}>
                    <thead style={{ backgroundColor: 'rgb(var(--bg))', borderBottom: '1px solid rgb(var(--border))' }}>
                      <tr>
                        <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Concepto</th>
                        <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Monto</th>
                        <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Fecha de cobro</th>
                        <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Hace</th>
                        <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: 600, color: 'rgb(var(--text-3))', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accountsReceivable.map((cxc: any, index: number) => (
                        <tr 
                          key={cxc.id}
                          style={{ 
                            backgroundColor: index % 2 === 0 ? 'rgb(var(--bg))' : 'rgb(var(--bg))',
                            borderBottom: index < accountsReceivable.length - 1 ? '1px solid rgb(var(--border))' : 'none',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--surface-2))'}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = index % 2 === 0 ? 'rgb(var(--bg))' : 'rgb(var(--bg))'}
                        >
                          <td style={{ padding: '12px 16px', fontSize: '13px', color: 'rgb(var(--text-1))' }}>{cxc.concepto}</td>
                          <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: 'rgb(var(--text-1))', fontSize: '13px' }}>
                            ${Number(cxc.monto).toFixed(2)}
                          </td>
                          <td style={{ padding: '12px 16px', fontSize: '13px', color: 'rgb(var(--text-2))' }}>
                            {new Date(cxc.fechaCobro ?? cxc.fechaEsperada).toLocaleDateString('es-MX')}
                          </td>
                          <td style={{ padding: '12px 16px', textAlign: 'center', fontSize: '13px', color: 'rgb(var(--text-2))' }}>
                            {cxc.diasDesdeCobro ?? Math.abs(cxc.diasHastaCobro ?? 0)} días
                          </td>
                          <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                            <span style={{
                              padding: '4px 8px',
                              borderRadius: '4px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: 'rgb(var(--bg))',
                              color: 'rgb(var(--text-2))',
                              border: '1px solid rgb(var(--border))'
                            }}>
                              Cobrado
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: Alertas - Configuración y alertas activas */}
          {activeTab === "alertas" && (
            <div className="space-y-6">
              {/* Configuración de alertas */}
              <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--text-1))', marginBottom: '16px' }}>Configuración de Alertas</h3>
                <form onSubmit={handleAlertConfigSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Saldo Mínimo ($)</label>
                    <input
                      type="number"
                      value={alertForm.saldoMinimo}
                      onChange={(e) => setAlertForm({ ...alertForm, saldoMinimo: e.target.value })}
                      placeholder={alertConfig?.saldoMinimo || 0}
                      required
                      style={{
                        width: '100%',
                        backgroundColor: 'rgb(var(--bg))',
                        color: 'rgb(var(--text-1))',
                        borderRadius: '4px',
                        border: '1px solid rgb(var(--border))',
                        padding: '10px 12px',
                        fontSize: '13px',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Días Anticipación</label>
                    <input
                      type="number"
                      value={alertForm.diasAnticipacionAlerta}
                      onChange={(e) => setAlertForm({ ...alertForm, diasAnticipacionAlerta: e.target.value })}
                      placeholder={alertConfig?.diasAnticipacionAlerta || 7}
                      required
                      style={{
                        width: '100%',
                        backgroundColor: 'rgb(var(--bg))',
                        color: 'rgb(var(--text-1))',
                        borderRadius: '4px',
                        border: '1px solid rgb(var(--border))',
                        padding: '10px 12px',
                        fontSize: '13px',
                      }}
                    />
                  </div>
                  <div className="flex items-end">
                    {puedeEditarTes && (<button 
                      type="submit"
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderRadius: '4px',
                        backgroundColor: 'rgb(var(--btn))',
                        color: 'rgb(var(--on-solid))',
                        border: '1px solid rgb(var(--btn))',
                        fontSize: '14px',
                        fontWeight: 600,
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn-hover))'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--btn))'}
                    >
                      Guardar Configuración
                    </button>)}
                  </div>
                </form>
              </div>

              {/* Alertas activas */}
              {alerts && (
                <div className="space-y-4">
                  {alerts.lowBalanceAccounts?.length > 0 && (
                    <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--danger))', borderRadius: '6px', padding: '24px' }}>
                      <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'rgb(var(--danger))', marginBottom: '16px' }}>⚠️ Cuentas con Saldo Bajo</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {alerts.lowBalanceAccounts.map((alert: any, index: number) => (
                          <div key={index} style={{ padding: '16px', borderRadius: '4px', backgroundColor: 'rgb(var(--bg))', border: '1px solid rgb(var(--danger))' }}>
                            <div className="flex items-center gap-3 mb-2">
                              <span className="text-2xl">🏦</span>
                              <div>
                                <p className="font-medium text-white">{alert.account}</p>
                                <p className="text-sm text-red-300">Saldo: ${Number(alert.balance).toFixed(2)}</p>
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-red-400">ALTA URGENCIA</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Facturas vencidas y transferencias pendientes: lista densa a dos columnas (BloqueAlertas), siempre visible; sin alertas muestra un estado vacío de una línea */}
                  <BloqueAlertas
                    titulo="Facturas vencidas"
                    subtitulo="Concepto, monto y días de vencida; las más antiguas primero."
                    tono="danger"
                    singular="factura"
                    plural="facturas"
                    adjetivo="vencida"
                    vacio="Sin facturas vencidas."
                    filas={filasDeAlertas(alerts.overdueAlerts)}
                  />
                  <BloqueAlertas
                    titulo="Transferencias pendientes"
                    subtitulo="Concepto, monto y días pendiente de autorización."
                    tono="warn"
                    singular="transferencia"
                    plural="transferencias"
                    adjetivo="pendiente"
                    vacio="Sin transferencias pendientes."
                    filas={filasDeAlertas(alerts.pendingAlerts)}
                  />
                </div>
              )}
            </div>
          )}
          {/* TAB: Antigüedad de Saldos */}
          {activeTab === "antiguedad" && (
            <div className="space-y-6">
              {!agingReport ? (
                <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '32px', textAlign: 'center', color: 'rgb(var(--text-3))' }}>
                  Sin datos de antigüedad disponibles
                </div>
              ) : (
                <>
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: "0–30 días", key: "bucket0_30", color: "rgb(var(--ok))" },
                      { label: "31–60 días", key: "bucket31_60", color: "rgb(var(--warn))" },
                      { label: "61–90 días", key: "bucket61_90", color: "rgb(var(--danger) / 0.7)" },
                      { label: "+90 días", key: "bucket90plus", color: "rgb(var(--danger))" },
                    ].map(({ label, key, color }) => (
                      <div key={key} style={{ backgroundColor: 'rgb(var(--surface-1))', border: `1px solid ${color}44`, borderRadius: '6px', padding: '20px' }}>
                        <p style={{ fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
                        <p style={{ fontSize: '24px', fontWeight: 700, color, fontFamily: 'monospace' }}>
                          ${Number(agingReport[key] ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Tabla de detalle */}
                  <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px' }}>
                    <h3 style={{ padding: '16px 24px', fontSize: '14px', fontWeight: 600, color: 'rgb(var(--text-1))', borderBottom: '1px solid rgb(var(--border))' }}>Detalle de antigüedad</h3>
                    {(agingReport.items ?? []).length === 0 ? (
                      <div style={{ padding: '32px', textAlign: 'center', color: 'rgb(var(--text-3))' }}>Sin facturas vencidas</div>
                    ) : (
                      <table className="w-full text-sm">
                        <thead style={{ backgroundColor: 'rgb(var(--bg))' }}>
                          <tr>
                            {["Proveedor", "Folio", "Monto", "Días vencido", "Fecha vencimiento"].map((h) => (
                              <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '12px', color: 'rgb(var(--text-3))', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(agingReport.items ?? []).map((item: any, i: number) => {
                            const days = Number(item.diasVencido ?? 0);
                            const color = days <= 30 ? 'rgb(var(--ok))' : days <= 60 ? 'rgb(var(--warn))' : days <= 90 ? 'rgb(var(--danger) / 0.7)' : 'rgb(var(--danger))';
                            return (
                              <tr key={i} style={{ borderTop: '1px solid rgb(var(--border))' }}>
                                <td style={{ padding: '10px 16px', color: 'rgb(var(--text-1))' }}>{item.proveedor ?? item.supplierName ?? '—'}</td>
                                <td style={{ padding: '10px 16px', color: 'rgb(var(--text-2))' }}>{item.folio ?? item.numero ?? '—'}</td>
                                <td style={{ padding: '10px 16px', color: 'rgb(var(--text-1))', fontWeight: 600 }}>${Number(item.monto ?? item.saldoPendiente ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
                                <td style={{ padding: '10px 16px' }}>
                                  <span style={{ padding: '2px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 600, backgroundColor: color + '22', color }}>{days} días</span>
                                </td>
                                <td style={{ padding: '10px 16px', color: 'rgb(var(--text-2))' }}>{item.fechaVencimiento ? new Date(item.fechaVencimiento).toLocaleDateString('es-MX') : '—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB: Depósitos en Tránsito */}
          {activeTab === "depositos" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Lista de turnos con efectivo pendiente */}
              <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', overflow: 'hidden' }} className="sin-recorte">
                <h3 style={{ padding: '16px 24px', fontSize: '14px', fontWeight: 600, color: 'rgb(var(--text-1))', borderBottom: '1px solid rgb(var(--border))' }}>Turnos con efectivo pendiente</h3>
                {pendingDeposits.length === 0 ? (
                  <div style={{ padding: '32px', textAlign: 'center', color: 'rgb(var(--text-3))' }}>Sin depósitos pendientes</div>
                ) : (
                  <div>
                    {pendingDeposits.map((shift: any) => (
                      <div
                        key={shift.id}
                        onClick={() => { setSelectedShift(shift); setDepositBankId(""); setDepositAmountTreas(String(shift.totalEfectivo ?? shift.montoDepositar ?? "")); }}
                        style={{
                          padding: '16px 24px',
                          borderBottom: '1px solid rgb(var(--border))',
                          cursor: 'pointer',
                          backgroundColor: selectedShift?.id === shift.id ? 'rgb(var(--surface-2))' : 'transparent',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgb(var(--surface-2))'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = selectedShift?.id === shift.id ? 'rgb(var(--surface-2))' : 'transparent'}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p style={{ fontWeight: 600, color: 'rgb(var(--text-1))', fontSize: '13px' }}>{nombreUsuario(shift.cajero, directorioUsuarios, shift.cashierName ?? 'Cajero')}</p>
                            <p style={{ fontSize: '12px', color: 'rgb(var(--text-3))' }}>{shift.fecha ? new Date(shift.fecha).toLocaleDateString('es-MX') : '—'}</p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontWeight: 700, color: 'rgb(var(--ok))', fontFamily: 'monospace' }}>${Number(shift.totalEfectivo ?? shift.montoDepositar ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</p>
                            <p style={{ fontSize: '12px', color: 'rgb(var(--text-3))' }}>a depositar</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Panel derecho: detalle + confirmación */}
              <div style={{ backgroundColor: 'rgb(var(--surface-1))', border: '1px solid rgb(var(--border))', borderRadius: '6px', padding: '24px' }}>
                {!selectedShift ? (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgb(var(--text-3))', minHeight: '200px' }}>
                    Selecciona un turno para ver el detalle
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'rgb(var(--text-1))' }}>Detalle del turno</h3>

                    {/* Arqueo */}
                    <div style={{ backgroundColor: 'rgb(var(--bg))', borderRadius: '6px', padding: '16px' }} className="space-y-2">
                      {[
                        { label: "Cajero", value: nombreUsuario(selectedShift.cajero, directorioUsuarios, selectedShift.cashierName ?? '—') },
                        { label: "Fecha", value: selectedShift.fecha ? new Date(selectedShift.fecha).toLocaleDateString('es-MX') : '—' },
                        { label: "Fondo inicial", value: `$${Number(selectedShift.fondoInicial ?? 0).toFixed(2)}` },
                        { label: "Total ventas", value: `$${Number(selectedShift.totalVentas ?? 0).toFixed(2)}` },
                        { label: "Efectivo contado", value: `$${Number(selectedShift.totalEfectivo ?? selectedShift.efectivoContado ?? 0).toFixed(2)}` },
                      ].map(({ label, value }) => (
                        <div key={label} className="flex justify-between text-sm">
                          <span style={{ color: 'rgb(var(--text-3))' }}>{label}</span>
                          <span style={{ color: 'rgb(var(--text-1))', fontWeight: 500 }}>{value}</span>
                        </div>
                      ))}
                    </div>

                    {/* Banco destino */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Cuenta bancaria destino</label>
                      <select
                        value={depositBankId}
                        onChange={(e) => setDepositBankId(e.target.value)}
                        style={{ width: '100%', backgroundColor: 'rgb(var(--bg))', color: 'rgb(var(--text-1))', borderRadius: '4px', border: '1px solid rgb(var(--border))', padding: '10px 12px', fontSize: '13px' }}
                      >
                        <option value="">Seleccionar cuenta</option>
                        {banks.map((b: any) => (
                          <option key={b.id} value={b.id}>{b.name} — ${Number(b.balance ?? 0).toFixed(2)}</option>
                        ))}
                      </select>
                    </div>

                    {/* Monto */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'rgb(var(--text-3))', marginBottom: '6px' }}>Monto a depositar</label>
                      <input
                        type="number"
                        step="0.01"
                        value={depositAmount}
                        onChange={(e) => setDepositAmountTreas(e.target.value)}
                        style={{ width: '100%', backgroundColor: 'rgb(var(--bg))', color: 'rgb(var(--text-1))', borderRadius: '4px', border: '1px solid rgb(var(--border))', padding: '10px 12px', fontSize: '13px' }}
                      />
                    </div>

                    {puedeCrearTes && (<button
                      disabled={!depositBankId || !depositAmount || confirmingDeposit}
                      onClick={async () => {
                        setConfirmingDeposit(true);
                        try {
                          await api.post(`/treasury/confirm-deposit/${selectedShift.id}`, {
                            bankId: depositBankId,
                            amount: parseFloat(depositAmount),
                          });
                          setSelectedShift(null);
                          const res = await api.get("/treasury/pending-deposits");
                          const arr = Array.isArray(res.data) ? res.data : (res.data?.deposits ?? []);
                          setPendingDeposits(arr.map((d: any) => ({ ...d, id: d.id ?? d.shiftId })));
                        } catch (e: any) {
                          alert(e?.response?.data?.message || "Error al confirmar depósito");
                        } finally {
                          setConfirmingDeposit(false);
                        }
                      }}
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderRadius: '4px',
                        backgroundColor: depositBankId && depositAmount ? 'rgb(var(--text-2))' : 'rgb(var(--border))',
                        color: depositBankId && depositAmount ? 'rgb(var(--bg))' : 'rgb(var(--text-3))',
                        fontWeight: 600,
                        fontSize: '14px',
                        cursor: depositBankId && depositAmount ? 'pointer' : 'not-allowed',
                      }}
                    >
                      {confirmingDeposit ? "Confirmando..." : "Confirmar Ingreso a Banco"}
                    </button>)}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
      </div>
    </div>
    </MainLayout>
  );
}
