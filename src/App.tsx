import { fijarZonaNegocio } from './core/utils/tiempo';
import { Routes, Route } from "react-router-dom";
import { useState, useEffect, useRef, lazy } from "react";
const ReportsPage = lazy(() => import("./pages/reports/ReportsPage"));
const ReporteGuardadoPage = lazy(() => import("./pages/reports/ReporteGuardadoPage"));
// Pantallas nuevas con gráficas y formularios grandes: se descargan solo al abrirlas (el paquete principal ya está en el límite de la app instalable).
const ReportesNegocioPage = lazy(() => import("./pages/reports/ReportesNegocioPage"));
const GeneradorPage = lazy(() => import("./pages/reports/GeneradorPage"));
const MisReportesPage = lazy(() => import("./pages/Dashboard/MisReportesPage"));
const AvisosPage = lazy(() => import("./pages/settings/AvisosPage"));
const ImportadorPage = lazy(() => import("./pages/settings/ImportadorPage"));
import PuertaPin from "./pages/ejecutivo/PuertaPin";
import { puedeEnMovil } from "./pages/ejecutivo/ejecutivoLogic";
const EjecutivoApp = lazy(() => import("./pages/ejecutivo/EjecutivoApp"));
import OnboardingWizard from "./components/OnboardingWizard";
import PruebaWizard from "./pages/prueba/PruebaWizard";

import LoginPage from "./pages/Login/LoginPage";
import MainLayout from "./core/layout/MainLayout";
const CatalogoPage = lazy(() => import("./pages/settings/CatalogoPage"));
import ProtectedRoute from "./core/router/ProtectedRoute";
import ModuloRoute from "./core/router/ModuloRoute";
import RoleRoute from "./core/router/RoleRoute";
import { useAuthStore } from "./core/store/useAuthStore";
import { useBrandingStore } from "./core/store/useBrandingStore";
import { SplashScreen } from "./components/SplashScreen";
import { OutroSplash } from "./components/OutroSplash";
import { NoContextBanner } from "./core/components/NoContextBanner";
import { UpdatePrompt } from "./core/pwa/UpdatePrompt";
import { CargaDiferida } from "./core/pwa/CargaDiferida";
import { startSyncEngine } from "./core/offline/syncEngine";
import TopBar from "./core/layout/TopBar";
import { api } from "./core/api/api";
import { conReintento429, es429 } from './core/api/reintento429';

// Páginas de SOPORTE

// Cada pantalla se descarga al abrirla (la app instalable las guarda todas, así que sin conexión siguen abriendo).
const CompaniesPage = lazy(() => import("./pages/companies/CompaniesPage"));
const BranchesPage = lazy(() => import("./pages/branches/BranchesPage"));
const UsersPage = lazy(() => import("./pages/users/UsersPage"));
const RolesPage = lazy(() => import("./pages/roles/RolesPage"));
const BanksPage = lazy(() => import("./pages/banks/BanksPage"));
const MovementsPage = lazy(() => import("./pages/movements/MovementsPage"));
const TransfersPage = lazy(() => import("./pages/transfers/TransfersPage"));
const CentroReportesPage = lazy(() => import("./pages/reports/CentroReportesPage"));
const TreasuryPage = lazy(() => import("./pages/treasury/TreasuryPage"));
const ReconciliationPage = lazy(() => import("./pages/reconciliation/ReconciliationPage"));
const AdministrationPage = lazy(() => import("./pages/administration/AdministrationPage"));
const SettingsPage = lazy(() => import("./pages/settings/SettingsPage"));
const SuppliersPage = lazy(() => import("./pages/suppliers/SuppliersPage"));
const PurchasesPage = lazy(() => import("./pages/purchases/PurchasesPage"));
const CostsPage = lazy(() => import("./pages/costs/CostsPage"));
const LogsPage = lazy(() => import("./pages/administration/LogsPage"));
const POSPage = lazy(() => import("./pages/pos/POSPage"));
const BackfillCortePage = lazy(() => import("./pages/pos/BackfillCortePage"));
const CortesCajaPage = lazy(() => import("./pages/pos/CortesCajaPage"));
const TicketConfigPage = lazy(() => import("./pages/settings/TicketConfigPage"));
const OCRPage = lazy(() => import("./pages/ocr/OCRPage"));
const HRPage = lazy(() => import("./pages/hr/HRPage"));
const IntegrationsPage = lazy(() => import("./pages/integrations/IntegrationsPage"));
const EmployeeLogin = lazy(() => import("./pages/employee/EmployeeLogin"));
const EmployeeHome = lazy(() => import("./pages/employee/EmployeeHome"));
const EmployeeSolicitudes = lazy(() => import("./pages/employee/EmployeeSolicitudes"));
const EmployeeAttendance = lazy(() => import("./pages/employee/EmployeeAttendance"));
const EmployeeReceipts = lazy(() => import("./pages/employee/EmployeeReceipts"));
const EmployeePropinas = lazy(() => import("./pages/employee/EmployeePropinas"));
const EmployeeDocuments = lazy(() => import("./pages/employee/EmployeeDocuments"));
const EmployeeProfile = lazy(() => import("./pages/employee/EmployeeProfile"));
const EmployeeSignContract = lazy(() => import("./pages/employee/EmployeeSignContract"));
const SolicitudPage = lazy(() => import("./pages/prueba/SolicitudPage"));
const ActivarPage = lazy(() => import("./pages/prueba/ActivarPage"));
const PatientsPage = lazy(() => import("./pages/patients/PatientsPage"));
const SolutionsCenter = lazy(() => import("./pages/solutions/SolutionsCenter"));
const ExecutivePage = lazy(() => import("./pages/executive/ExecutivePage"));
const CorteCajaLite = lazy(() => import("./pages/lite/CorteCajaLite"));
const NotasCocinaLite = lazy(() => import("./pages/lite/NotasCocinaLite"));
const MesasPage = lazy(() => import("./pages/mesas/MesasPage"));
const MembresiasPage = lazy(() => import("./pages/membresias/MembresiasPage"));
const VentasOfflineFallidas = lazy(() => import("./pages/pos/VentasOfflineFallidas"));
const MeseroPage = lazy(() => import("./pages/mesas/MeseroPage"));
const DashboardPage = lazy(() => import("./pages/Dashboard/DashboardPage"));
const DashboardLite = lazy(() => import("./pages/Dashboard/DashboardLite"));
const LoginConfigPage = lazy(() => import("./pages/settings/LoginConfigPage"));
const AppearancePage = lazy(() => import("./pages/settings/AppearancePage"));
const CorteFieldsConfig = lazy(() => import("./pages/settings/CorteFieldsConfig"));
const DatosFiscalesPage = lazy(() => import("./pages/fiscal/DatosFiscalesPage"));
const SoporteDashboard = lazy(() => import("./pages/soporte/SoporteDashboard"));
const GestionClientes = lazy(() => import("./pages/soporte/GestionClientes"));
const PlanesModulos = lazy(() => import("./pages/soporte/PlanesModulos"));
const Monitoreo = lazy(() => import("./pages/soporte/Monitoreo"));
const ConfiguracionGlobal = lazy(() => import("./pages/soporte/ConfiguracionGlobal"));
const PruebasSoporte = lazy(() => import("./pages/soporte/PruebasSoporte"));

function DashboardRouter() {
  const modulosActivos = useAuthStore(s => s.modulosActivos);
  const isLite = modulosActivos.includes('corte-caja-lite') || modulosActivos.includes('pos-sin-inventario');
  return isLite ? <DashboardLite /> : <DashboardPage />;
}

function App() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  // Celular abierto o cerrado: lo decide el servidor (variable EJECUTIVO_MOVIL_ACTIVO), así se apaga sin volver a compilar.
  const [movilActivo, setMovilActivo] = useState<boolean | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  // Negocio con plan PRUEBA (prueba pública): se le muestra la guía de inicio de la prueba, no el asistente de alta.
  const [esPrueba, setEsPrueba] = useState(false);
  const [giroPrueba, setGiroPrueba] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(false);
  const [showOutroSplash, setShowOutroSplash] = useState(false);
  const user = useAuthStore((state) => state.user);
  useEffect(() => {
    if (!isMobile || !user || !puedeEnMovil(user.roleCode)) return;
    api.get("/ejecutivo/estado").then((r) => setMovilActivo(!!r.data?.movilActivo)).catch(() => setMovilActivo(false));
  }, [isMobile, user]);
  const tenantId = useAuthStore((state) => state.tenantId);
  const logoutTrigger = useAuthStore((state) => state.logoutTrigger);
  const loadBranding = useBrandingStore((state) => state.load);
  const fontFamily = useBrandingStore((state) => state.fontFamily);
  const prevUserRef = useRef(user);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Bootstrap de sesión — GET /auth/me confirma contra el backend si hay una cookie de
  // sesión válida (ERP normal) o un header válido (NIP/otros sistemas, vía el interceptor
  // de api.ts). El user cacheado en localStorage ya pintó la UI al instante; esto solo
  // confirma o corrige esa caché contra la fuente real. Corre una sola vez al montar.
  useEffect(() => {
    conReintento429(() => api.get('/auth/me'))
      .then((res) => {
        if (res.data?.id) {
          // Zona horaria del negocio: la pantalla muestra y calcula «hoy» igual que el servidor (America/Tijuana por defecto)
          api.get('/auth/zona-horaria').then((z) => fijarZonaNegocio(z.data?.zonaHoraria)).catch(() => undefined);
          useAuthStore.getState().login(
            {
              id: res.data.id,
              email: res.data.email,
              roleCode: res.data.roleCode,
              tenantId: res.data.tenantId,
              companyId: res.data.companyId,
              branchId: res.data.branchId,
            },
            res.data.modulosActivos || [],
          );
        } else {
          useAuthStore.getState().clearSession();
        }
      })
      .catch((e) => {
        // Con 429 no se sabe nada nuevo de la sesión: se conserva la que ya estaba en este equipo.
        if (!es429(e)) useAuthStore.getState().clearSession();
      })
      .finally(() => {
        useAuthStore.getState().setAuthChecked(true);
      });
  }, []);

  // Fase D: motor de sincronización de la cola offline (Fase C2) — arranca una sola vez
  // para toda la vida de la app, en segundo plano, independiente de qué pantalla esté
  // montada (no depende de que POSPage esté abierto).
  useEffect(() => {
    startSyncEngine();
  }, []);

  useEffect(() => {
    if (user) loadBranding();
  }, [user, loadBranding]);

  // Mostrar splash solo en login fresco (no en refresco de página)
  useEffect(() => {
    if (!prevUserRef.current && user) {
      setShowSplash(true);
    }
    prevUserRef.current = user;
  }, [user]);

  useEffect(() => {
    if (logoutTrigger) {
      setShowOutroSplash(true);
      useAuthStore.getState().clearLogoutTrigger();
    }
  }, [logoutTrigger]);

  // Cargar Google Font dinámicamente cuando cambie fontFamily
  useEffect(() => {
    if (fontFamily && fontFamily !== 'Inter') {
      const id = `gfont-${fontFamily.replace(/ /g, '-')}`;
      if (!document.getElementById(id)) {
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, '+')}:wght@300;400;500;600&display=swap`;
        document.head.appendChild(link);
      }
      document.body.style.fontFamily = `'${fontFamily}', sans-serif`;
    } else {
      document.body.style.fontFamily = '';
    }
  }, [fontFamily]);

  useEffect(() => {
    const checkOnboarding = async () => {
      if (!user || !tenantId) return;
      if (user.roleCode === 'SOPORTE') return;
      try {
        const res = await api.get(`/tenants/${tenantId}`);
        setEsPrueba(res.data?.plan === 'PRUEBA');
        setGiroPrueba(typeof res.data?.giro === 'string' ? res.data.giro : null);
        if (res.data && res.data.isOnboarded === false && res.data.plan !== 'PRUEBA') {
          const companiesRes = await api.get(`/companies`);
          const companies = companiesRes.data ?? [];
          if (companies.length === 0) {
            setShowWizard(true);
          }
        }
      } catch {
        // silently skip
      }
    };
    checkOnboarding();
  }, [user, tenantId]);

  useEffect(() => {
    const applyTheme = async () => {
      if (tenantId) {
        try {
          const res = await api.get(`/tenant-settings/${tenantId}`, { timeout: 5000 });
          const config = res.data;
          if (config) {
            if (config.primaryColor) {
              document.documentElement.style.setProperty('--color-primary', config.primaryColor);
            }
            if (config.secondaryColor) {
              document.documentElement.style.setProperty('--color-secondary', config.secondaryColor);
            }
            if (config.accentColor) {
              document.documentElement.style.setProperty('--color-accent', config.accentColor);
            }
            if (config.fontFamily) {
              document.documentElement.style.setProperty('--font-family', config.fontFamily);
            }
            if (config.customCSS) {
              const style = document.createElement('style');
              style.textContent = config.customCSS;
              document.head.appendChild(style);
            }
          }
        } catch (error) {
          console.error('Error loading tenant theme:', error);
        }
      }
    };
    applyTheme();
  }, [tenantId]);

// En el celular solo se abre la Vista Ejecutiva y los Reportes, y solo si el servidor lo permite (EJECUTIVO_MOVIL_ACTIVO=si) y el rol es de
  // dirección (ADMIN, GERENTE, CONTADOR, SOPORTE). Todo lo demás del ERP sigue bloqueado en móvil. ADMIN y GERENTE teclean su PIN ejecutivo.
  if (isMobile && user) {
    if (puedeEnMovil(user.roleCode) && movilActivo === null) return <p style={{ padding: 24 }}>Cargando…</p>;
    if (puedeEnMovil(user.roleCode) && movilActivo) {
      return (
        <PuertaPin>
          <CargaDiferida>
            <Routes>
              <Route path="/reports" element={<CentroReportesPage />} />
              <Route path="/reports/guardado" element={<ReporteGuardadoPage />} />
              <Route path="/reports/negocio" element={<ReportesNegocioPage />} />
              <Route path="/reports/generador" element={<GeneradorPage />} />
              <Route path="/dashboard/mis-reportes" element={<MisReportesPage />} />
              <Route path="*" element={<EjecutivoApp />} />
            </Routes>
          </CargaDiferida>
        </PuertaPin>
      );
    }
    // Rol o celular no permitidos: mensaje
    return (
      <div className="min-h-screen !bg-bg flex items-center justify-center p-4">
        <div className="text-center">
          <p className="!text-content-1 text-lg mb-2">Acceso restringido en móvil</p>
          <p className="!text-content-3">Accede desde una computadora para usar el sistema</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <UpdatePrompt />
    {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
    {showOutroSplash && (
      <OutroSplash onDone={() => {
        setShowOutroSplash(false);
        useAuthStore.getState().logout();
      }} />
    )}
    {showWizard && (
      <OnboardingWizard onComplete={() => setShowWizard(false)} />
    )}
    {esPrueba && user && tenantId && <PruebaWizard tenantId={tenantId} giro={giroPrueba} />}
    <CargaDiferida>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {/* Prueba pública (PP2): apagada salvo que se compile con VITE_PRUEBA_PUBLICA_ACTIVA=true */}
      <Route path="/prueba" element={<SolicitudPage />} />
      <Route path="/prueba/activar" element={<ActivarPage />} />
      <Route path="/executive" element={<ExecutivePage />} />
      <Route path="/corte" element={<CorteCajaLite />} />
      <Route path="/cocina" element={<NotasCocinaLite />} />
      <Route path="/mesero" element={<MeseroPage />} />
      <Route path="/" element={
        <ProtectedRoute>
          <TopBar />
          <NoContextBanner />
        </ProtectedRoute>
      } />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardRouter />
          </ProtectedRoute>
        }
      />

      <Route
        path="/companies"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="empresas">
              <CompaniesPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/branches"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="sucursales">
              <BranchesPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/users"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="usuarios">
              <UsersPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/roles"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="usuarios">
              <RolesPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/banks"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="bancos">
              <BanksPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/movements"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="movimientos">
              <MovementsPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/transfers"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="transferencias">
              <TransfersPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="reportes">
              <RoleRoute roles={['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE']}>
                <CentroReportesPage />
              </RoleRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports/finanzas"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="reportes">
              <RoleRoute roles={['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE']}>
                <ReportsPage />
              </RoleRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports/guardado"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="reportes">
              <RoleRoute roles={['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE']}>
                <ReporteGuardadoPage />
              </RoleRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports/negocio"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="reportes">
              <RoleRoute roles={['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE']}>
                <ReportesNegocioPage />
              </RoleRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      {/* Migrador de catálogos (CSV): ADMIN, GERENTE y SOPORTE; el servidor valida igual. */}
      <Route
        path="/settings/importar"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['ADMIN', 'GERENTE', 'SOPORTE']}>
              <ImportadorPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports/generador"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="reportes">
              <RoleRoute roles={['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE']}>
                <GeneradorPage />
              </RoleRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard/mis-reportes"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="reportes">
              <RoleRoute roles={['ADMIN', 'GERENTE', 'CONTADOR', 'SOPORTE']}>
                <MisReportesPage />
              </RoleRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      {/* Avisos al dueño: alertas y resumen del día (el servidor exige ADMIN o SOPORTE para configurar). */}
      <Route
        path="/settings/avisos"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['ADMIN', 'SOPORTE']}>
              <AvisosPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/treasury"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="tesoreria">
              <TreasuryPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/reconciliation"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="conciliacion">
              <ReconciliationPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/administration"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}>
              <AdministrationPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/logs"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}>
              <MainLayout><LogsPage /></MainLayout>
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="configuracion">
              <SettingsPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/login-config"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="configuracion">
              <LoginConfigPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      {/* Ticket: el mensaje al pie lo editan ADMIN, GERENTE y SOPORTE (el servidor lo valida igual). */}
      <Route
        path="/settings/ticket"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['ADMIN', 'GERENTE', 'SOPORTE']}>
              <TicketConfigPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      {/* Datos fiscales (CFDI 4.0, fase 0): el backend exige ADMIN o GERENTE; la puerta del frontend coincide. */}
      <Route
        path="/settings/fiscal"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="configuracion">
              <ModuloRoute modulo="sat_cfdi">
                <RoleRoute roles={['ADMIN', 'GERENTE']}>
                  <DatosFiscalesPage />
                </RoleRoute>
              </ModuloRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/appearance"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="configuracion">
              <RoleRoute roles={['ADMIN', 'SOPORTE']}>
                <AppearancePage />
              </RoleRoute>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/corte-fields"
        element={
          <ProtectedRoute>
            <CorteFieldsConfig />
          </ProtectedRoute>
        }
      />

      <Route
        path="/pos"
        element={
          <ProtectedRoute>
            <POSPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/ventas-offline"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['ADMIN', 'GERENTE']}>
              <VentasOfflineFallidas />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      {/* Catálogo de componentes del diseño nuevo (revisión interna) */}
      <Route path="/catalogo" element={<ProtectedRoute><RoleRoute roles={['ADMIN', 'SOPORTE']}><CatalogoPage /></RoleRoute></ProtectedRoute>} />

      <Route
        path="/membresias"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="membresias">
              <MainLayout><MembresiasPage /></MainLayout>
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/mesas"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="pos">
              <MesasPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/pos/cortes"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="pos">
              <CortesCajaPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/pos/backfill"
        element={
          <ProtectedRoute>
            <BackfillCortePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/suppliers"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="proveedores">
              <SuppliersPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/purchases"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="compras">
              <PurchasesPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/costs"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="costos">
              <CostsPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/ocr"
        element={
          <ProtectedRoute>
            <OCRPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hr"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="rh">
              <HRPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/integrations"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="integraciones">
              <IntegrationsPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      {/* Portal del Empleado — rutas sin ProtectedRoute */}
      <Route path="/employee" element={<EmployeeLogin />} />
      <Route path="/employee/home" element={<EmployeeHome />} />
      <Route path="/employee/requests" element={<EmployeeSolicitudes />} />
      <Route path="/employee/attendance" element={<EmployeeAttendance />} />
      <Route path="/employee/receipts" element={<EmployeeReceipts />} />
      <Route path="/employee/tips" element={<EmployeePropinas />} />
      <Route path="/employee/documents" element={<EmployeeDocuments />} />
      <Route path="/employee/profile" element={<EmployeeProfile />} />
      <Route path="/employee/sign/:contractId" element={<EmployeeSignContract />} />

      {/* Rutas de SOPORTE - Solo accesibles para rol SOPORTE */}
      <Route
        path="/soporte/dashboard"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}><MainLayout><SoporteDashboard /></MainLayout></RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/soporte/clientes"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}><GestionClientes /></RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/soporte/planes"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}><PlanesModulos /></RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/soporte/monitoreo"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}><Monitoreo /></RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/soporte/pruebas"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}>
              <PruebasSoporte />
            </RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/soporte/config"
        element={
          <ProtectedRoute>
            <RoleRoute roles={['SOPORTE']}><ConfiguracionGlobal /></RoleRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/patients"
        element={
          <ProtectedRoute>
            <ModuloRoute modulo="pacientes">
              <PatientsPage />
            </ModuloRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/solutions"
        element={
          <ProtectedRoute>
            <SolutionsCenter />
          </ProtectedRoute>
        }
      />
    </Routes>
    </CargaDiferida>
    </>
  );
}

export default App;