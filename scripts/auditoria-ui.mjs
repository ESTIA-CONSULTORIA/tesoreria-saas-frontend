// Auditoría automática de interfaz (COLA-08, Lote 0). SOLO LOCAL: backend real + BD desechable + datos de demo. Nunca toca producción.
// Por rol y ruta: % de pantalla usado, scrolls, contraste, captura (1366x768, 1536x791 y celular) y un clic en cada botón/enlace/pestaña
// visible (con la página recién cargada) para hallar los que no cambian URL, DOM, red, diálogo, descarga ni almacenamiento.
// Uso: node scripts/auditoria-ui.mjs   (Postgres local en 127.0.0.1:54329 y Chrome). Variables: ROLES=ADMIN,CAJERO  SALIDA=carpeta
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const BACK = path.resolve('../backend');
const API = 'http://127.0.0.1:3300';
const WEB = 'http://127.0.0.1:5174';
const SALIDA = path.resolve(process.env.SALIDA || '../coordinacion/capturas/rediseno');
process.env.EJECUTIVO_MOVIL_ACTIVO = 'si';

const ROLES = {
  ADMIN: ['admin@demo.com', 'Admin123'],
  GERENTE: ['gerente@demo.com', 'Admin123'],
  CONTADOR: ['contador@demo.com', 'Admin123'],
  CAJERO: ['cajero@demo.com', '1234'],
  SOPORTE: ['admin@estia.com', 'admin123'],
};
const RUTAS = ['/', '/dashboard', '/dashboard/mis-reportes', '/reports', '/reports/finanzas', '/reports/guardado', '/reports/negocio', '/reports/generador',
  '/pos', '/pos/cortes', '/pos/backfill', '/ventas-offline', '/mesas', '/mesero', '/corte', '/cocina', '/membresias', '/treasury', '/banks', '/movements', '/transfers',
  '/reconciliation', '/purchases', '/suppliers', '/ocr', '/costs', '/hr', '/companies', '/branches', '/users', '/roles', '/settings', '/settings/ticket',
  '/settings/fiscal', '/settings/appearance', '/settings/login-config', '/settings/corte-fields', '/settings/avisos', '/settings/importar', '/integrations',
  '/solutions', '/patients', '/executive', '/administration', '/logs', '/soporte/dashboard', '/soporte/clientes', '/soporte/planes', '/soporte/monitoreo',
  '/soporte/pruebas', '/soporte/config'];
const VISTAS = { '1366x768': { width: 1366, height: 768 }, '1536x791': { width: 1536, height: 791 }, celular: { width: 390, height: 844 } };
const MAX_POR_PANTALLA = 70;
// Se corre por tramos (y se reanuda donde quedó) para no perder avance si la máquina corta el proceso.
const INICIO = Date.now();
const PRESUPUESTO = Number(process.env.PRESUPUESTO_MS || 330000);

const hijos = [];
function lanzar(cmd, args, opts, marca, ms) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { ...opts, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    hijos.push(p);
    let listo = false;
    const alVer = (d) => { if (!listo && String(d).includes(marca)) { listo = true; resolve(p); } };
    p.stdout.on('data', alVer); p.stderr.on('data', alVer);
    p.on('exit', (c) => { if (!listo) reject(new Error(`${cmd} terminó con código ${c}`)); });
    setTimeout(() => { if (!listo) reject(new Error(`Tiempo agotado: ${marca}`)); }, ms);
  });
}
const apagar = () => { for (const h of hijos) { try { execSync('taskkill /pid ' + h.pid + ' /T /F', { stdio: 'ignore' }); } catch { /* ya */ } } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function asentar(page) {
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  await espera(150);
}

let ipN = 1;
async function entrar(ctx, rol) {
  const [email, password] = ROLES[rol];
  const r = await ctx.request.post(`${API}/api/v1/auth/login`, { data: { email, password }, headers: { 'X-Forwarded-For': `10.9.${ipN % 250}.${(ipN++ % 250) + 1}` } });
  if (!r.ok()) throw new Error(`login ${rol}: ${r.status()}`);
}

// Empresa/sucursal activas (como las elegiría la persona) y, para SOPORTE, el negocio.
async function preparar(page, rol) {
  await page.goto(`${WEB}/dashboard`); await asentar(page);
  if (rol === 'SOPORTE') {
    const sel = page.getByLabel('Negocio activo (SOPORTE)');
    if (await sel.count()) {
      const ops = await sel.locator('option').allTextContents();
      const i = ops.findIndex((t, n) => n > 0 && !/demo b|negocio b/i.test(t));
      await sel.selectOption({ index: Math.max(1, i) }); await asentar(page);
    }
  }
  await page.evaluate(async (api) => {
    const get = async (u) => { const r = await fetch(api + '/api/v1' + u, { credentials: 'include' }); return r.ok ? r.json() : []; };
    const emps = await get('/companies'); if (!Array.isArray(emps) || !emps.length) return;
    const sucs = await get('/branches');
    const emp = emps.find((c) => /Saz/.test(c.tradeName || c.legalName || '')) ?? emps[0];
    const suc = (Array.isArray(sucs) ? sucs : []).find((b) => b.companyId === emp.id);
    localStorage.setItem('active_company_id', emp.id); localStorage.setItem('active_company_name', emp.tradeName || emp.legalName);
    if (suc) { localStorage.setItem('active_branch_id', suc.id); localStorage.setItem('active_branch_name', suc.name); }
  }, API);
}

async function ir(page, ruta) {
  await page.goto(`${WEB}${ruta}`); await asentar(page);
  // La terminal de caja pide re-identificarse con NIP
  if (ruta === '/pos') {
    const nip = page.locator('input[type="password"]').first();
    const seguir = page.getByRole('button', { name: /Continuar/ });
    if (await nip.count() && await seguir.count()) { await nip.fill('1234').catch(() => {}); await seguir.first().click().catch(() => {}); await asentar(page); }
  }
}

const medir = () => {
  const vw = innerWidth, vh = innerHeight;
  let abajo = 0, izq = vw, der = 0;
  for (const el of document.querySelectorAll('body *')) {
    const hoja = ['INPUT', 'SELECT', 'TEXTAREA', 'IMG', 'svg', 'CANVAS', 'BUTTON'].includes(el.tagName) || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hoja || el.closest('.lateral')) continue; // la barra lateral no cuenta como contenido
    const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    if (!r.width || !r.height || s.visibility === 'hidden' || +s.opacity === 0 || r.top >= vh || r.left >= vw || r.right <= 0) continue;
    abajo = Math.max(abajo, Math.min(r.bottom, vh)); izq = Math.min(izq, Math.max(r.left, 0)); der = Math.max(der, Math.min(r.right, vw));
  }
  const scrolls = [];
  const d = document.documentElement;
  if (d.scrollHeight > vh + 4) scrolls.push({ donde: 'página', eje: 'vertical', ve: vh, total: d.scrollHeight });
  if (d.scrollWidth > vw + 4) scrolls.push({ donde: 'página', eje: 'horizontal', ve: vw, total: d.scrollWidth });
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el);
    const nombre = () => (el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''));
    if (/auto|scroll/.test(s.overflowY) && el.clientHeight > 40 && el.scrollHeight > el.clientHeight + 4) scrolls.push({ donde: nombre(), eje: 'vertical', ve: el.clientHeight, total: el.scrollHeight });
    if (/auto|scroll/.test(s.overflowX) && el.clientWidth > 40 && el.scrollWidth > el.clientWidth + 4) scrolls.push({ donde: nombre(), eje: 'horizontal', ve: el.clientWidth, total: el.scrollWidth });
  }
  const enlaces = [...document.querySelectorAll('a[href],button')].map((e) => ((e.getAttribute('href') || '') + ' ' + (e.getAttribute('aria-label') || '') + ' ' + (e.textContent || '')).toLowerCase());
  const salida = enlaces.some((t) => /\/dashboard|volver|salir al|regresar|inicio|dashboard/.test(t));
  return { alto: Math.round((abajo / vh) * 100), ancho: Math.round((Math.max(0, der - izq) / vw) * 100), margenIzq: Math.round(izq), scrolls, salida, texto: (document.body.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 160) };
};

// Marca cada control visible con data-aud y devuelve su firma estable.
const enumerar = () => {
  const vistos = new Map(); const out = [];
  const base = new Set(document.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="menuitem"], summary, input[type="button"], input[type="submit"]'));
  for (const el of document.querySelectorAll('div, span, li, tr, td, article, section')) {
    if (getComputedStyle(el).cursor !== 'pointer') continue;
    if (el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer') continue;
    if (el.closest('button, a, label, [role="button"], [role="tab"]') || el.querySelector('button, a[href], input, select')) continue;
    base.add(el);
  }
  let n = 0;
  for (const el of [...document.querySelectorAll('body *')].filter((e) => base.has(e))) {
    const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    if (r.width < 4 || r.height < 4 || s.visibility === 'hidden' || +s.opacity === 0) continue;
    const texto = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 60) || '(solo icono)';
    const clave = el.tagName + '|' + texto.replace(/\d+/g, '#') + '|' + (el.getAttribute('href') || '');
    const k = vistos.get(clave) || 0; vistos.set(clave, k + 1);
    if (k >= 1 && el.closest('tr, li, tbody')) continue; // mismos botones por fila: basta uno
    // ¿ya está seleccionado? (pulsarlo no tiene por qué cambiar nada)
    let activo = ['aria-selected', 'aria-current', 'aria-pressed'].some((a) => el.getAttribute(a) && el.getAttribute(a) !== 'false') || /(^|[\s_-])(active|activo|selected)($|[\s_-])/i.test(String(el.className));
    const hermanos = [...(el.parentElement?.children || [])].filter((h) => h.tagName === el.tagName);
    if (!activo && hermanos.length > 1) {
      const estilo = (h) => { const c = getComputedStyle(h); return [c.backgroundColor, c.color, c.borderBottomColor, c.borderBottomWidth, c.fontWeight].join(); };
      const mio = estilo(el);
      activo = hermanos.filter((h) => estilo(h) === mio).length === 1 && hermanos.filter((h) => h !== el).every((h) => estilo(h) === estilo(hermanos.find((x) => x !== el)));
    }
    el.setAttribute('data-aud', String(n));
    out.push({ n: n++, firma: clave + '|' + k, texto, tag: el.tagName.toLowerCase(), href: el.getAttribute('href') || '', deshabilitado: !!el.disabled || el.getAttribute('aria-disabled') === 'true', activo, global: !!el.closest('header, nav, [data-topbar]') && r.top < 130 });
  }
  return out;
};

const sinOrden = (f) => f.split('|').slice(0, 3).join('|');
const CIERRA_SESION = /cerrar sesi[oó]n|^salir$|logout|⏻/i;

async function probar(page, rol, ruta, camino) {
  // camino = firmas a pulsar en orden; la última es la que se evalúa
  await ir(page, ruta);
  let lista = [];
  for (let i = 0; i < camino.length; i++) {
    let el;
    for (let k = 0; k < 6 && !el; k++) {
      if (k) await espera(500);
      lista = await page.evaluate(enumerar);
      el = lista.find((e) => e.firma === camino[i]) ?? (k === 5 ? lista.find((e) => sinOrden(e.firma) === sinOrden(camino[i])) : undefined);
    }
    if (!el) return { efecto: 'no-reaparece' };
    const loc = page.locator(`[data-aud="${el.n}"]`);
    if (i < camino.length - 1) { await loc.click({ timeout: 2500 }).catch(() => {}); await asentar(page); continue; }
    await loc.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {});
    await loc.hover({ timeout: 1500 }).catch(() => {});
    // Línea base: lo que cambia solo (relojes, animaciones, sondeos) no cuenta como efecto del clic
    await page.evaluate(() => {
      window.__mut = []; window.__ruido = new Set();
      window.__obs = new MutationObserver((ms) => { for (const m of ms) (window.__midiendo ? window.__mut : null) ? window.__mut.push(m.target) : window.__ruido.add(m.target); });
      window.__obs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    await loc.evaluate((e) => { window.__yo = e; }).catch(() => {});
    await espera(350);
    const efectos = new Set(); const errores = [];
    const alReq = (q) => { if (q.url().startsWith(API)) efectos.add('red'); };
    const alDlg = (d) => { efectos.add('diálogo del navegador'); d.dismiss().catch(() => {}); };
    const alDesc = () => efectos.add('descarga');
    const alPop = (p) => { efectos.add('ventana nueva'); p.close().catch(() => {}); };
    const alArchivo = () => efectos.add('selector de archivo');
    const alResp = (x) => { if (x.url().startsWith(API) && x.status() >= 400) errores.push(`${x.status()} ${x.url().replace(API + '/api/v1', '').split('?')[0]}`); };
    const alError = (e) => errores.push('JS: ' + e.message.slice(0, 120));
    const alCons = (m) => { if (m.text() === '__imprimir') efectos.add('imprimir'); };
    page.on('request', alReq); page.on('dialog', alDlg); page.on('download', alDesc); page.on('popup', alPop); page.on('filechooser', alArchivo); page.on('response', alResp); page.on('pageerror', alError); page.on('console', alCons);
    const antes = page.url();
    const almacen = await page.evaluate(() => { window.print = () => console.log('__imprimir'); window.__midiendo = true; return JSON.stringify(localStorage) + JSON.stringify(sessionStorage); });
    let fallo = null;
    await loc.click({ timeout: 2500 }).catch((e) => { fallo = /intercepts pointer/.test(e.message) ? 'tapado por otro elemento' : 'no se pudo pulsar'; });
    await espera(450); await asentar(page);
    if (page.url() !== antes) efectos.add('navega');
    const despues = await page.evaluate(() => ({ mut: window.__mut ? window.__mut.filter((t) => !window.__ruido.has(t) && !(window.__yo && window.__yo.contains(t))).length : -1, propio: window.__mut ? window.__mut.filter((t) => window.__yo && window.__yo.contains(t)).length : 0, almacen: JSON.stringify(localStorage) + JSON.stringify(sessionStorage) })).catch(() => ({ mut: -1, almacen: '' }));
    if (despues.mut !== 0) efectos.add('cambia la pantalla'); // -1 = la página se recargó
    if (despues.almacen !== almacen) efectos.add('guarda preferencia');
    if (!efectos.size && despues.propio) efectos.add('solo cambia su propio aspecto');
    page.off('request', alReq); page.off('dialog', alDlg); page.off('download', alDesc); page.off('popup', alPop); page.off('filechooser', alArchivo); page.off('response', alResp); page.off('pageerror', alError); page.off('console', alCons);
    const destino = new URL(page.url()).pathname;
    const vacio = efectos.has('navega') ? await page.evaluate(() => (document.querySelector('#root')?.innerText || '').trim().length < 5).catch(() => false) : false;
    const nuevos = efectos.has('navega') ? [] : (await page.evaluate(enumerar).catch(() => [])).filter((e) => !lista.some((a) => a.firma === e.firma));
    const conDialogo = await page.getByRole('dialog').count().catch(() => 0);
    if (efectos.has('guarda preferencia')) await page.evaluate((s) => { const o = JSON.parse(s); localStorage.clear(); for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, almacen.slice(0, almacen.lastIndexOf('}{') + 1)).catch(() => {});
    if (destino === '/login') await recuperar(page, rol);
    return { efecto: fallo ?? (efectos.size ? [...efectos].join(', ') : 'NINGUNO'), destino: efectos.has('navega') ? destino : '', vacio, errores: [...new Set(errores)].slice(0, 4), nuevos, conDialogo };
  }
  return { efecto: 'no-reaparece' };
}

async function recuperar(page, rol) { await entrar(page.context(), rol).catch(() => {}); await preparar(page, rol).catch(() => {}); }

async function auditarRol(browser, rol) {
  const archivo = path.join(SALIDA, `datos-${process.env.FASE ? process.env.FASE + '-' : ''}${rol}.json`);
  const res = existsSync(archivo) ? JSON.parse(readFileSync(archivo, 'utf8')) : { rol, pantallas: [], clics: [] };
  const hechas = new Set(res.pantallas.filter((p) => !p.error).map((p) => p.ruta));
  res.pantallas = res.pantallas.filter((p) => hechas.has(p.ruta)); res.clics = res.clics.filter((c) => hechas.has(c.ruta));
  const ctx = await browser.newContext({ viewport: VISTAS['1366x768'], locale: 'es-MX', acceptDownloads: true });
  await entrar(ctx, rol);
  let page = await ctx.newPage();
  await preparar(page, rol);
  if (rol === 'CAJERO') { // turno abierto para auditar la pantalla de venta
    await page.evaluate(async (api) => {
      const me = await (await fetch(api + '/api/v1/auth/me', { credentials: 'include' })).json(); const yo = me.user ?? me;
      await fetch(api + '/api/v1/pos/shifts', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sucursalId: yo.branchId, fondoInicial: 500, cajero: yo.id ?? yo.sub }) });
    }, API);
  }
  const globales = new Set(res.clics.filter((c) => c.global).map((c) => c.camino?.at(-1)));
  for (const ruta of RUTAS) {
    if (hechas.has(ruta)) continue;
    if (Date.now() - INICIO > PRESUPUESTO) { console.log('PARCIAL', rol, 'faltan', RUTAS.length - res.pantallas.length); await ctx.close(); return; }
    try {
      await page.close().catch(() => {}); page = await ctx.newPage(); // pestaña nueva por pantalla: evita que Chrome se quede sin memoria
      await ir(page, ruta);
      let final = new URL(page.url()).pathname;
      if (final === '/login') { await recuperar(page, rol); await ir(page, ruta); final = new URL(page.url()).pathname; }
      if (final !== ruta && ruta !== '/') { res.pantallas.push({ ruta, redirige: final }); writeFileSync(archivo, JSON.stringify(res, null, 1)); continue; }
      const carpeta = path.join(SALIDA, process.env.FASE || 'antes', rol); mkdirSync(carpeta, { recursive: true });
      const nombre = ruta.replace(/^\//, '').replace(/\//g, '_') || 'inicio';
      const p = { ruta, vistas: {} };
      for (const [v, tam] of Object.entries(VISTAS)) {
        await page.setViewportSize(tam); await espera(500); await asentar(page);
        p.vistas[v] = await page.evaluate(medir);
        await page.screenshot({ path: path.join(carpeta, `${nombre}-${v}.png`) });
        if (v === '1366x768') {
          await page.evaluate(axeSource);
          p.contraste = await page.evaluate(async () => { const r = await window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } }); const ns = r.violations.flatMap((x) => x.nodes); return { nodos: ns.length, ejemplos: ns.slice(0, 3).map((n) => ((document.querySelector(n.target[0])?.textContent || '').trim().slice(0, 30)) + ' — ' + (n.any[0]?.data?.contrastRatio ?? '?') + ':1') }; });
        }
      }
      await page.setViewportSize(VISTAS['1366x768']);
      res.pantallas.push(p);
      // Clics (a 1366x768). La barra de arriba se prueba una sola vez por rol.
      await ir(page, ruta);
      if (process.env.SIN_CLICS === '1') { console.log(rol, ruta, 'medida'); writeFileSync(archivo, JSON.stringify(res, null, 1)); continue; }
      const lista = await page.evaluate(enumerar);
      const cola = [];
      for (const e of lista) { if (e.global) { if (globales.has(e.firma)) continue; globales.add(e.firma); } cola.push({ e, camino: [e.firma] }); }
      p.controles = lista.length;
      const yaVistos = new Set(lista.map((e) => e.firma));
      const repetidos = {};
      for (let i = 0; i < cola.length && i < MAX_POR_PANTALLA; i++) {
        const { e, camino } = cola[i];
        // Botones idénticos que se repiten por renglón o tarjeta («Abrir …», «Excel de …»): bastan dos de cada uno
        const familia = /^(Abrir|Excel de|Fijar en favoritos|Quitar de favoritos|Editar|Eliminar|Desactivar|Ver) /.exec(e.texto)?.[1];
        if (familia && (repetidos[familia] = (repetidos[familia] || 0) + 1) > 2) continue;
        const via = camino.slice(0, -1).map((f) => f.split('|')[1]).join(' › ');
        if (CIERRA_SESION.test(e.texto)) { res.clics.push({ ruta, via, texto: e.texto, tag: e.tag, efecto: 'no probado (cierra sesión)' }); continue; }
        if (i && i % 12 === 0) { await page.close().catch(() => {}); page = await ctx.newPage(); }
        if (page.isClosed()) page = await ctx.newPage();
        if (e.deshabilitado) { res.clics.push({ ruta, via, texto: e.texto, tag: e.tag, efecto: 'deshabilitado' }); continue; }
        const r = await probar(page, rol, ruta, camino).catch((err) => ({ efecto: 'error de la auditoría: ' + err.message.split('\n')[0].slice(0, 100) }));
        if (/crashed/i.test(r.efecto)) { await page.close().catch(() => {}); page = await ctx.newPage(); }
        res.clics.push({ ruta, via, camino, texto: e.texto, tag: e.tag, activo: e.activo, global: e.global, efecto: r.efecto, destino: r.destino, vacio: r.vacio, errores: r.errores });
        // Un nivel más: lo que aparece al pulsar una pestaña o abrir un menú (no dentro de ventanas emergentes)
        if (camino.length === 1 && !r.conDialogo && r.nuevos?.length) for (const x of r.nuevos) { if (yaVistos.has(x.firma)) continue; yaVistos.add(x.firma); cola.push({ e: x, camino: [...camino, x.firma] }); }
      }
      if (cola.length > MAX_POR_PANTALLA) p.sinProbar = cola.length - MAX_POR_PANTALLA;
      console.log(rol, ruta, 'controles', Math.min(cola.length, MAX_POR_PANTALLA));
    } catch (e) {
      res.pantallas.push({ ruta, error: e.message.split('\n')[0].slice(0, 200) });
      console.log(rol, ruta, 'ERROR', e.message.split('\n')[0]);
      await entrar(ctx, rol).catch(() => {});
    }
    writeFileSync(archivo, JSON.stringify(res, null, 1));
  }
  await ctx.close();
  console.log('COMPLETO', rol);
}

async function main() {
  mkdirSync(SALIDA, { recursive: true });
  console.log('Arrancando backend y frontend locales…');
  await lanzar('npx', ['ts-node', '--transpile-only', 'test/ui/servidor-ui.ts'], { cwd: BACK, env: { ...process.env, DB_HOST: '127.0.0.1', DB_PORT: process.env.DB_PORT || '54329', UI_SIN_LIMITE: '1' } }, 'UI_SERVIDOR_LISTO', 240000);
  // Versión compilada en una carpeta aparte: carga mucho más rápido que el modo desarrollo y no cambia mientras se edita el código.
  const env = { ...process.env, VITE_API_URL: API };
  if (!existsSync('dist-auditoria/index.html')) execSync('npx vite build --outDir dist-auditoria', { env, stdio: 'ignore' });
  await lanzar('npx', ['vite', 'preview', '--outDir', 'dist-auditoria', '--port', '5174', '--strictPort', '--host', '127.0.0.1'], { cwd: process.cwd(), env }, '5174', 120000);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const roles = (process.env.ROLES || Object.keys(ROLES).join(',')).split(',');
    for (const r of roles) await auditarRol(browser, r).catch((e) => console.log('ROL', r, 'falló:', e.message));
  } finally { await browser.close(); }
}
main().then(() => { apagar(); process.exit(0); }).catch((e) => { console.error(e); apagar(); process.exit(1); });
