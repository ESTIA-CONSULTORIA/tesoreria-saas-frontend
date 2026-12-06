import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import { useCompanyStore } from "../store/useCompanyStore";
import { useModulo } from "../hooks/useModulo";
import { useModuloVisible } from "../hooks/usePuede";
import { api } from "../api/api";
import { itemsConfiguracion, PATH_DATOS_FISCALES, rutaConfiguracion, SUBNAV_CONFIGURACION, veConfiguracion } from "./navConfiguracion";
import { repartirNav } from "./navOverflow";
import SelectorNegocio from "./SelectorNegocio";
import SelectorSkin from "./SelectorSkin";
import EtiquetaCampo from "./EtiquetaCampo";
import { agruparEmpresas, type NegocioLista } from "./empresasPorNegocio";
import { etiquetaContexto } from "./etiquetaContexto";
import { agruparNav, claveActivaLateral, esDisenoNuevo, fundirPestanas, pestanasLaterales } from "./navLateral";
import { useMarco } from "./marco";
import { MarcaBarra, MarcaPie } from "./MarcaBarra";
import { leerNegocioActivo } from "../api/negocioActivo";

// Espacio entre módulos de la barra principal (compacto, para que quepan más a 1366 px).
const SEPARACION_NAV = 4;

interface Company { id: string; legalName: string; tradeName: string; tenantId?: string | null; }
interface Branch  { id: string; name: string; }

const IC: Record<string, React.ReactNode> = {
  dashboard: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>,
  rh:        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  tesoreria: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
  pos:       <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>,
  compras:   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>,
  reportes:  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  integraciones: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.22 4.22l2.12 2.12m11.32 11.32 2.12 2.12M2 12h3m14 0h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/></svg>,
  auditoria: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  soporte:   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/></svg>,
  pacientes: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  centro_soluciones: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>,
  corte_retroactivo: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  membresias: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>,
  costos: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
};

type ModKey = "dashboard" | "rh" | "tesoreria" | "pos" | "compras" | "reportes" | "integraciones" | "auditoria" | "soporte" | "pacientes" | "centro_soluciones" | "corte_retroactivo" | "costos" | "membresias";

const NAV: { label: string; key: ModKey; path: string; modulo: string }[] = [
  { label: "Dashboard",     key: "dashboard",     path: "/dashboard",    modulo: "dashboard" },
  { label: "RH",            key: "rh",            path: "/hr",           modulo: "rh" },
  { label: "Tesorería",     key: "tesoreria",     path: "/treasury",     modulo: "tesoreria" },
  { label: "POS",           key: "pos",           path: "/pos",          modulo: "pos" },
  { label: "Captura Retroactiva", key: "corte_retroactivo", path: "/pos/backfill", modulo: "corte_retroactivo" },
  { label: "Compras",       key: "compras",       path: "/purchases",    modulo: "compras" },
  { label: "Costos",        key: "costos",        path: "/costs",        modulo: "costos" },
  { label: "Membresías",    key: "membresias",    path: "/membresias",   modulo: "membresias" },
  { label: "Reportes",      key: "reportes",      path: "/reports",      modulo: "reportes" },
  { label: "Integraciones", key: "integraciones", path: "/integrations", modulo: "integraciones" },
  { label: "Pacientes",     key: "pacientes",          path: "/patients",          modulo: "pacientes" },
  { label: "Soluciones",    key: "centro_soluciones",  path: "/solutions",         modulo: "centro_soluciones" },
  { label: "Configuración", key: "auditoria",          path: "/settings",          modulo: "configuracion" },
  { label: "Soporte",       key: "soporte",            path: "/soporte/clientes",  modulo: "soporte" },
];

const SUBNAV: Record<ModKey, { label: string; path: string }[]> = {
  dashboard: [],
  rh: [
    { label: "Empleados",   path: "/hr?tab=empleados" },
    { label: "Asistencias", path: "/hr?tab=asistencia" },
    { label: "Vacaciones",  path: "/hr?tab=solicitudes" },
    { label: "Nómina",      path: "/hr?tab=nomina" },
    { label: "Contratos",   path: "/hr?tab=expedientes" },
    { label: "Turnos",      path: "/hr?tab=turnos" },
  ],
  tesoreria: [
    { label: "Bancos",         path: "/banks" },
    { label: "Movimientos",    path: "/movements" },
    { label: "Transferencias", path: "/transfers" },
    { label: "Vista General",  path: "/treasury" },
    { label: "Conciliación",   path: "/reconciliation" },
  ],
  pos:       [{ label: "POS", path: "/pos" }],
  compras: [
    { label: "Proveedores",    path: "/suppliers" },
    { label: "Compras",        path: "/purchases" },
    { label: "OCR Documentos", path: "/ocr" },
  ],
  reportes:      [{ label: "Reportes",      path: "/reports" }],
  integraciones: [{ label: "Integraciones", path: "/integrations" }],
  // El módulo «Configuración» (clave interna «auditoria»): el submenú depende del rol, ver navConfiguracion.ts.
  auditoria: SUBNAV_CONFIGURACION,
  pacientes: [],
  membresias: [],
  centro_soluciones: [],
  corte_retroactivo: [],
  costos: [],
  soporte: [
    { label: "Panel",          path: "/soporte/dashboard" },
    { label: "Clientes",       path: "/soporte/clientes" },
    { label: "Planes",         path: "/soporte/planes" },
    { label: "Pruebas",        path: "/soporte/pruebas" },
    { label: "Monitoreo",      path: "/soporte/monitoreo" },
    { label: "Config. Global", path: "/soporte/config" },
  ],
};

const MODULE_PATHS: Record<ModKey, string[]> = {
  dashboard:     ["/dashboard", "/companies", "/branches"],
  rh:            ["/hr", "/employee"],
  tesoreria:     ["/banks", "/movements", "/transfers", "/treasury", "/reconciliation"],
  corte_retroactivo: ["/pos/backfill"],
  pos:           ["/pos", "/mesas", "/ventas-offline"], // «/pos/cortes» cuelga de «/pos»
  compras:       ["/suppliers", "/purchases", "/ocr"],
  costos:        ["/costs"],
  membresias:    ["/membresias"],
  reportes:      ["/reports"],
  integraciones: ["/integrations"],
  pacientes:        ["/patients"],
  centro_soluciones: ["/solutions"],
  auditoria:        ["/settings", "/settings/appearance", "/settings/corte-fields", "/users"],
  soporte:          ["/soporte"],
};

function getActiveKey(pathname: string): ModKey | null {
  if (pathname === '/') return null;
  for (const [key, paths] of Object.entries(MODULE_PATHS) as [ModKey, string[]][]) {
    if (paths.some(p => pathname === p || pathname.startsWith(p + '/'))) return key;
  }
  return null;
}

function isSubActive(item: { path: string }, loc: { pathname: string; search: string }): boolean {
  const qi = item.path.indexOf('?');
  if (qi === -1) {
    // «General» (/settings) es la raíz de Configuración: sin esto se vería marcado también en /settings/fiscal y demás.
    if (item.path === '/settings') return loc.pathname === '/settings';
    return loc.pathname === item.path || loc.pathname.startsWith(item.path + '/');
  }
  const iPath = item.path.slice(0, qi);
  const iSearch = item.path.slice(qi + 1);
  if (loc.pathname !== iPath) return false;
  const iTab = new URLSearchParams(iSearch).get('tab');
  const cTab = new URLSearchParams(loc.search).get('tab') || 'empleados';
  return iTab === cTab;
}

export default function TopBar() {
  const loc = useLocation();
  const { user, triggerLogout } = useAuthStore();
  const { companyId: userCompanyId } = useAuthStore();
  const { activeCompany, activeBranch, setActiveCompany, setActiveBranch } = useCompanyStore();

  const isAdmin = user?.roleCode === 'ADMIN' || user?.roleCode === 'SOPORTE';

  // Module access — hooks always in same order
  const modulosActivos = useAuthStore((state) => state.modulosActivos);
  const aD  = useModuloVisible('dashboard');
  const aR  = useModuloVisible('rh');
  const aT  = useModuloVisible('tesoreria');
  const aP  = useModuloVisible('pos');
  const aC  = useModuloVisible('compras');
  const aRe = useModuloVisible('reportes');
  const aI  = useModuloVisible('integraciones');
  const aA  = useModulo('configuracion') && veConfiguracion(user?.roleCode);
  const aPac = useModulo('pacientes');
  const aSat = useModulo('sat_cfdi'); // «Datos fiscales» es del addon SAT CFDI
  const setPermisos = useAuthStore((st) => st.setPermisos);
  const negocioPermisos = user?.roleCode === 'SOPORTE' ? leerNegocioActivo(localStorage)?.id : user?.tenantId;
  useEffect(() => {
    if (!user?.id) { setPermisos(null); return; }
    let vivo = true;
    api.get('/permisos/mis-permisos').then((r) => { if (vivo) setPermisos(r.data && typeof r.data === 'object' ? r.data : null); }).catch(() => { if (vivo) setPermisos(null); });
    return () => { vivo = false; };
  }, [user?.id, user?.roleCode, negocioPermisos, setPermisos]);
  const aCR = useModulo('corte_retroactivo') && isAdmin;
  const aCos = useModuloVisible('costos');
  const aMem = useModuloVisible('membresias');
  const modAccess: Record<ModKey, boolean> = {
    dashboard: aD, rh: aR, tesoreria: aT, pos: aP,
    compras: aC, reportes: aRe, integraciones: aI, auditoria: aA,
    pacientes: aPac,
    centro_soluciones: true,
    corte_retroactivo: aCR,
    costos: aCos,
    membresias: aMem,
    soporte: user?.roleCode === 'SOPORTE',
  };

  // Context switcher state
  const [ctxOpen, setCtxOpen]               = useState(false);
  const [ctxPhase, setCtxPhase]             = useState<'company' | 'branch'>('company');
  const [companies, setCompanies]           = useState<Company[]>([]);
  // La lista de empresas ya se pidió (y respondió): distingue «Cargando…» de «el negocio no tiene empresas»
  const [companiesListas, setCompaniesListas] = useState(false);
  const [companiesError, setCompaniesError]   = useState(false);
  // SOPORTE sin negocio elegido ve las empresas de todos los negocios: se necesitan los nombres de los negocios para agruparlas
  const [negociosLista, setNegociosLista]     = useState<NegocioLista[]>([]);
  const [branches, setBranches]             = useState<Branch[]>([]);
  const [pendingCo, setPendingCo]           = useState<{ id: string; name: string } | null>(null);
  // Cubre clearCtx (Vista Global) y pickBranch (elegir sucursal) — feedback visual
  // mientras se espera el round-trip de /auth/switch-company que ahora corre ANTES de
  // tocar el contexto local en ambos.
  const [ctxSwitching, setCtxSwitching]     = useState(false);
  const ctxRef = useRef<HTMLDivElement>(null);
  const ctxBtnRef = useRef<HTMLButtonElement>(null);
  const ctxMenuRef = useRef<HTMLDivElement>(null);

  const isRestricted = !!userCompanyId && !isAdmin;

  // Auditoría de producto (GoodsHabits, Hallazgo 4): restaura el auto-select que existía
  // en CompanySelector.tsx (huérfano, borrado en el mismo cambio) — sin esto, un usuario
  // restringido (isRestricted, ej. GERENTE) que arranca sin activeCompany en localStorage
  // (dispositivo nuevo, cache limpio) se queda con la nav operativa deshabilitada para
  // siempre: el dropdown nunca se le muestra (ver el render de abajo), así que no tiene
  // forma manual de fijar su única empresa.
  useEffect(() => {
    if (!isRestricted || activeCompany || !userCompanyId) return;
    api.get('/companies')
      .then((r) => {
        const list: Company[] = Array.isArray(r.data) ? r.data : [];
        const mine = list.find((c) => c.id === userCompanyId);
        if (mine) setActiveCompany({ id: mine.id, name: mine.tradeName || mine.legalName });
      })
      .catch(() => {});
  }, [isRestricted, activeCompany, userCompanyId]);

  const [mesasOn, setMesasOn] = useState(false);
  const tenantIdMesas = user?.tenantId || localStorage.getItem('tenant_id') || '';
  useEffect(() => {
    if (!user || !tenantIdMesas) { setMesasOn(false); return; }
    api.get(`/tenant-settings/${tenantIdMesas}`)
      .then((r) => setMesasOn(r.data?.posCapabilities?.mesas_cuenta_abierta === true))
      .catch(() => setMesasOn(false));
  }, [user, tenantIdMesas]);

  useEffect(() => {
    function onOut(e: MouseEvent) {
      if (ctxRef.current && !ctxRef.current.contains(e.target as Node)) {
        setCtxOpen(false);
        setCtxPhase('company');
      }
    }
    if (ctxOpen) document.addEventListener('mousedown', onOut);
    return () => document.removeEventListener('mousedown', onOut);
  }, [ctxOpen]);

  async function openCtx() {
    const next = !ctxOpen;
    setCtxOpen(next);
    if (!next) return;
    // Load companies if not yet loaded
    if (companies.length === 0) {
      try {
        const r = await api.get('/companies');
        setCompanies(Array.isArray(r.data) ? r.data : []);
        setCompaniesError(false);
      } catch { setCompaniesError(true); }
      setCompaniesListas(true);
    }
    if (user?.roleCode === 'SOPORTE' && !leerNegocioActivo(localStorage)?.id && negociosLista.length === 0) {
      try { const n = await api.get('/tenants'); setNegociosLista(Array.isArray(n.data) ? n.data : []); } catch {}
    }
    // Start at branch phase if company already selected
    if (activeCompany) {
      setPendingCo(activeCompany);
      setCtxPhase('branch');
      try {
        const r = await api.get(`/branches?companyId=${activeCompany.id}`);
        setBranches(Array.isArray(r.data) ? r.data : []);
      } catch {}
    } else {
      setCtxPhase('company');
    }
  }

  async function pickCompany(co: Company) {
    const name = co.tradeName || co.legalName;
    setPendingCo({ id: co.id, name });
    setCtxPhase('branch');
    setBranches([]);
    try {
      const r = await api.get(`/branches?companyId=${co.id}`);
      setBranches(Array.isArray(r.data) ? r.data : []);
    } catch {}
  }

  async function pickBranch(br: Branch) {
    if (!pendingCo) return;
    const co = pendingCo; // snapshot — el dropdown queda abierto durante el await de
    // abajo, y "Volver" podría poner pendingCo en null mientras tanto.
    setCtxSwitching(true);

    // Await ANTES de tocar activeCompany/activeBranch — si el store se actualiza primero,
    // DashboardPage dispara su GET /dashboard/kpis en el mismo tick, con la cookie del JWT
    // todavía apuntando al contexto anterior. El backend ya puso las cookies httpOnly
    // nuevas en la respuesta — no hace falta leer el body ni tocar useAuthStore aquí (ver
    // Hallazgo 4): companyId en useAuthStore es SOLO la empresa fija del perfil del
    // usuario (para isRestricted/CompaniesPage), nunca la que se está viendo ahora — eso
    // lo sigue activeCompany en useCompanyStore, que es lo único que tocamos abajo.
    try {
      await api.post('/auth/switch-company', { companyId: co.id });
    } catch {}

    setActiveCompany(co);
    setActiveBranch({ id: br.id, name: br.name });
    setCtxOpen(false);
    setCtxPhase('company');
    setCtxSwitching(false);
  }

  async function viewFullCompany() {
    if (!pendingCo) return;
    const co = pendingCo; // snapshot — mismo motivo que pickBranch
    setCtxSwitching(true);

    // Await ANTES de tocar activeCompany/activeBranch — mismo motivo que pickBranch
    // (ver comentario ahí sobre por qué ya no se toca useAuthStore).
    try {
      await api.post('/auth/switch-company', { companyId: co.id });
    } catch {}

    setActiveCompany(co);
    setActiveBranch(null);
    setCtxOpen(false);
    setCtxPhase('company');
    setCtxSwitching(false);
  }

  async function clearCtx() {
    setCtxSwitching(true);

    // Await ANTES de tocar activeCompany/activeBranch — a propósito, en ese orden.
    // Si se limpia el store primero (como estaba antes), el useEffect de
    // DashboardPage reacciona al cambio de contexto y dispara su GET /dashboard/kpis
    // en el mismo tick, con la cookie del JWT todavía vieja — este POST recién empieza
    // su round-trip en ese momento, así que el GET siempre gana la carrera y sale sin
    // X-Company-Id pero con req.user.companyId todavía apuntando a la empresa
    // anterior (dashboard.controller.ts cae a ese fallback). Esperando el POST primero,
    // la cookie ya está actualizada cuando recién ahí se dispara el refetch. Mismo motivo
    // que pickBranch para no tocar useAuthStore aquí.
    try {
      await api.post('/auth/switch-company', { companyId: null });
    } catch {}

    setActiveCompany(null);
    setActiveBranch(null);
    ['active_company_id','active_company_name','active_branch_id','active_branch_name']
      .forEach(k => localStorage.removeItem(k));
    setCtxOpen(false);
    setCtxPhase('company');
    setCtxSwitching(false);
  }

  // Solo SOPORTE tiene «Negocio» elegido; para los demás roles no hay nombre de negocio que repetir.
  const negocioNombre = user?.roleCode === 'SOPORTE' ? leerNegocioActivo(localStorage)?.nombre : null;
  const ctxEtiqueta = etiquetaContexto({ negocioNombre, empresa: activeCompany, sucursal: activeBranch, totalEmpresas: companies.length > 0 ? companies.length : null });
  const ctxLabel = ctxEtiqueta.texto;

  // SOPORTE: para decidir si el nombre de la empresa repite al del negocio hace falta saber cuántas empresas tiene (mismo GET /companies que el menú).
  useEffect(() => {
    if (user?.roleCode !== 'SOPORTE' || !negocioNombre || !activeCompany || companies.length > 0) return;
    let vivo = true;
    api.get('/companies').then((r) => { if (vivo) setCompanies(Array.isArray(r.data) ? r.data : []); }).catch(() => {});
    return () => { vivo = false; };
  }, [user?.roleCode, negocioNombre, activeCompany?.id, companies.length]);

  // Teclado del menú de empresa/sucursal: flechas, Inicio/Fin, Escape (devuelve el foco al botón) y Tab (cierra)
  const itemsCtx = () => Array.from(ctxMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  const teclaMenuCtx = (e: React.KeyboardEvent) => {
    const items = itemsCtx();
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setCtxOpen(false); setCtxPhase('company'); ctxBtnRef.current?.focus(); }
    else if (e.key === 'Tab') { setCtxOpen(false); setCtxPhase('company'); }
  };
  // Al abrir el menú (y al pasar de empresa a sucursal) el foco entra al primer elemento
  useEffect(() => {
    if (!ctxOpen) return;
    const id = requestAnimationFrame(() => {
      if (ctxMenuRef.current && !ctxMenuRef.current.contains(document.activeElement)) itemsCtx()[0]?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [ctxOpen, ctxPhase, companies.length, branches.length]);

  const activeKey  = getActiveKey(loc.pathname);
  // El CAJERO solo ve el POS y el acceso al portal del empleado (nada más del menú).
  const esCajero = user?.roleCode === 'CAJERO';
  const visibleNav = esCajero
    ? [NAV.find(m => m.key === 'pos')!, { label: 'Portal del empleado', key: 'rh' as ModKey, path: '/employee', modulo: 'rh' }]
    : NAV.filter(m => modAccess[m.key]);
  // ── Marco nuevo: barra lateral fija. Mismos permisos; solo cambia la presentación (ver navLateral.ts para volver atrás). ──
  const lateral = esDisenoNuevo(import.meta.env.VITE_DISENO_ANTERIOR, localStorage.getItem('ui_diseno_anterior'));
  const aEmp = useModuloVisible('empresas');
  const aSuc = useModuloVisible('sucursales');
  const aUsu = useModuloVisible('usuarios');
  const [plegada, setPlegada] = useState(() => localStorage.getItem('ui_lateral_plegada') === '1');
  useLayoutEffect(() => {
    if (!lateral) return;
    document.documentElement.setAttribute('data-nav', plegada ? 'plegada' : 'abierta');
    return () => document.documentElement.removeAttribute('data-nav');
  }, [lateral, plegada]);
  const alternarLateral = () => { setPlegada((v) => { localStorage.setItem('ui_lateral_plegada', v ? '0' : '1'); return !v; }); };

  const operationalModules: ModKey[] = ['rh', 'tesoreria', 'pos', 'compras', 'reportes', 'integraciones', 'corte_retroactivo', 'costos', 'membresias'];

  const dashboardSubItems = (modulosActivos?.includes('empresas') || modulosActivos?.includes('sucursales') || modulosActivos?.includes('usuarios'))
    ? [
        { label: 'Dashboard',  path: '/dashboard' },
        ...(modulosActivos?.includes('empresas')   ? [{ label: 'Empresas',   path: '/companies' }] : []),
        ...(modulosActivos?.includes('sucursales') ? [{ label: 'Sucursales', path: '/branches'  }] : []),
        ...(modulosActivos?.includes('usuarios')   ? [{ label: 'Usuarios',   path: '/users'     }] : []),
      ]
    : [];

  // Mesas: el enlace aparece solo si el negocio tiene activa la capacidad mesas_cuenta_abierta.
  const puedeVerOffline = user?.roleCode === 'ADMIN' || user?.roleCode === 'GERENTE';
  const puedeVerCortes = puedeVerOffline || user?.roleCode === 'SOPORTE';
  const posSubItems = [
    ...SUBNAV.pos,
    ...(mesasOn ? [{ label: 'Mesas', path: '/mesas' }] : []),
    ...(puedeVerCortes ? [{ label: 'Cortes de caja', path: '/pos/cortes' }] : []),
    ...(puedeVerOffline ? [{ label: 'Ventas offline', path: '/ventas-offline' }] : []),
  ];

  const subItems = activeKey === 'dashboard' && dashboardSubItems.length > 0
    ? dashboardSubItems
    : activeKey === 'pos' ? posSubItems
    : activeKey === 'auditoria' ? itemsConfiguracion(user?.roleCode).filter((i) => i.path !== PATH_DATOS_FISCALES || aSat)
    : activeKey ? (SUBNAV[activeKey] || []) : [];

  const navLateral: { key: string; label: string; path: string }[] = esCajero
    ? visibleNav
    : [
        ...visibleNav,
        ...(aEmp ? [{ key: 'empresas', label: 'Empresas', path: '/companies' }] : []),
        ...(aSuc ? [{ key: 'sucursales', label: 'Sucursales', path: '/branches' }] : []),
        ...(aUsu ? [{ key: 'usuarios', label: 'Usuarios', path: '/users' }] : []),
      ];
  const claveLateral = claveActivaLateral(loc.pathname, activeKey);
  const pestanasModulo = lateral ? pestanasLaterales(claveLateral, subItems) : subItems;
  const tituloPantalla = navLateral.find((m) => m.key === claveLateral)?.label ?? '';
  const barraPagina = useMarco((s) => s.pagina);
  const barra = lateral ? fundirPestanas(pestanasModulo, barraPagina?.items.length ?? 0, loc.pathname) : [];

  // ── Barra de módulos: lo que no cabe va al menú «Más» ──
  const navRef = useRef<HTMLElement>(null);
  const medidorRef = useRef<HTMLDivElement>(null);
  const masBtnRef = useRef<HTMLButtonElement>(null);
  const masMenuRef = useRef<HTMLDivElement>(null);
  const [anchosNav, setAnchosNav] = useState<number[]>([]);
  const [anchoMas, setAnchoMas] = useState(60);
  const [anchoDisponible, setAnchoDisponible] = useState(0);
  const [masAbierto, setMasAbierto] = useState(false);
  const huellaNav = visibleNav.map(m => m.key).join(',');

  useLayoutEffect(() => {
    const medir = () => {
      const hijos = medidorRef.current ? Array.from(medidorRef.current.children) as HTMLElement[] : [];
      if (!hijos.length) return;
      setAnchosNav(hijos.slice(0, -1).map(h => Math.ceil(h.getBoundingClientRect().width)));
      setAnchoMas(Math.ceil(hijos[hijos.length - 1].getBoundingClientRect().width));
    };
    medir();
    void document.fonts?.ready.then(medir);
  }, [huellaNav]);

  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const leer = () => setAnchoDisponible(el.clientWidth - 8);
    leer();
    const ro = new ResizeObserver(leer);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const idxActivo = visibleNav.findIndex(m => m.key === activeKey);
  const reparto = (anchosNav.length === visibleNav.length && anchoDisponible > 0)
    ? repartirNav(anchosNav, anchoDisponible, anchoMas, SEPARACION_NAV, idxActivo)
    : { visibles: visibleNav.map((_, i) => i), enMas: [] as number[] };
  const masActivo = reparto.enMas.some(i => visibleNav[i]?.key === activeKey);

  const abrirMas = () => {
    setMasAbierto(true);
    requestAnimationFrame(() => masMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
  };
  const cerrarMas = (devolverFoco = false) => {
    setMasAbierto(false);
    if (devolverFoco) masBtnRef.current?.focus();
  };
  const teclaMenuMas = (e: React.KeyboardEvent) => {
    const items = Array.from(masMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarMas(true); }
    else if (e.key === 'Tab') cerrarMas();
  };
  // Clic fuera cierra el menú; Alt+M lo abre desde cualquier pantalla (Alt+1…4 ya navega entre módulos).
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (masAbierto && !masMenuRef.current?.contains(e.target as Node) && !masBtnRef.current?.contains(e.target as Node)) setMasAbierto(false);
    };
    const atajo = (e: KeyboardEvent) => {
      if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyM' && reparto.enMas.length > 0) {
        e.preventDefault();
        if (masAbierto) cerrarMas(true); else { masBtnRef.current?.focus(); abrirMas(); }
      }
    };
    document.addEventListener('mousedown', fuera);
    window.addEventListener('keydown', atajo);
    return () => { document.removeEventListener('mousedown', fuera); window.removeEventListener('keydown', atajo); };
  });
  useEffect(() => { setMasAbierto(false); }, [loc.pathname]);

  // Un módulo de la barra (o del menú «Más»): enlace, o texto atenuado si falta elegir empresa.
  const estiloItem = (activo: boolean): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: 5,
    padding: '5px 10px', borderRadius: 6, fontSize: 13,
    border: activo ? '1px solid rgb(var(--accent-alt) / 0.4)' : '1px solid rgb(var(--veil) / 0.08)',
    background: activo ? 'rgb(var(--accent-alt) / 0.15)' : 'rgb(var(--veil) / 0.04)',
    color: activo ? 'rgb(var(--accent))' : 'rgb(var(--text-soft))',
    whiteSpace: 'nowrap', flexShrink: 0, textDecoration: 'none',
  });
  const itemNav = (m: typeof NAV[number], enMenu: boolean) => {
    const active = activeKey === m.key;
    const isDisabled = !activeCompany && operationalModules.includes(m.key);
    if (isDisabled) {
      return (
        <span key={m.key} role={enMenu ? 'menuitem' : undefined} aria-disabled="true" title="Elige una empresa para usar este módulo" style={{
          ...estiloItem(false),
          border: '1px solid rgb(var(--veil) / 0.03)', background: 'rgb(var(--veil) / 0.02)', color: 'rgb(var(--veil) / 0.18)',
          cursor: 'not-allowed', boxShadow: 'inset 0 1px 3px rgb(var(--scrim) / 0.5)', userSelect: 'none',
        }}>
          <span style={{ opacity: 0.3, display: 'flex' }}>{IC[m.key]}</span>
          {m.label}
        </span>
      );
    }
    return (
      <Link key={m.key} to={m.key === 'auditoria' ? rutaConfiguracion(user?.roleCode) : m.path}
        role={enMenu ? 'menuitem' : undefined} tabIndex={enMenu ? -1 : undefined}
        aria-current={active ? 'page' : undefined}
        onClick={() => setMasAbierto(false)}
        style={{
          ...estiloItem(active), cursor: 'pointer', transition: 'all 0.15s ease',
          boxShadow: active
            ? '0 1px 3px rgb(var(--scrim) / 0.4), inset 0 1px 0 rgb(var(--accent-alt) / 0.15)'
            : '0 1px 3px rgb(var(--scrim) / 0.4), inset 0 1px 0 rgb(var(--veil) / 0.06)',
        }}
        onMouseEnter={e => { if (!active) { const el = e.currentTarget as HTMLElement; el.style.background = 'rgb(var(--veil) / 0.08)'; el.style.color = 'rgb(var(--text-bright))'; } }}
        onMouseLeave={e => { if (!active) { const el = e.currentTarget as HTMLElement; el.style.background = 'rgb(var(--veil) / 0.04)'; el.style.color = 'rgb(var(--text-soft))'; } }}
        onFocus={e => { if (enMenu) (e.currentTarget as HTMLElement).style.outline = '2px solid rgb(var(--accent-alt))'; }}
        onBlur={e => { (e.currentTarget as HTMLElement).style.outline = ''; }}
      >
        <span style={{ opacity: active ? 0.9 : 0.55, display: 'flex' }}>{IC[m.key]}</span>
        {m.label}
      </Link>
    );
  };

  const userInitials = (() => {
    const n = user?.name || user?.email || '';
    const p = n.split(/[\s@]/);
    return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || '?';
  })();

  // Shared hover handler helpers
  const hoverOn  = (el: HTMLElement, col: string) => { el.style.color = col; };
  const hoverOff = (el: HTMLElement, col: string) => { el.style.color = col; };

  const iconos: Record<string, React.ReactNode> = { ...IC, empresas: IC.centro_soluciones, sucursales: IC.pos, usuarios: IC.rh };

  return (
    <>
      {lateral && (
        <aside className="lateral" aria-label="Navegación principal">
          <div className="lateral-marca">
            <MarcaBarra plegada={plegada} />
            <button type="button" className="boton-plano" onClick={alternarLateral} aria-label={plegada ? 'Mostrar nombres del menú' : 'Contraer el menú'} aria-expanded={!plegada}>{plegada ? '»' : '«'}</button>
          </div>
          <nav aria-label="Módulos" className="lateral-lista">
            {agruparNav(navLateral).map((g) => (
              <div key={g.titulo || 'inicio'}>
                {g.titulo && <div className="lateral-grupo">{g.titulo}</div>}
                {g.items.map((m) => {
                  const contenido = <>{iconos[m.key]}<span className="lateral-texto">{m.label}</span></>;
                  if (!activeCompany && operationalModules.includes(m.key as ModKey)) {
                    return <span key={m.key} className="lateral-item" aria-disabled="true" title={`${m.label}: elige una empresa para usar este módulo`}>{contenido}</span>;
                  }
                  return <Link key={m.key} className="lateral-item" title={m.label} aria-current={claveLateral === m.key ? 'page' : undefined} to={m.key === 'auditoria' ? rutaConfiguracion(user?.roleCode) : m.path}>{contenido}</Link>;
                })}
              </div>
            ))}
          </nav>
          <MarcaPie />
        </aside>
      )}

      {/* ── Main topbar ── */}
      <div className={lateral ? 'cabecera' : undefined} style={lateral ? undefined : {
        height: 52, background: 'rgb(var(--panel))',
        borderBottom: '1px solid rgb(var(--veil) / 0.06)',
        display: 'flex', alignItems: 'center',
        padding: '0 20px', flexShrink: 0,
        position: 'relative', zIndex: 100,
      }}>
        {lateral ? (
          <>
            <span className="cabecera-titulo">{tituloPantalla}</span>
            <div className="cabecera-acciones" ref={(el) => { if (useMarco.getState().acciones !== el) useMarco.setState({ acciones: el }); }} />
            <SelectorSkin />
            {!esCajero && (
              <button type="button" className="cabecera-buscar" onClick={() => window.dispatchEvent(new Event('estia:buscar'))}>
                <span>Buscar</span><span className="largo">pantalla o dato</span><kbd>Ctrl K</kbd>
              </button>
            )}
          </>
        ) : (
        <>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 1, marginRight: 28, flexShrink: 0 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: 'rgb(var(--text-soft))', letterSpacing: '0.1em' }}>ESTIA</span>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: 'rgb(var(--accent-alt))', letterSpacing: '0.1em' }}>ERP</span>
        </div>

        {/* Nav: lo que no cabe va al menú «Más» (se mide el ancho real de cada módulo, ver navOverflow.ts) */}
        <nav aria-label="Módulos" style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, height: '100%', gap: SEPARACION_NAV, padding: '0 4px', position: 'relative' }} ref={navRef}>
          {reparto.visibles.map(i => itemNav(visibleNav[i], false))}
          {reparto.enMas.length > 0 && (
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <button
                ref={masBtnRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={masAbierto}
                aria-controls="nav-mas-menu"
                title="Más módulos (Alt+M)"
                onClick={() => setMasAbierto(v => !v)}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirMas(); }
                }}
                style={{ ...estiloItem(masActivo), cursor: 'pointer', fontFamily: 'inherit' }}
              >
                Más
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d={masAbierto ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'}/></svg>
              </button>
              {masAbierto && (
                <div
                  id="nav-mas-menu"
                  ref={masMenuRef}
                  role="menu"
                  aria-label="Más módulos"
                  onKeyDown={teclaMenuMas}
                  style={{
                    position: 'absolute', top: 'calc(100% + 2px)', left: 0, minWidth: 190, zIndex: 1000,
                    background: 'rgb(var(--popover))', border: '1px solid rgb(var(--veil) / 0.09)', borderRadius: 8,
                    boxShadow: '0 8px 24px rgb(var(--scrim) / 0.5)', padding: 4, display: 'flex', flexDirection: 'column', gap: 2,
                  }}
                >
                  {reparto.enMas.map(i => itemNav(visibleNav[i], true))}
                </div>
              )}
            </div>
          )}
          {/* Medidor invisible: ancho natural de cada módulo y del botón «Más» */}
          <div ref={medidorRef} aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden', pointerEvents: 'none', height: 0, overflow: 'hidden', display: 'flex', gap: SEPARACION_NAV, width: 'max-content' }}>
            {visibleNav.map(m => (
              <span key={m.key} style={estiloItem(false)}>
                <span style={{ display: 'flex' }}>{IC[m.key]}</span>{m.label}
              </span>
            ))}
            <span style={estiloItem(false)}>Más<svg width="9" height="9" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></span>
          </div>
        </nav>
        </>
        )}

        {/* Right section */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, marginLeft: 12 }}>

          {/* Negocio activo (solo SOPORTE): el servidor exige un negocio explícito en listados y altas */}
          <SelectorNegocio />

          {/* Context switcher: misma etiqueta que «Negocio»; «Sucursal» si la empresa repite el nombre del negocio */}
          <EtiquetaCampo texto={ctxEtiqueta.etiqueta} activo={ctxEtiqueta.activo} />
          <div ref={ctxRef} style={{ position: 'relative' }}>
            {isRestricted ? (
              <div style={{
                padding: '5px 10px', fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))',
                background: 'rgb(var(--veil) / 0.03)', border: '1px solid rgb(var(--veil) / 0.06)',
                borderRadius: 6, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {ctxLabel}
              </div>
            ) : (
              <button ref={ctxBtnRef} onClick={openCtx} aria-haspopup="menu" aria-expanded={ctxOpen} aria-label={`${ctxEtiqueta.etiqueta}: ${ctxEtiqueta.texto}`} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 10px', background: 'rgb(var(--veil) / 0.04)',
                border: '1px solid rgb(var(--veil) / 0.08)', borderRadius: 6,
                color: 'rgb(var(--text-soft))', fontSize: 12, cursor: 'pointer',
                maxWidth: 220, overflow: 'hidden',
              }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ctxLabel}</span>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d={ctxOpen ? "M18 15l-6-6-6 6" : "M6 9l6 6 6-6"}/></svg>
              </button>
            )}

            {ctxOpen && (
              <div ref={ctxMenuRef} role="menu" aria-label={ctxEtiqueta.etiqueta} onKeyDown={teclaMenuCtx} style={{
                position: 'absolute', top: 'calc(100% + 4px)', right: 0,
                background: 'rgb(var(--popover))', border: '1px solid rgb(var(--veil) / 0.09)',
                borderRadius: 8, width: 230, zIndex: 1000,
                boxShadow: '0 8px 24px rgb(var(--scrim) / 0.5)',
                overflow: 'hidden',
              }}>
                {ctxPhase === 'company' ? (
                  <>
                    <div style={{ padding: '8px 12px 4px', fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Empresa</div>
                    {isAdmin && (
                      <CtxItem
                        label={ctxSwitching ? 'Cambiando…' : 'Vista Global'}
                        icon={<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>}
                        active={!activeCompany}
                        disabled={ctxSwitching}
                        onClick={clearCtx}
                      />
                    )}
                    {companies.length === 0 && !companiesListas && <div style={{ padding: '8px 12px', fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))' }}>Cargando...</div>}
                    {companies.length === 0 && companiesListas && companiesError && <div role="status" style={{ padding: '8px 12px', fontSize: 12, lineHeight: 1.4, color: 'rgb(var(--text-1))' }}>No se pudo cargar la lista de empresas. Cierra el menú e inténtalo de nuevo.</div>}
                    {companies.length === 0 && companiesListas && !companiesError && (
                      <div role="status" style={{ padding: '8px 12px 10px', fontSize: 12, lineHeight: 1.4, color: 'rgb(var(--text-1))' }}>
                        <strong style={{ display: 'block', marginBottom: 2 }}>Sin empresas</strong>
                        Este negocio aún no tiene empresas. Crea la primera en{' '}
                        <Link to="/companies" onClick={() => setCtxOpen(false)} style={{ color: 'rgb(var(--text-1))', textDecoration: 'underline', fontWeight: 600 }}>Empresas</Link>.
                      </div>
                    )}
                    {agruparEmpresas(companies, negociosLista, user?.roleCode === 'SOPORTE' && !negocioNombre).map((g) => (
                      <div key={g.clave} role="group" aria-label={g.encabezado ?? 'Empresas'}>
                        {g.encabezado && (
                          <div style={{ padding: '6px 12px 2px', fontSize: 12, fontWeight: 600, color: 'rgb(var(--text-1))', borderTop: '1px solid rgb(var(--veil) / 0.08)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`Negocio: ${g.encabezado}`}>{g.encabezado}</div>
                        )}
                        {g.filas.map((f) => (
                          <CtxItem key={f.empresa.id} label={f.etiqueta} title={f.tooltip} active={activeCompany?.id === f.empresa.id}
                            disabled={ctxSwitching}
                            onClick={() => pickCompany(f.empresa as Company)}
                            after={<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>}
                          />
                        ))}
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    <div style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 6, borderBottom: '1px solid rgb(var(--veil) / 0.06)' }}>
                      <button
                        role="menuitem"
                        tabIndex={-1}
                        onClick={() => { setCtxPhase('company'); setPendingCo(null); }}
                        disabled={ctxSwitching}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none',
                          color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', cursor: ctxSwitching ? 'default' : 'pointer', fontSize: 12, padding: 0,
                          opacity: ctxSwitching ? 0.5 : 1,
                        }}>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
                        Volver
                      </button>
                      <span style={{ fontSize: 12, color: 'rgb(var(--veil) / max(0.6, var(--alfa-texto-min)))', fontWeight: 500 }}>{pendingCo?.name}</span>
                    </div>
                    <CtxItem
                      label={ctxSwitching ? 'Cambiando…' : 'Ver toda la empresa'}
                      icon={<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><rect x="2" y="7" width="20" height="15" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>}
                      active={activeCompany?.id === pendingCo?.id && !activeBranch}
                      disabled={ctxSwitching}
                      onClick={viewFullCompany}
                    />
                    <div style={{ padding: '6px 12px 4px', fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Sucursal</div>
                    {branches.length === 0 && <div style={{ padding: '8px 12px', fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))' }}>Cargando...</div>}
                    {branches.map(br => (
                      <CtxItem
                        key={br.id}
                        label={br.name}
                        active={activeBranch?.id === br.id}
                        disabled={ctxSwitching}
                        onClick={() => pickBranch(br)}
                      />
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Divider */}
          <div style={{ width: 1, height: 20, background: 'rgb(var(--veil) / 0.08)' }} />

          {/* User */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              background: 'rgb(var(--chip))', border: '1px solid rgb(var(--accent-alt) / 0.25)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 600, color: 'rgb(var(--accent))', flexShrink: 0,
            }}>
              {userInitials}
            </div>
            <div style={{ lineHeight: 1.2 }}>
              <div style={{ fontSize: 12, color: 'rgb(var(--text-soft))', fontWeight: 500 }}>{user?.name?.split(' ')[0] || user?.email?.split('@')[0]}</div>
              <div style={{ fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))' }}>{user?.roleCode}</div>
            </div>
            <button onClick={triggerLogout} style={{
              fontSize: 12, color: 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))', background: 'transparent',
              border: 'none', cursor: 'pointer', padding: '4px 6px', borderRadius: 4,
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'rgb(var(--text-soft))'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))'; }}
            >
              Salir
            </button>
          </div>
        </div>
      </div>

      {/* ── Subnav ── */}
      {lateral && barra.length > 0 && (
        <nav aria-label="Secciones del módulo" className="pestanas">
          {barra.map((e) => {
            if (e.tipo === 'ruta') { const item = pestanasModulo[e.indice]; return <Link key={item.path} to={item.path} aria-current={isSubActive(item, loc) ? 'page' : undefined}>{item.label}</Link>; }
            const p = barraPagina!.items[e.indice];
            return <button key={p.id} type="button" aria-current={barraPagina!.activa === p.id ? 'page' : undefined} onClick={() => barraPagina!.elegir(p.id)}>{p.label}</button>;
          })}
        </nav>
      )}
      {!lateral && subItems.length > 0 && (
        <div style={{
          height: 40, background: 'rgb(var(--panel))',
          borderBottom: '1px solid rgb(var(--veil) / 0.05)',
          display: 'flex', alignItems: 'stretch',
          padding: '0 20px', flexShrink: 0,
          overflowX: 'auto', position: 'relative', zIndex: 99,
        }}>
          {subItems.map(item => {
            const active = isSubActive(item, loc);
            return (
              <Link key={item.path} to={item.path} style={{
                display: 'flex', alignItems: 'center',
                padding: '0 14px', height: '100%', textDecoration: 'none',
                fontSize: 12, fontWeight: active ? 500 : 400,
                color: active ? 'rgb(var(--text-soft))' : 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))',
                borderBottom: active ? '2px solid rgb(var(--veil) / 0.25)' : '2px solid transparent',
                whiteSpace: 'nowrap', transition: 'color 0.15s', flexShrink: 0,
              }}
              onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.color = 'rgb(var(--veil) / max(0.65, var(--alfa-texto-min)))'; }}
              onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.color = 'rgb(var(--veil) / max(0.5, var(--alfa-texto-min)))'; }}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

// Helper item component for dropdown
function CtxItem({
  label, title, icon, after, active, disabled, onClick,
}: {
  label: string; title?: string; icon?: React.ReactNode; after?: React.ReactNode;
  active?: boolean; disabled?: boolean; onClick: () => void;
}) {
  return (
    <div
      role="menuitem"
      tabIndex={disabled ? undefined : -1}
      aria-disabled={disabled || undefined}
      aria-current={active ? 'true' : undefined}
      title={title ?? label}
      onClick={disabled ? undefined : onClick}
      onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }}
      onFocus={(e) => { e.currentTarget.style.background = 'rgb(var(--veil) / 0.1)'; e.currentTarget.style.outline = '2px solid rgb(var(--accent-alt))'; e.currentTarget.style.outlineOffset = '-2px'; }}
      onBlur={(e) => { e.currentTarget.style.background = active ? 'rgb(var(--veil) / 0.04)' : 'transparent'; e.currentTarget.style.outline = 'none'; }}
      style={{
      outline: 'none',
      padding: '8px 12px', fontSize: 12.5, cursor: disabled ? 'default' : 'pointer',
      color: active ? 'rgb(var(--text-soft))' : 'rgb(var(--veil) / max(0.55, var(--alfa-texto-min)))',
      background: active ? 'rgb(var(--veil) / 0.04)' : 'transparent',
      opacity: disabled ? 0.55 : 1,
      display: 'flex', alignItems: 'center', gap: 8,
      transition: 'background 0.1s',
    }}
    onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLElement).style.background = 'rgb(var(--veil) / 0.07)'; }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = active ? 'rgb(var(--veil) / 0.04)' : 'transparent'; }}
    >
      {icon && <span style={{ opacity: 0.6, display: 'flex' }}>{icon}</span>}
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      {after && <span style={{ opacity: 0.35, display: 'flex' }}>{after}</span>}
    </div>
  );
}
