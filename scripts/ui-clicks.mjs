// Pruebas de pantallas (clics) en ambiente LOCAL: arranca el backend real con la BD de pruebas y el frontend, abre Chrome y recorre
// login, POS, Compras, Tesorería, RH, Costos y el portal del empleado como lo haría una persona, a 1366x768 y en móvil.
// Uso: npm run test:ui   (requiere Postgres local de pruebas en 127.0.0.1:54329 y Chrome instalado). Nunca toca producción.
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const BACK = path.resolve('../backend');
const API = 'http://127.0.0.1:3300';
const WEB = 'http://127.0.0.1:5174';
// El servidor de pruebas abre el celular (en producción es la variable EJECUTIVO_MOVIL_ACTIVO).
process.env.EJECUTIVO_MOVIL_ACTIVO = 'si';
const hijos = [];
const resultados = [];

function lanzar(cmd, args, opts, marca, ms) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { ...opts, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    hijos.push(p);
    let listo = false;
    const alVer = (d) => { for (const l of String(d).split('\n')) if (l.startsWith('UI_ACCESO')) console.log(l.trim()); if (!listo && String(d).includes(marca)) { listo = true; resolve(p); } };
    p.stdout.on('data', alVer); p.stderr.on('data', alVer);
    p.on('exit', (c) => { if (!listo) reject(new Error(`${cmd} terminó con código ${c} antes de estar listo`)); });
    setTimeout(() => { if (!listo) reject(new Error(`Tiempo agotado esperando: ${marca}`)); }, ms);
  });
}
function apagar() { for (const h of hijos) { try { execSync('taskkill /pid ' + h.pid + ' /T /F', { stdio: 'ignore' }); } catch { /* ya terminó */ } } }

async function paso(nombre, fn) {
  try { await fn(); resultados.push({ pantalla: nombre, estado: 'OK' }); console.log(`  ✓ ${nombre}`); }
  catch (e) { try { mkdirSync('test-resultados', { recursive: true }); await paginaActual?.screenshot({ path: 'test-resultados/falla-' + String(resultados.length + 1).padStart(2, '0') + '.png' }); } catch { /* sin captura */ } resultados.push({ pantalla: nombre, estado: 'FALLA', detalle: String(e?.message ?? e).split('\n')[0].slice(0, 300) }); console.log(`  ✗ ${nombre}: ${String(e?.message ?? e).split('\n').slice(0, 4).join(' | ')}`); }
}

let paginaActual = null;
// Sesión por la API (con una IP propia para no chocar con el límite de intentos de login) y luego la pantalla ya con la sesión puesta.
async function conSesion(browser, viewport, correo, clave, ip) {
  const ctx = await browser.newContext({ viewport, locale: 'es-MX' });
  const r = await ctx.request.post(`${API}/api/v1/auth/login`, { data: { email: correo, password: clave }, headers: { 'X-Forwarded-For': ip } });
  if (!r.ok()) throw new Error('login por API: ' + r.status());
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push('JS: ' + e.message));
  page.on('response', (x) => { if (x.status() >= 500 && x.url().startsWith(API)) errores.push(`HTTP ${x.status()} ${x.url().replace(API, '')}`); });
  page.errores = errores;
  paginaActual = page;
  return page;
}
const accesibilidad = [];
async function axe(page, nombre) {
  await page.evaluate(axeSource);
  const r = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, impacto: v.impact, nodos: v.nodes.length, ejemplos: v.nodes.slice(0, 4).map((n) => ({ el: n.target.join(' '), msg: (n.any[0]?.message || '').slice(0, 140) })) })));
  const aaa = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast-enhanced'] } })).violations.reduce((n, v) => n + v.nodes.length, 0));
  accesibilidad.push({ pantalla: nombre, aaa, graves: r.filter((v) => ['serious', 'critical'].includes(v.impacto)), otras: r.filter((v) => !['serious', 'critical'].includes(v.impacto)).length });
}

async function nueva(browser, viewport) {
  const ctx = await browser.newContext({ viewport, locale: 'es-MX' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push('JS: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 500 && r.url().startsWith(API)) errores.push(`HTTP ${r.status()} ${r.url().replace(API, '')}`); });
  page.errores = errores;
  paginaActual = page;
  return page;
}
const sinErrores = (page) => { if (page.errores.length) throw new Error('Errores en la pantalla: ' + page.errores.slice(0, 3).join(' | ')); };

async function iniciarSesion(page, correo, clave) {
  await page.goto(`${WEB}/login`);
  await page.getByRole('button', { name: /Sistema Principal/ }).press('Enter');
  await page.getByPlaceholder('Correo electrónico').fill(correo);
  await page.getByPlaceholder('Contraseña').fill(clave);
  await page.getByRole('button', { name: /Ingresar/ }).click();
}

async function main() {
  console.log('Arrancando backend de pruebas…');
  await lanzar('npx', ['ts-node', '--transpile-only', 'test/ui/servidor-ui.ts'], { cwd: BACK, env: { ...process.env, DB_HOST: '127.0.0.1', DB_PORT: process.env.DB_PORT || '54329' } }, 'UI_SERVIDOR_LISTO', 240000);
  console.log('Arrancando frontend…');
  await lanzar('npx', ['vite', '--port', '5174', '--strictPort', '--host', '127.0.0.1'], { cwd: process.cwd(), env: { ...process.env, VITE_API_URL: API } }, 'ready in', 120000);

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    // ───────── ERP a 1366x768 ─────────
    let page = await nueva(browser, { width: 1366, height: 768 });
    console.log('ERP (1366x768)');
    await paso('Login: clave incorrecta muestra un mensaje en español', async () => {
      await iniciarSesion(page, 'admin@demo.com', 'clave-mala-1');
      await page.getByText(/incorrect|inválid|Credenciales/i).first().waitFor({ timeout: 10000 });
    });
    await paso('Login: administrador entra al sistema', async () => {
      await iniciarSesion(page, 'admin@demo.com', 'Admin123');
      await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 });
      sinErrores(page);
    });
    // Elegir la primera empresa y sucursal (como lo haría la persona en el selector de arriba)
    await paso('Selector de empresa y sucursal', async () => {
      const dato = await page.evaluate(async (api) => {
        const get = async (u) => (await fetch(api + '/api/v1' + u, { credentials: 'include' })).json();
        const todas = await get('/companies');
        const emp = todas.find((c) => /Saz/.test(c.tradeName || c.legalName || '')) ?? todas[0]; // la del empleado de prueba (el orden sin ORDER BY cambia al actualizar una fila)
        const suc = (await get('/branches')).find((b) => b.companyId === emp.id);
        return { emp: { id: emp.id, name: emp.tradeName || emp.legalName }, suc: { id: suc.id, name: suc.name } };
      }, API);
      await page.evaluate((d) => { localStorage.setItem('active_company_id', d.emp.id); localStorage.setItem('active_company_name', d.emp.name); localStorage.setItem('active_branch_id', d.suc.id); localStorage.setItem('active_branch_name', d.suc.name); }, dato);
    });
    const abrir = async (ruta, texto, nombre, extra) => paso(nombre, async () => {
      await page.goto(`${WEB}${ruta}`);
      await page.getByText(texto).first().waitFor({ timeout: 20000 });
      if (extra) await extra();
      await axe(page, nombre);
      sinErrores(page);
    });
    await abrir('/dashboard', /Dashboard|Resumen|Ventas|Tesorer/i, 'Dashboard');
    await abrir('/pos', /Punto de venta|Abrir turno|Caja|Turno|Mesa|Producto/i, 'POS');
    await abrir('/purchases', /Compras|Órdenes|Facturas|Proveedor/i, 'Compras');
    await abrir('/treasury', /Tesorer|Flujo|Cuentas/i, 'Tesorería');
    await abrir('/costs', /Costos|Insumos|Recetas/i, 'Costos e inventario', async () => {
      await page.getByRole('button', { name: 'Almacenes' }).click();
      await page.getByText('Existencias por almacén').waitFor({ timeout: 10000 });
    });
    await abrir('/hr', /Recursos|Empleados|Nómina|Solicitudes/i, 'RH', async () => {
      await page.getByRole('button', { name: 'Vacaciones' }).last().click();
      await page.getByText(/Portal del empleado: recibos, cartas y correcciones/).waitFor({ timeout: 10000 });
    });
    await paso('RH: la ficha del empleado muestra «Acceso al portal del empleado»', async () => {
      await page.goto(`${WEB}/hr`);
      await page.getByRole('button', { name: 'Editar' }).first().click();
      await page.getByRole('button', { name: /Relación Laboral/ }).click();
      await page.getByText('Acceso al portal del empleado').waitFor({ timeout: 15000 });
      sinErrores(page);
    });
    for (const [vpNombre, vp] of [['1366x768', { width: 1366, height: 768 }], ['1920x1080', { width: 1920, height: 1080 }]]) {
      await paso(`Usuarios y Roles ${vpNombre}: roles como chips, buscar, filtrar, abrir detalle y crear usuario, sin scroll de página`, async () => {
        await page.setViewportSize(vp);
        await page.goto(`${WEB}/users`);
        await page.getByRole('button', { name: 'Todos (' }).waitFor({ timeout: 20000 });
        const filas = page.locator('tbody tr');
        await filas.first().waitFor({ timeout: 10000 });
        const total = await filas.count();
        // sin scroll de la página; el botón «+ Nuevo usuario» visible sin bajar
        const desborde = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        if (desborde > 4) throw new Error('la página tiene scroll vertical (' + desborde + ' px)');
        const nuevo = page.getByRole('button', { name: '+ Nuevo usuario' });
        await nuevo.waitFor({ timeout: 5000 });
        if (!(await nuevo.isVisible()) || (await nuevo.boundingBox()).y > vp.height) throw new Error('«+ Nuevo usuario» no se ve sin bajar');
        // filtrar por rol (chip) → solo ese rol y aparece el detalle de permisos
        const chips = page.getByRole('group', { name: 'Filtrar por rol' }).getByRole('button');
        const nChips = await chips.count();
        if (nChips < 2) throw new Error('faltan los chips de rol');
        await chips.nth(1).click();
        await page.getByRole('button', { name: 'Guardar cambios' }).waitFor({ timeout: 15000 });
        if ((await page.locator('tbody tr').count()) > total) throw new Error('el filtro por rol no redujo la lista');
        await chips.first().click();
        // buscar por correo
        const correo = (await page.locator('tbody tr').first().locator('td').nth(1).innerText()).trim();
        await page.getByLabel('Buscar usuario por nombre o correo').fill(correo.slice(0, 6));
        if ((await page.locator('tbody tr').count()) < 1) throw new Error('la búsqueda no encontró al usuario');
        await page.getByLabel('Buscar usuario por nombre o correo').fill('zzzz-no-existe');
        await page.getByText('Ningún usuario coincide con el filtro.').waitFor({ timeout: 5000 });
        await page.getByLabel('Buscar usuario por nombre o correo').fill('');
        await page.getByLabel('Filtrar por estado').selectOption('inactivos');
        await page.getByLabel('Filtrar por estado').selectOption('todos');
        // detalle con teclado (Enter sobre la fila)
        await page.locator('tbody tr').first().focus();
        await page.keyboard.press('Enter');
        await page.getByRole('button', { name: 'Cerrar' }).waitFor({ timeout: 5000 });
        // crear usuario
        const correoNuevo = 'ui.' + vpNombre.replace(/W/g, '') + '.' + Date.now() + '@e2e.mx';
        await nuevo.click();
        await page.getByPlaceholder('Nombre', { exact: true }).fill('Prueba');
        await page.getByPlaceholder('Apellido').fill('Pantalla');
        await page.getByPlaceholder('Correo electrónico').fill(correoNuevo);
        await page.getByPlaceholder('Contraseña').fill('ClaveUi12345');
        const selRol = page.locator('select').filter({ has: page.locator('option', { hasText: 'Seleccionar rol' }) });
        const valor = await selRol.evaluate((s) => { const o = [...s.options].find((x) => /CONTADOR/.test(x.textContent || '')); return o ? o.value : ''; });
        if (valor) await selRol.selectOption(valor);
        await page.getByRole('button', { name: /Guardar usuario/ }).click();
        await page.getByText(correoNuevo).first().waitFor({ timeout: 15000 });
        if (vpNombre === '1366x768') { await axe(page, 'Usuarios y Roles'); try { mkdirSync('test-resultados', { recursive: true }); await page.screenshot({ path: 'test-resultados/usuarios-1366x768.png' }); } catch { /* sin captura */ } }
        else { try { await page.screenshot({ path: 'test-resultados/usuarios-1920x1080.png' }); } catch { /* sin captura */ } }
        sinErrores(page);
      });
    }
    await paso('Usuarios: editar al gerente, escribir el PIN ejecutivo y guardar → la petición lleva executivePin y el detalle dice «asignado»', async () => {
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto(`${WEB}/users`);
      await page.getByLabel('Buscar usuario por nombre o correo').waitFor({ timeout: 20000 });
      await page.getByLabel('Buscar usuario por nombre o correo').fill('gerente@demo.com');
      await page.locator('tbody tr').first().click();
      await page.getByRole('button', { name: 'Editar' }).first().click();
      const campo = page.getByPlaceholder('••••••');
      await campo.waitFor({ timeout: 5000 });
      await campo.fill('482915');
      // Si el servidor rechaza, el motivo se ve junto al botón sin tener que subir en la ventana.
      await page.route('**/api/v1/users/*', (r) => (r.request().method() === 'PUT'
        ? r.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': WEB, 'access-control-allow-credentials': 'true' }, body: JSON.stringify({ message: 'Ese PIN ya lo usa otro usuario del negocio. Elige uno distinto.' }) })
        : r.fallback()));
      const guardar = page.getByRole('button', { name: 'Actualizar usuario' });
      await guardar.scrollIntoViewIfNeeded();
      await guardar.click();
      const rechazo = page.getByRole('alert').filter({ hasText: 'No se guardó: Ese PIN ya lo usa otro usuario' });
      await rechazo.waitFor({ timeout: 5000 });
      const visible = await rechazo.evaluate((e) => { const a = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2)); });
      if (!visible) throw new Error('el mensaje de error queda fuera de la vista');
      try { await page.screenshot({ path: 'test-resultados/usuarios-error-visible.png' }); } catch { /* sin captura */ }
      await page.unroute('**/api/v1/users/*');
      page.errores.length = 0;
      const envio = page.waitForRequest((r) => r.method() === 'PUT' && r.url().includes('/users/'));
      await page.getByRole('button', { name: 'Actualizar usuario' }).click();
      const cuerpo = (await envio).postData() || '';
      if (!/"executivePin":"482915"/.test(cuerpo)) throw new Error('la petición de guardado no lleva executivePin');
      await page.getByText('PIN ejecutivo guardado.').waitFor({ timeout: 10000 });
      await page.getByRole('button', { name: 'Desbloquear intentos de PIN' }).click();
      await page.getByText(/Intentos de PIN restablecidos/).waitFor({ timeout: 10000 });
      await page.locator('tbody tr').first().click();
      await page.getByText(/PIN ejecutivo .autoriza retiros.: asignado/).waitFor({ timeout: 10000 });
      try { await page.screenshot({ path: 'test-resultados/usuarios-pin-asignado.png' }); } catch { /* sin captura */ }
      sinErrores(page);
    });
    await page.setViewportSize({ width: 1366, height: 768 });
    await abrir('/reports', /Favoritos y fijados/, 'Centro de reportes: tarjetas por categoría, buscador con Enter, favorito, Excel y sin scroll de página', async () => {
      await page.getByText(/Activa la IA para usar lenguaje natural/).waitFor({ timeout: 10000 });
      await page.getByRole('heading', { name: 'Ventas por hora' }).first().waitFor({ timeout: 15000 });
      const alto = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (alto > 4) throw new Error('la página tiene scroll vertical (' + alto + ' px)');
      for (const c of ['Caja', 'Propinas', 'Costos e inventario', 'Compras y gastos', 'Personal', 'Mis reportes', 'Finanzas', 'Ventas']) {
        await page.getByRole('navigation', { name: 'Categorías' }).getByRole('button', { name: new RegExp('^' + c) }).click();
        await page.getByRole('region', { name: c, exact: true }).waitFor({ timeout: 5000 });
      }
      await page.getByRole('button', { name: 'Fijar en favoritos: Ventas por mesero o cajera' }).click();
      await page.getByRole('region', { name: 'Favoritos y fijados' }).getByRole('link', { name: /Ventas por mesero o cajera/ }).waitFor({ timeout: 5000 });
      const descarga = page.waitForEvent('download', { timeout: 15000 });
      await page.getByRole('button', { name: 'Excel de Ventas por mesero o cajera' }).first().click();
      if (!(await descarga).suggestedFilename().endsWith('.xlsx')) throw new Error('la descarga no es un .xlsx');
      await axe(page, 'Centro de reportes');
      await page.screenshot({ path: 'test-resultados/reportes-centro-1366x768.png' });
      await page.getByRole('searchbox', { name: 'Buscar un reporte' }).fill('propinas por mesero');
      await page.keyboard.press('Enter');
      await page.getByRole('heading', { name: 'Generador' }).waitFor({ timeout: 20000 });
      await page.getByRole('columnheader', { name: /Propina/ }).waitFor({ timeout: 15000 });
      await page.goto(`${WEB}/reports/finanzas?v=estado-resultados`);
      await page.getByText('Estado de Resultados Integral').waitFor({ timeout: 20000 });
    });
    await abrir('/settings/fiscal', /Datos fiscales/i, 'Datos fiscales y facturas (aviso sin validez fiscal)', async () => {
      await page.locator('nav.pestanas').getByRole('button', { name: 'Facturas' }).click();
      await page.getByText(/no tienen validez fiscal/i).first().waitFor({ timeout: 10000 });
      await page.getByText(/Factura global de público en general/).click();
      await page.getByRole('button', { name: 'Calcular simulación' }).click();
      await page.getByTestId('global-resultado').waitFor({ timeout: 15000 });
    });
    await paso('Activar facturación real: dice qué falta, no activa sin requisitos y el modo sigue simulado', async () => {
      await page.goto(`${WEB}/settings/fiscal`);
      await page.getByRole('button', { name: 'Activar facturación real' }).click();
      const ventana = page.getByRole('dialog', { name: 'Activar facturación real' });
      await ventana.getByText('Modo actual: Simulada (sin validez fiscal)').waitFor({ timeout: 15000 });
      await ventana.getByRole('list', { name: 'Requisitos' }).getByText(/Certificado de sello digital/).waitFor({ timeout: 5000 });
      try { await page.screenshot({ path: 'test-resultados/activar-facturacion-1366x768.png' }); } catch { /* sin captura */ }
      const certificado = ventana.getByRole('group', { name: 'Certificado de sello digital' });
      await certificado.getByText('Todavía no hay certificado cargado.').waitFor({ timeout: 10000 });
      await certificado.getByLabel('Archivo .cer').setInputFiles({ name: 'x.cer', mimeType: 'application/octet-stream', buffer: Buffer.from('no es un certificado') });
      await certificado.getByLabel('Archivo .key').setInputFiles({ name: 'x.key', mimeType: 'application/octet-stream', buffer: Buffer.from('no es una llave') });
      await certificado.getByLabel('Contraseña de la llave').fill('prueba-falsa');
      await certificado.getByRole('button', { name: 'Cargar certificado' }).click();
      await certificado.getByRole('alert').waitFor({ timeout: 15000 });
      try { await page.screenshot({ path: 'test-resultados/activar-facturacion-certificado-1366x768.png' }); } catch { /* sin captura */ }
      await ventana.getByRole('button', { name: 'Probar conexión' }).click();
      await ventana.getByRole('alert').filter({ hasText: 'Todavía falta algo' }).waitFor({ timeout: 15000 });
      await ventana.getByRole('button', { name: 'Activar', exact: true }).click();
      await ventana.getByRole('alert').filter({ hasText: 'No se puede activar. Falta:' }).waitFor({ timeout: 15000 });
      await ventana.getByLabel('Ambiente').selectOption('produccion');
      if (await ventana.getByRole('button', { name: 'Activar', exact: true }).isEnabled()) throw new Error('producción se puede activar sin confirmar');
      await axe(page, 'Activar facturación real');
      await page.keyboard.press('Escape');
      await ventana.waitFor({ state: 'hidden', timeout: 5000 });
      page.errores.length = 0; // el rechazo 400 es el esperado
    });
    await abrir('/settings/login-config', /Login|Acceso|Configuración/i, 'Configuración de login');
    await abrir('/settings/appearance', /Apariencia|Tema|Skin/i, 'Apariencia');
    await page.context().close();

    // ───────── POS: caja a ciegas con la cajera ─────────
    page = await nueva(browser, { width: 1366, height: 768 });
    const apiCajera = new Set(); // rutas de la API que usa la pantalla de la cajera (para la lista blanca del servidor)
    page.on('request', (r) => { const u = r.url(); if (u.startsWith(API)) apiCajera.add(r.method() + ' ' + u.slice(API.length).split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id')); });
    console.log('POS caja a ciegas (cajera, 1366x768)');
    const ventaApi = (precio, cantidad, forma) => page.evaluate(async ({ api, precio, cantidad, forma }) => {
      const get = async (u) => (await fetch(api + '/api/v1' + u, { credentials: 'include' })).json();
      const me = await get('/auth/me'); const yo = { ...(me.user ?? me), id: (me.user ?? me).id ?? (me.user ?? me).sub };
      const turno = await get('/pos/shifts/open?cajero=' + yo.id);
      const prods = await get('/pos/products');
      const prod = (Array.isArray(prods) ? prods : prods.data).find((x) => Number(x.price) === precio);
      const subtotal = precio * cantidad; const total = Math.round(subtotal * 1.16 * 100) / 100;
      const fp = { forma, monto: total, ...(forma === 'EFECTIVO' ? { montoRecibido: total } : {}), ...(forma === 'DEBITO' ? { ultimos4Digitos: '1111' } : {}) };
      const r = await fetch(api + '/api/v1/pos/sales', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        folio: 'VTA-UI-' + Math.random().toString(36).slice(2, 9).toUpperCase(), sucursalId: turno.sucursalId, cajero: yo.id, turnoId: turno.id,
        items: [{ productoId: prod.id, nombre: prod.name, cantidad, precioUnitario: precio, descuento: 0, subtotal }], subtotal, descuento: 0, impuestos: Math.round((total - subtotal) * 100) / 100, total, formasPago: [fp] }) });
      return r.status;
    }, { api: API, precio, cantidad, forma });
    await paso('Cajera: entra y abre su turno con fondo', async () => {
      await iniciarSesion(page, 'cajero@demo.com', '1234');
      await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 });
      await page.goto(`${WEB}/pos`);
      const dlg = page.getByRole('dialog');
      await dlg.getByText('Apertura de Turno').waitFor({ timeout: 20000 });
      await dlg.getByLabel('Fondo de Caja').fill('500');
      await dlg.getByRole('button', { name: 'Abrir Turno' }).click();
      await page.getByRole('button', { name: /Precorte/ }).waitFor({ timeout: 15000 });
      sinErrores(page);
    });
    await paso('Cajera: vende en efectivo ($139.20 y $382.80) y con tarjeta', async () => {
      const r = [await ventaApi(120, 1, 'EFECTIVO'), await ventaApi(330, 1, 'EFECTIVO'), await ventaApi(25, 1, 'DEBITO')];
      if (r.some((x) => x !== 201)) throw new Error('ventas: ' + r.join(','));
    });
    await paso('Cajera: cobra una venta y el ticket trae los datos reales y el mensaje de solo lectura', async () => {
      await page.getByText('Platillo B').first().click();
      await page.getByRole('button', { name: /^cobrar$/i }).click();
      const cobro = page.getByRole('dialog');
      await cobro.getByRole('button', { name: /Efectivo/ }).first().click();
      await cobro.getByRole('button', { name: /Exacto/ }).click();
      await cobro.getByRole('button', { name: /Agregar pago/ }).click();
      await cobro.getByRole('button', { name: /CONFIRMAR COBRO/ }).click();
      await page.getByText('Venta registrada').waitFor({ timeout: 20000 });
      const ticket = await page.locator('#print-area').innerText();
      for (const k of [/Av\. Reforma 123, Mexicali, Baja California/, /RFC: GUE010203AB9/, /Tel: 686 555 0101/, /¡Gracias por su compra!/]) {
        if (!k.test(ticket)) throw new Error('el ticket no muestra ' + k + ': ' + ticket.slice(0, 200));
      }
      if (/Calle Demo|XAXX010101000|\(555\) 123-4567|Mensaje \(opcional\)/.test(ticket)) throw new Error('el ticket trae datos de ejemplo o el mensaje editable');
      if (await page.locator('#print-area textarea').count()) throw new Error('el ticket aún tiene un campo de mensaje editable');
      await page.screenshot({ path: 'test-resultados/pos-ticket.png' });
      await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      sinErrores(page);
    });
    await paso('Cajera: cobra en efectivo con cambio y el ticket muestra recibido, cambio, sucursal, cajera y fecha', async () => {
      await page.getByText('Platillo B').first().click();
      await page.getByRole('button', { name: /^cobrar$/i }).click();
      const cobro = page.getByRole('dialog');
      await cobro.getByRole('button', { name: /Efectivo/ }).first().click();
      await cobro.getByLabel('Monto del pago').fill('500');
      await cobro.getByRole('button', { name: /Agregar pago/ }).click();
      const grande = await cobro.getByTestId('cobro-cambio').innerText();
      if (!/117.20/.test(grande)) throw new Error('el cambio grande de la pantalla de cobro no dice 117.20: ' + grande);
      await cobro.getByRole('button', { name: /CONFIRMAR COBRO/ }).click();
      await page.getByText('Venta registrada').waitFor({ timeout: 20000 });
      const ticket = await page.locator('#print-area').innerText();
      for (const k of [/Efectivo/, /Recibido\s*\$500\.00/, /Cambio\s*\$117\.20/, /CAMBIO\s*\$117\.20/, /Atendió:/, /Sucursal /]) {
        if (!k.test(ticket)) throw new Error('el ticket no muestra ' + k + ': ' + ticket.slice(0, 400));
      }
      if (!(await page.getByTestId('recibo-cambio-grande').innerText()).includes('117.20')) throw new Error('falta el cambio grande al final del cobro');
      await page.screenshot({ path: 'test-resultados/pos-ticket-cambio.png' });
      await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      sinErrores(page);
    });
    await paso('Cajera: marca un producto agotado con el PIN del supervisor, queda bloqueado y se reactiva', async () => {
      await page.getByRole('button', { name: /^Agotados/ }).click();
      const d = page.getByRole('dialog');
      await d.getByRole('button', { name: 'Marcar agotado Platillo B' }).click();
      await d.getByText('El supervisor debe teclear su PIN.').waitFor({ timeout: 10000 });
      await d.getByLabel('PIN del supervisor').fill('482915');
      await d.getByRole('button', { name: 'Marcar agotado Platillo B' }).click();
      await d.getByRole('button', { name: 'Reactivar Platillo B' }).waitFor({ timeout: 10000 });
      await axe(page, 'Productos agotados');
      await d.getByRole('button', { name: 'Cerrar', exact: true }).click();
      const boton = page.locator('button', { hasText: 'Platillo B' }).first();
      await boton.getByText('AGOTADO').waitFor({ timeout: 10000 });
      if (!(await boton.isDisabled())) throw new Error('el producto agotado se puede tocar');
      await page.screenshot({ path: 'test-resultados/pos-agotado.png' });
      await page.getByRole('button', { name: 'Agotados (1)', exact: true }).click();
      await d.getByLabel('PIN del supervisor').fill('482915');
      await d.getByRole('button', { name: 'Reactivar Platillo B' }).click();
      await d.getByRole('button', { name: 'Marcar agotado Platillo B' }).waitFor({ timeout: 10000 });
      await d.getByRole('button', { name: 'Cerrar', exact: true }).click();
      if (await boton.isDisabled()) throw new Error('no volvió a la venta');
      sinErrores(page);
    });
    const venderConDescuento = async (conPin) => {
      await page.getByText('Platillo B').first().click();
      await page.getByRole('button', { name: 'Descuento', exact: true }).click();
      const d = page.getByRole('dialog');
      await d.getByRole('button', { name: '5%', exact: true }).click();
      await d.getByLabel('Motivo del descuento').selectOption('cliente_frecuente');
      if (conPin) await d.getByLabel('PIN del supervisor').fill('482915');
      else if (await d.getByLabel('PIN del supervisor').count()) throw new Error('pide PIN con el descuento bajo el umbral');
      await d.getByRole('button', { name: 'Aplicar descuento' }).click();
      await d.waitFor({ state: 'detached', timeout: 15000 });
      await page.getByRole('button', { name: /^cobrar$/i }).click();
      const cobro = page.getByRole('dialog');
      await cobro.getByRole('button', { name: /Efectivo/ }).first().click();
      await cobro.getByRole('button', { name: /Exacto/ }).click();
      await cobro.getByRole('button', { name: /Agregar pago/ }).click();
      await cobro.getByRole('button', { name: /CONFIRMAR COBRO/ }).click();
      await page.getByText('Venta registrada').waitFor({ timeout: 20000 });
      await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    };
    const umbralDescuentos = async (valor) => {
      const r = await page.context().browser().newContext();
      const entro = await r.request.post(`${API}/api/v1/auth/login`, { data: { email: 'admin@demo.com', password: 'Admin123' }, headers: { 'X-Forwarded-For': `10.55.${valor % 250}.3` } });
      const u = (await entro.json()).user;
      const puesto = await r.request.put(`${API}/api/v1/tenant-settings/${u.tenantId}/caja-pin`, { data: { umbralPinOperaciones: valor } });
      if (!puesto.ok()) throw new Error('umbral ' + puesto.status());
      await r.close();
    };
    // Al recargar, la caja puede volver directo al turno o pedir el NIP otra vez.
    const recargarCaja = async () => {
      await page.reload();
      const nip = page.getByPlaceholder('****');
      const precorte = page.getByRole('button', { name: /Precorte/ });
      await nip.or(precorte).first().waitFor({ timeout: 25000 });
      if (await nip.count()) { await nip.fill('1234'); await page.getByRole('button', { name: 'Continuar' }).click(); }
      await precorte.waitFor({ timeout: 20000 });
    };
    await paso('Dólares: con el tipo de cambio del día la caja cobra en dólares y calcula el cambio en pesos', async () => {
      const r = await page.context().browser().newContext();
      await r.request.post(`${API}/api/v1/auth/login`, { data: { email: 'admin@demo.com', password: 'Admin123' }, headers: { 'X-Forwarded-For': '10.66.1.9' } });
      const puesto = await r.request.put(`${API}/api/v1/pos/tipo-cambio`, { data: { valor: 18.5 } });
      if (!puesto.ok()) throw new Error('tipo de cambio ' + puesto.status());
      await r.close();
      await recargarCaja();
      await page.getByRole('button', { name: 'Dólar $18.5' }).waitFor({ timeout: 15000 });
      await page.getByText('Platillo B').first().click();
      await page.getByRole('button', { name: /^cobrar$/i }).click();
      const cobro = page.getByRole('dialog');
      await cobro.getByRole('button', { name: /Dólares/ }).first().click();
      await cobro.getByLabel('Dólares recibidos (US$)').fill('50');
      await cobro.getByText(/por dólar = \$925\.00/).waitFor({ timeout: 5000 });
      await page.screenshot({ path: 'test-resultados/pos-cobro-dolares.png' });
      await cobro.getByRole('button', { name: /Agregar pago/ }).click();
      await cobro.getByRole('button', { name: /CONFIRMAR COBRO/ }).click();
      await page.getByText('Venta registrada').waitFor({ timeout: 20000 });
      const ticket = await page.locator('#print-area').innerText();
      if (!/Dólares recibidos\s*US\$50\.00/.test(ticket) || !/Tipo de cambio\s*\$18\.5 por dólar/.test(ticket) || !/Cambio en pesos\s*\$/.test(ticket)) throw new Error('el ticket no trae los dólares: ' + ticket.slice(-300));
      await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      sinErrores(page);
    });
    await paso('Cajera: descuento con el PIN del supervisor se cobra; con el umbral más alto se cobra sin PIN', async () => {
      await venderConDescuento(true);
      await umbralDescuentos(500);
      await recargarCaja();
      await venderConDescuento(false);
      await umbralDescuentos(0);
      await recargarCaja();
      sinErrores(page);
    });
    await paso('Cajera: devolver una venta exige motivo y PIN del supervisor, y da comprobante', async () => {
      await page.getByRole('button', { name: 'Historial de Ventas' }).click();
      await page.getByRole('button', { name: 'Devolver' }).first().click();
      const confirmar = page.getByRole('button', { name: 'Confirmar Devolución' });
      if (!(await confirmar.isDisabled())) throw new Error('permite devolver sin motivo');
      await page.getByLabel('Motivo de la devolución').fill('Producto en mal estado');
      await confirmar.click();
      await page.getByText('La devolución necesita el PIN de un supervisor.').waitFor({ timeout: 10000 });
      await page.getByLabel('PIN del supervisor').fill('482915');
      await confirmar.click();
      const aviso = page.getByTestId('comprobante-caja');
      await aviso.getByText(/Devolución .*-DEV registrada/).waitFor({ timeout: 20000 });
      await aviso.getByText(/Autorizó /).waitFor();
      await page.screenshot({ path: 'test-resultados/pos-devolucion.png' });
      await aviso.getByRole('button', { name: 'Cerrar aviso' }).click();
      await page.getByRole('heading', { name: 'Historial de Ventas' }).locator('..').getByRole('button').click();
      page.errores.length = 0;
    });
    const tecleaPin = async (dlg, pin) => { const pad = dlg.getByTestId('pin-supervisor').locator('..'); for (const d of pin) await pad.getByRole('button', { name: d, exact: true }).click(); };
    await paso('Cajera: retiro pide PIN del supervisor, no muestra el esperado y rechaza un PIN falso', async () => {
      await page.getByRole('button', { name: /Retiro/ }).click();
      const dlg = page.getByRole('dialog');
      await dlg.getByText('Retiro de Efectivo').waitFor();
      if (/esperad/i.test(await dlg.innerText())) throw new Error('el retiro muestra el efectivo esperado');
      await dlg.getByLabel('Monto').fill('50');
      await dlg.getByLabel(/Motivo/).fill('Pago a proveedor');
      await dlg.getByRole('button', { name: 'Retirar' }).click();
      await dlg.getByText('El supervisor debe teclear su PIN').waitFor({ timeout: 5000 });
      await tecleaPin(dlg, '000000');
      await dlg.getByRole('button', { name: 'Retirar' }).click();
      await dlg.getByText('PIN incorrecto o sin autorización de supervisor (te quedan 4 intentos).').waitFor({ timeout: 10000 });
      await page.screenshot({ path: 'test-resultados/pos-retiro-pin.png' });
      // Con el teclado físico: el recuadro enmascara los dígitos.
      const campoPin = dlg.getByTestId('pin-supervisor');
      await campoPin.click();
      await page.keyboard.type('482915');
      if ((await campoPin.getAttribute('type')) !== 'password' || (await campoPin.inputValue()) !== '482915') throw new Error('el PIN no se captura con el teclado físico o no va enmascarado');
      await dlg.getByRole('button', { name: 'Retirar' }).click();
      await dlg.waitFor({ state: 'detached', timeout: 15000 });
      const aviso = page.getByTestId('comprobante-caja');
      await aviso.getByText(/Retiro R-\d{4}-\d{2} registrado/).waitFor({ timeout: 10000 });
      await page.evaluate(() => { window.__impreso = []; window.print = () => { window.__impreso.push(document.getElementById('print-area')?.innerText ?? ''); }; });
      await aviso.getByRole('button', { name: 'Imprimir comprobante' }).click();
      await page.waitForFunction(() => window.__impreso.length === 1, null, { timeout: 10000 });
      const papel = await page.evaluate(() => window.__impreso[0]);
      for (const k of [/COMPROBANTE DE RETIRO/, /R-\d{4}-\d{2}/, /\$50\.00/, /Pago a proveedor/, /Autorizó/]) if (!k.test(papel)) throw new Error('el comprobante no trae ' + k);
      await page.screenshot({ path: 'test-resultados/pos-comprobante-retiro.png' });
      await aviso.getByRole('button', { name: 'Cerrar aviso' }).click();
      sinErrores(page);
    });
    await paso('Cajera: precorte a ciegas (sin esperado ni diferencias), declara por denominación y guarda', async () => {
      await page.getByRole('button', { name: /Precorte/ }).click();
      const dlg = page.getByRole('dialog');
      await dlg.getByText(/Precorte — Turno/).waitFor();
      const texto = await dlg.innerText();
      if (/esperado|diferencia|vs sistema|faltante|sobrante/i.test(texto)) throw new Error('el precorte muestra lo esperado o diferencias: ' + texto.match(/.{0,30}(esperado|diferencia|vs sistema|faltante|sobrante).{0,30}/i)?.[0]);
      if (!/billetes/i.test(texto) || !/monedas/i.test(texto)) throw new Error('faltan billetes y monedas');
      const val = await dlg.getByLabel('Cantidad de billetes de $500').inputValue();
      if (val !== '') throw new Error('el conteo viene precargado: ' + val);
      await dlg.getByLabel('Cantidad de billetes de $500').fill('1');
      await dlg.getByLabel('Cantidad de monedas de $0.5').fill('3');
      await dlg.getByLabel('Terminal débito').fill('29');
      await dlg.getByLabel('Dólares (US$)').fill('50');
      await dlg.getByText(/\$501\.50/).first().waitFor({ timeout: 5000 });
      await page.screenshot({ path: 'test-resultados/pos-precorte-1366x768.png' });
      await dlg.getByRole('button', { name: 'Guardar Precorte' }).click();
      await page.getByText('Precorte guardado correctamente').waitFor({ timeout: 15000 });
      await page.getByRole('button', { name: 'Entendido' }).click();
      sinErrores(page);
    });
    await paso('Cajera: cerrar turno solo confirma lo declarado (sin tira Z, sin diferencias)', async () => {
      await page.getByRole('button', { name: 'Cerrar Turno', exact: true }).click();
      const dlg = page.getByRole('dialog');
      await dlg.getByText('Lo que declaraste').waitFor({ timeout: 10000 });
      await dlg.getByText('US$50.00').waitFor({ timeout: 5000 });
      const texto = await dlg.innerText();
      if (/esperado|diferencia|faltante|sobrante|Corte Z/i.test(texto)) throw new Error('la cajera ve el corte Z o diferencias');
      await page.screenshot({ path: 'test-resultados/pos-cierre-cajera.png' });
      await dlg.getByRole('button', { name: /Cerrar Turno Definitivamente/ }).click();
      await page.getByText(/Turno cerrado/).first().waitFor({ timeout: 15000 });
      await page.getByRole('button', { name: 'Entendido' }).click().catch(() => {});
      sinErrores(page);
    });
    await paso('Caja: tras el cierre, el supervisor ve la tira Z con su PIN (sin él, nada); un PIN malo no abre', async () => {
      const aviso = page.getByTestId('turno-cerrado');
      await aviso.waitFor({ timeout: 10000 });
      if (/faltante|sobrante|esperado/i.test(await aviso.innerText())) throw new Error('el aviso de cierre revela diferencias');
      await aviso.getByRole('button', { name: 'Ver tira Z (supervisor)' }).click();
      const dlg = page.getByRole('dialog');
      await dlg.getByLabel('PIN del supervisor').fill('111111');
      await dlg.getByRole('button', { name: 'Ver corte' }).click();
      await dlg.getByText(/PIN incorrecto o sin autorización/).waitFor({ timeout: 10000 });
      await dlg.getByLabel('PIN del supervisor').fill('482915');
      await dlg.getByRole('button', { name: 'Ver corte' }).click();
      await dlg.getByText(/Corte Z — Sistema vs Declarado/).waitFor({ timeout: 15000 });
      await dlg.getByRole('button', { name: 'Aprobar corte' }).waitFor();
      await dlg.getByTestId('corte-dolares').getByText(/US\$50\.00 esperados · US\$50\.00 declarados/).waitFor({ timeout: 5000 });
      await page.screenshot({ path: 'test-resultados/pos-corte-supervisor-caja.png' });
      await dlg.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      await dlg.waitFor({ state: 'detached' });
      page.errores.length = 0;
    });
    await paso('Cajera: «Cortes de caja» le dice que no tiene permiso y no recibe totales', async () => {
      await page.goto(`${WEB}/pos/cortes`);
      await page.getByText(/Solo un administrador, un gerente o soporte/).waitFor({ timeout: 20000 });
      if (await page.getByText(/Corte Z — Sistema vs Declarado/).count()) throw new Error('la cajera ve el corte Z');
    });
    await paso('Cajero: solo POS y portal del empleado; /users, /hr, /treasury, /purchases, /costs, /reports, /integrations, /solutions y /dashboard lo regresan al POS con aviso', async () => {
      await page.goto(`${WEB}/pos`);
      await page.getByRole('button', { name: 'Portal del empleado' }).waitFor({ timeout: 20000 });
      const inicio = await page.locator('body').innerText();
      for (const k of [/Tesorer/, /Compras/, /Integraciones/, /Soluciones/, /Dashboard/]) if (k.test(inicio)) throw new Error('el POS del cajero muestra ' + k);
      for (const ruta of ['/users', '/hr', '/treasury', '/purchases', '/costs', '/reports', '/integrations', '/solutions', '/dashboard', '/settings']) {
        await page.goto(`${WEB}${ruta}`);
        await page.getByText('No tienes acceso a esa sección').waitFor({ timeout: 15000 });
        if (new URL(page.url()).pathname !== '/pos') throw new Error(ruta + ' no regresó al POS: ' + page.url());
        const cuerpo = await page.locator('body').innerText();
        if (/Nuevo rol|Nuevo usuario|No tienes permisos/i.test(cuerpo)) throw new Error(ruta + ': el cajero vio pantalla o botones de administración');
      }
      await page.goto(`${WEB}/`);
      await page.waitForURL((u) => u.pathname === '/pos', { timeout: 15000 });
      await page.screenshot({ path: 'test-resultados/cajero-sin-acceso.png' });
    });
    await paso('Cajero: el POS no tiene botones de catálogo y crear un producto responde 403 en español', async () => {
      await page.goto(`${WEB}/pos`);
      await page.getByRole('button', { name: 'Portal del empleado' }).waitFor({ timeout: 20000 });
      for (const nombre of ['Productos', 'Categorías', '+ Nuevo Producto', '+ Nueva Categoría', 'Importar Insumos']) {
        if (await page.getByRole('button', { name: nombre, exact: true }).count()) throw new Error('la cajera ve el botón ' + nombre);
      }
      const r = await page.evaluate(async (api) => {
        const x = await fetch(api + '/api/v1/pos/products', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'No debe existir', price: 1 }) });
        return { status: x.status, mensaje: (await x.json()).message };
      }, API);
      if (r.status !== 403 || r.mensaje !== 'Solo un administrador o gerente puede modificar el catálogo') throw new Error('crear producto: ' + JSON.stringify(r));
      await page.screenshot({ path: 'test-resultados/pos-cajero-sin-catalogo.png' });
    });
    if (process.env.API_CAJERA) console.log('API_CAJERA ' + JSON.stringify([...apiCajera].sort()));
    await page.context().close();

    // ───────── POS: el gerente cierra un turno y SÍ ve el corte Z con diferencias ─────────
    // La cajera deja un turno con ventas y precorte (declaró $100 de efectivo; el sistema espera $139.20): por API, como lo dejaría su pantalla.
    const cx = await browser.newContext();
    const login = await cx.request.post(`${API}/api/v1/auth/login`, { data: { email: 'cajero@demo.com', password: '1234' } });
    const yoCaja = (await login.json()).user;
    const turnoCaja = await (await cx.request.post(`${API}/api/v1/pos/shifts`, { data: { sucursalId: yoCaja.branchId, fondoInicial: 200, cajero: yoCaja.id } })).json();
    const prodsCaja = await (await cx.request.get(`${API}/api/v1/pos/products`)).json();
    const prodA = (Array.isArray(prodsCaja) ? prodsCaja : prodsCaja.data).find((x) => Number(x.price) === 120);
    await cx.request.post(`${API}/api/v1/pos/sales`, { data: { folio: 'VTA-UI-GER-1', sucursalId: yoCaja.branchId, cajero: yoCaja.id, turnoId: turnoCaja.id, items: [{ productoId: prodA.id, nombre: 'Platillo A', cantidad: 1, precioUnitario: 120, descuento: 0, subtotal: 120 }], subtotal: 120, descuento: 0, impuestos: 19.2, total: 139.2, formasPago: [{ forma: 'EFECTIVO', monto: 139.2, montoRecibido: 139.2 }] } });
    await cx.request.post(`${API}/api/v1/pos/shifts/${turnoCaja.id}/precut`, { data: { efectivoDenominaciones: { '100': 1 }, debitoDeclarado: 0, creditoDeclarado: 0, transferenciaDeclarada: 0 } });
    await cx.close();
    page = await nueva(browser, { width: 1366, height: 768 });
    console.log('Cortes de caja (gerente, 1366x768)');
    await paso('Gerente: «Cortes de caja» muestra el corte Z con esperado, declarado y diferencia (faltante)', async () => {
      await iniciarSesion(page, 'gerente@demo.com', 'Admin123');
      await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 });
      await page.goto(`${WEB}/pos/cortes`);
      await page.getByText('Cortes de caja').first().waitFor({ timeout: 20000 });
      await page.locator('tbody tr', { hasText: 'Abierto' }).first().click();
      await page.getByText(/Corte Z — Sistema vs Declarado/).waitFor({ timeout: 15000 });
      const texto = await page.locator('body').innerText();
      for (const k of [/esperado/i, /declarado/i, /diferencia/i, /efectivo/i, /tarjeta/i, /transferencia/i, /\$339\.20/, /\$139\.20/, /\$100\.00/, /-\$39\.20/, /\(faltante\)/]) {
        if (!k.test(texto)) throw new Error('el corte Z no muestra ' + k);
      }
      const desborde = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (desborde > 4) throw new Error('la página tiene scroll vertical (' + desborde + ' px)');
      await axe(page, 'Cortes de caja');
      await page.screenshot({ path: 'test-resultados/pos-corte-z-gerente.png' });
      sinErrores(page);
    });
    await paso('Gerente: tira Z del turno cerrado, imprime, pide corrección (con motivo), escribe en el chat y aprueba', async () => {
      await page.goto(`${WEB}/pos/cortes`);
      await page.getByLabel('Estado').selectOption('PENDIENTE');
      await page.locator('tbody tr', { hasText: 'Pendiente de revisión' }).first().click();
      const tira = page.getByTestId('tira-corte');
      await tira.getByText(/Corte Z · Z-\d{4}/).waitFor({ timeout: 15000 });
      await page.evaluate(() => { window.__impreso = []; window.print = () => { window.__impreso.push(document.getElementById('print-area')?.innerText ?? ''); }; });
      await tira.getByRole('button', { name: 'Imprimir ticket 80 mm' }).click();
      await page.waitForFunction(() => window.__impreso.length === 1, null, { timeout: 10000 });
      const papel = await page.evaluate(() => window.__impreso[0]);
      for (const k of [/CORTE Z · Z-/, /Cajera/, /Fondo inicial/, /Efectivo/, /Diferencia/i, /sin validez fiscal/]) if (!k.test(papel)) throw new Error('la tira impresa no trae ' + k);
      await tira.getByRole('button', { name: 'Pedir corrección' }).click();
      await tira.getByText('Escribe el motivo (al menos 3 letras).').waitFor({ timeout: 5000 });
      await tira.getByLabel('Motivo o comentario de la revisión').fill('Revisar el conteo de billetes');
      await tira.getByRole('button', { name: 'Pedir corrección' }).click();
      await tira.getByText('Corrección solicitada', { exact: true }).first().waitFor({ timeout: 10000 });
      await tira.getByLabel('Mensaje para el chat del turno').fill('Adjunta el comprobante, por favor');
      await tira.getByRole('button', { name: 'Enviar', exact: true }).click();
      await tira.getByText('Adjunta el comprobante, por favor').waitFor({ timeout: 10000 });
      // Foto grande (más de 2 MB): se reduce sola antes de enviarse.
      const grande = Buffer.from(await page.evaluate(async () => {
        const c = document.createElement('canvas'); c.width = 2600; c.height = 1900;
        const g = c.getContext('2d'); const d = g.createImageData(c.width, c.height);
        for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; }
        g.putImageData(d, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      }), 'base64');
      if (grande.length <= 2 * 1024 * 1024) throw new Error('la foto de prueba no pasa de 2 MB: ' + grande.length);
      await tira.getByLabel('Adjuntar foto o PDF (máximo 2 MB)').setInputFiles({ name: 'celular.png', mimeType: 'image/png', buffer: grande });
      await tira.getByText(/Foto reducida de .* MB a .* MB/).waitFor({ timeout: 30000 });
      await tira.getByLabel('Mensaje para el chat del turno').fill('Foto grande del ticket');
      await tira.getByRole('button', { name: 'Enviar', exact: true }).click();
      const ver = tira.getByRole('button', { name: 'Ver adjunto: celular.jpg' });
      await ver.waitFor({ timeout: 30000 });
      const [respuesta, ventana] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/adjunto') && r.request().method() === 'GET', { timeout: 20000 }),
        page.context().waitForEvent('page', { timeout: 20000 }),
        ver.click(),
      ]);
      const bytes = (await respuesta.body()).length;
      if (respuesta.status() !== 200 || bytes > 2 * 1024 * 1024 || bytes < 1000) throw new Error('adjunto reducido inesperado: ' + respuesta.status() + ' ' + bytes);
      await ventana.close();
      await page.screenshot({ path: 'test-resultados/cortes-tira-z-revision.png' });
      await tira.getByRole('button', { name: 'Aprobar corte' }).click();
      await tira.getByText('Aprobado', { exact: true }).first().waitFor({ timeout: 10000 });
      await tira.getByText(/Corte bloqueado/).waitFor({ timeout: 5000 });
      const desborde = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (desborde > 4) throw new Error('la página tiene scroll vertical (' + desborde + ' px)');
      await axe(page, 'Cortes de caja: tira Z');
      await page.screenshot({ path: 'test-resultados/cortes-tira-z-aprobada.png' });
      sinErrores(page);
    });
    await paso('Gerente: reportes de caja por producto, hora y cajera, con descarga de Excel', async () => {
      await page.getByRole('tab', { name: 'Reportes de caja' }).click();
      await page.getByRole('button', { name: 'Descargar Excel' }).waitFor({ timeout: 15000 });
      for (const v of ['porProducto', 'porHora', 'porCajera', 'porDia']) { await page.getByLabel('Ver').selectOption(v); await page.locator('tbody tr').first().waitFor({ timeout: 10000 }); }
      const descarga = page.waitForEvent('download', { timeout: 15000 });
      await page.getByRole('button', { name: 'Descargar Excel' }).click();
      const archivo = (await descarga).suggestedFilename();
      if (!/reporte-caja-.*\.xlsx$/.test(archivo)) throw new Error('nombre de archivo inesperado: ' + archivo);
      const desborde = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (desborde > 4) throw new Error('la página tiene scroll vertical (' + desborde + ' px)');
      await axe(page, 'Reportes de caja');
      await page.screenshot({ path: 'test-resultados/cortes-reportes.png' });
      sinErrores(page);
    });
    await paso('Gerente: en el POS ve Productos y crea un producto', async () => {
      await page.goto(`${WEB}/pos`);
      // El POS pide el PIN de un cajero antes de mostrar la pantalla (igual para el gerente).
      await page.getByPlaceholder('****').fill('1234');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByRole('button', { name: 'Productos', exact: true }).waitFor({ timeout: 20000 });
      const apertura = page.getByRole('dialog');
      if (await apertura.getByText('Apertura de Turno').waitFor({ timeout: 4000 }).then(() => true, () => false)) await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Productos', exact: true }).click({ timeout: 10000 });
      await page.getByRole('button', { name: '+ Nuevo Producto' }).click();
      const dlg = page.getByRole('dialog');
      await dlg.getByPlaceholder('Nombre del producto').fill('Producto del gerente');
      await dlg.getByPlaceholder('0.00').fill('45');
      await dlg.getByRole('button', { name: /Guardar|Crear/ }).click();
      await page.getByRole('cell', { name: 'Producto del gerente' }).waitFor({ timeout: 15000 });
      await page.screenshot({ path: 'test-resultados/pos-gerente-catalogo.png' });
      sinErrores(page);
    });
    // El POS vuelve a pedir el PIN al recargar: así se comprueba que lo guardado vino del servidor y no de la pantalla.
    const recargarPos = async (pestana) => {
      await page.reload();
      await page.getByPlaceholder('****').fill('1234');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByRole('button', { name: pestana, exact: true }).waitFor({ timeout: 20000 });
      const apertura = page.getByRole('dialog');
      if (await apertura.getByText('Apertura de Turno').waitFor({ timeout: 4000 }).then(() => true, () => false)) await page.keyboard.press('Escape');
      await page.getByRole('button', { name: pestana, exact: true }).click({ timeout: 10000 });
    };
    const tarjeta = (nombre) => page.locator('div.rounded-xl').filter({ has: page.getByRole('heading', { name: nombre, exact: true }) }).last();
    const confirmarEliminar = async () => page.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click();

    await paso('Gerente: crea, edita y elimina una categoría y los cambios siguen al recargar', async () => {
      await recargarPos('Categorías');
      await page.getByRole('button', { name: '+ Nueva Categoría' }).click();
      let dlg = page.getByRole('dialog');
      await dlg.getByRole('button', { name: 'Guardar' }).click();
      await dlg.getByText('Escribe el nombre de la categoría.').waitFor({ timeout: 5000 });
      await dlg.getByPlaceholder('Nombre de la categoría').fill('Helados');
      await dlg.getByRole('button', { name: 'Guardar' }).click();
      await tarjeta('Helados').waitFor({ timeout: 15000 });
      await recargarPos('Categorías');
      await tarjeta('Helados').getByRole('button', { name: 'Editar' }).click();
      dlg = page.getByRole('dialog');
      await dlg.getByPlaceholder('Nombre de la categoría').fill('Helados fríos');
      await dlg.getByRole('button', { name: 'Guardar' }).click();
      await tarjeta('Helados fríos').waitFor({ timeout: 15000 });
      await recargarPos('Categorías');
      await tarjeta('Helados fríos').getByRole('button', { name: 'Eliminar' }).click();
      await confirmarEliminar();
      await page.getByRole('heading', { name: 'Helados fríos' }).waitFor({ state: 'detached', timeout: 15000 });
      await recargarPos('Categorías');
      await tarjeta('Platillos').waitFor({ timeout: 15000 });
      if (await page.getByRole('heading', { name: /Helados/ }).count()) throw new Error('la categoría eliminada reapareció al recargar');
      sinErrores(page);
    });
    await paso('Gerente: elige la categoría de un producto, lo elimina y no reaparece al recargar', async () => {
      await recargarPos('Productos');
      const fila = page.getByRole('row').filter({ hasText: 'Producto del gerente' });
      await fila.getByRole('button', { name: 'Editar' }).click();
      const dlg = page.getByRole('dialog');
      if (await dlg.getByPlaceholder('Código del producto').count() || await dlg.getByPlaceholder('Descripción del producto').count()) throw new Error('siguen campos que no se guardan');
      await dlg.getByLabel('Categoría del producto').selectOption({ label: 'Platillos' });
      await dlg.getByRole('button', { name: 'Guardar' }).click();
      await fila.getByRole('cell', { name: 'Platillos' }).waitFor({ timeout: 15000 });
      await recargarPos('Productos');
      await fila.getByRole('cell', { name: 'Platillos' }).waitFor({ timeout: 15000 });
      await fila.getByRole('button', { name: 'Eliminar' }).click();
      await confirmarEliminar();
      await fila.waitFor({ state: 'detached', timeout: 15000 });
      await recargarPos('Productos');
      await page.getByRole('cell', { name: 'Platillo A' }).waitFor({ timeout: 15000 });
      if (await fila.count()) throw new Error('el producto eliminado reapareció al recargar');
      sinErrores(page);
    });
    await paso('Gerente: si el servidor rechaza, el motivo se muestra en español y no se cambia nada', async () => {
      await recargarPos('Categorías');
      await page.route('**/api/v1/pos/categories/*', (r) => r.fulfill({ status: 403, contentType: 'application/json', headers: { 'access-control-allow-origin': WEB, 'access-control-allow-credentials': 'true' }, body: JSON.stringify({ message: 'Solo un administrador o gerente puede modificar el catálogo' }) }), { times: 2 });
      await tarjeta('Platillos').getByRole('button', { name: 'Eliminar' }).click();
      await confirmarEliminar();
      await page.getByText('Solo un administrador o gerente puede modificar el catálogo').waitFor({ timeout: 10000 });
      await page.unroute('**/api/v1/pos/categories/*');
      await tarjeta('Platillos').waitFor({ timeout: 5000 });
      page.errores.length = 0;
    });
    await paso('Gerente: Configuración → Ticket cambia el mensaje (solo lectura en el POS)', async () => {
      await page.goto(`${WEB}/settings/ticket`);
      await page.getByText('Mensaje de la empresa').first().waitFor({ timeout: 20000 });
      await page.getByLabel('Mensaje de la empresa').first().fill('Mensaje nuevo desde Configuración');
      await page.getByRole('button', { name: 'Guardar' }).first().click();
      await page.getByText('Guardado.').first().waitFor({ timeout: 10000 });
      await axe(page, 'Configuración → Ticket');
      await page.screenshot({ path: 'test-resultados/config-ticket.png' });
      sinErrores(page);
    });
    // ───────── Mesas: cambiar de mesa, separar y unir (gerente) ─────────
    await paso('Mesas: cambiar de mesa, separar un renglón y volver a unir; el total no cambia', async () => {
      const p = page;
      const req = p.context().request;
      const admin = await browser.newContext();
      await admin.request.post(`${API}/api/v1/auth/login`, { data: { email: 'admin@demo.com', password: 'Admin123' }, headers: { 'X-Forwarded-For': '10.99.0.32' } });
      const yo = (await (await admin.request.get(`${API}/api/v1/auth/me`)).json());
      const tenant = (yo.user ?? yo).tenantId;
      const g = await (await req.get(`${API}/api/v1/auth/me`)).json();
      const yoG = g.user ?? g;
      const sucursalId = yoG.branchId ?? await p.evaluate(() => localStorage.getItem('user_branch_id'));
      if (!sucursalId) throw new Error('gerente sin sucursal: ' + JSON.stringify(yoG));
      const ok = async (r, que) => { if (!r.ok()) throw new Error(que + ' ' + r.status() + ' ' + (await r.text()).slice(0, 200)); return r.json(); };
      await ok(await admin.request.put(`${API}/api/v1/tenant-settings/${tenant}`, { data: { posCapabilities: { mesas_cuenta_abierta: true } } }), 'activar mesas');
      const area = await ok(await admin.request.post(`${API}/api/v1/pos/areas`, { data: { name: 'Salón clics', branchId: sucursalId } }), 'área');
      const mesas = [];
      for (const number of [91, 92]) mesas.push(await ok(await admin.request.post(`${API}/api/v1/pos/tables`, { data: { number, capacity: 4, areaId: area.id, branchId: sucursalId } }), 'mesa'));
      await req.post(`${API}/api/v1/pos/shifts`, { data: { sucursalId, fondoInicial: 100, cajero: yoG.id } });
      const prods = await ok(await req.get(`${API}/api/v1/pos/products`), 'productos');
      const lista = Array.isArray(prods) ? prods : prods.data;
      const items = ['Platillo A', 'Bebida C'].map((n) => ({ productoId: lista.find((x) => x.name === n).id, cantidad: 1 }));
      const cuenta = await ok(await req.post(`${API}/api/v1/pos/sales`, { data: { sucursalId, tableId: mesas[0].id, items, total: 0, cajero: 'g' } }), 'abrir cuenta');
      await admin.close();
      await p.goto(`${WEB}/mesas`);
      const mesa = (n) => p.getByRole('button', { name: new RegExp('^' + n) });
      const mover = async () => { await p.getByRole('button', { name: 'Mover / unir' }).click(); return p.getByRole('dialog').last(); };
      const abiertas = async () => ok(await req.get(`${API}/api/v1/pos/sales/cuentas-abiertas?sucursalId=${sucursalId}`), 'cuentas');
      await mesa(91).click();
      let d = await mover();
      await d.getByLabel('Mesa libre').selectOption(mesas[1].id);
      await axe(p, 'Mover cuenta de mesa');
      await p.screenshot({ path: 'test-resultados/mesas-mover.png' });
      await d.getByRole('button', { name: 'Cambiar de mesa' }).click();
      await d.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
      await mesa(92).getByText('Ocupada').waitFor({ timeout: 15000 });
      await mesa(92).click();
      d = await mover();
      await d.getByRole('button', { name: 'Separar', exact: true }).click();
      await d.getByRole('checkbox').first().check();
      await d.getByLabel('Mesa libre').selectOption(mesas[0].id);
      await d.getByRole('button', { name: 'Separar cuenta' }).click();
      await mesa(91).getByText('Ocupada').waitFor({ timeout: 15000 });
      if ((await abiertas()).filter((c) => mesas.some((m) => m.id === c.tableId)).length !== 2) throw new Error('no quedaron dos cuentas');
      await mesa(92).click();
      d = await mover();
      await d.getByRole('button', { name: 'Unir', exact: true }).click();
      const otra = (await abiertas()).find((c) => c.tableId === mesas[0].id);
      await d.getByLabel('Cuenta que se suma a esta').selectOption(otra.id);
      await d.getByRole('button', { name: 'Unir cuentas' }).click();
      await mesa(91).getByText('Libre').waitFor({ timeout: 15000 });
      const fin = (await abiertas()).filter((c) => mesas.some((m) => m.id === c.tableId));
      if (fin.length !== 1 || Number(fin[0].total) !== Number(cuenta.total)) throw new Error('total ' + JSON.stringify(fin.map((c) => c.total)) + ' vs ' + cuenta.total);
      sinErrores(p);
    });
    await page.context().close();

    // ───────── Propina en el cobro, reportes del negocio y avisos al dueño ─────────
    page = await conSesion(browser, { width: 1366, height: 768 }, 'cajero@demo.com', '1234', '10.77.1.10');
    console.log('Propina, reportes del negocio y avisos (1366x768)');
    await paso('Cajera: cobra con propina (se suma a lo que hay que cobrar, sale en el ticket y en el reporte de propinas)', async () => {
      await page.goto(`${WEB}/pos`);
      await page.evaluate(async (api) => {
        const get = async (u) => (await fetch(api + '/api/v1' + u, { credentials: 'include' })).json();
        const me = await get('/auth/me'); const yo = (me.user ?? me); const id = yo.id ?? yo.sub;
        const turno = await get('/pos/shifts/open?cajero=' + id);
        if (turno?.id) await fetch(api + '/api/v1/pos/shifts/' + turno.id + '/close', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      }, API);
      await page.goto(`${WEB}/pos`);
      const apertura = page.getByRole('dialog');
      await apertura.getByText('Apertura de Turno').waitFor({ timeout: 20000 });
      await apertura.getByLabel('Fondo de Caja').fill('100');
      await apertura.getByRole('button', { name: 'Abrir Turno' }).click();
      await page.getByRole('button', { name: /Precorte/ }).waitFor({ timeout: 15000 });
      await page.getByText('Platillo B').first().click();
      await page.getByRole('button', { name: /^cobrar$/i }).click();
      const cobro = page.getByRole('dialog');
      await cobro.getByLabel('Propina (opcional)').fill('20');
      await cobro.getByText('Incluye propina').waitFor({ timeout: 5000 });
      await cobro.getByRole('button', { name: /Efectivo/ }).first().click();
      await cobro.getByRole('button', { name: /Exacto/ }).click();
      // El monto exacto ya trae la propina: $382.80 + $20.00
      const monto = await cobro.getByLabel('Monto del pago').inputValue();
      if (Number(monto) !== 402.8) throw new Error('el pago exacto no incluye la propina: ' + monto);
      await cobro.getByRole('button', { name: /Agregar pago/ }).click();
      await cobro.getByRole('button', { name: /CONFIRMAR COBRO/ }).click();
      await page.getByText('Venta registrada').waitFor({ timeout: 20000 });
      await page.screenshot({ path: 'test-resultados/pos-cobro-propina.png' });
      sinErrores(page);
    });
    await page.context().close();

    page = await conSesion(browser, { width: 1366, height: 768 }, 'admin@demo.com', 'Admin123', '10.77.1.11');
    await paso('Reportes del negocio: cambia de reporte, filtra, baja a Excel, no hay scroll de página y la propina aparece', async () => {
      await page.goto(`${WEB}/reports/negocio`);
      await page.getByRole('heading', { name: 'Reportes del negocio' }).waitFor({ timeout: 20000 });
      await page.getByRole('table').first().waitFor({ timeout: 15000 });
      const desborde = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (desborde > 4) throw new Error('la página tiene scroll vertical (' + desborde + ' px)');
      await page.locator('form[aria-label="Filtros del reporte"] select').first().selectOption('propinas');
      await page.getByRole('heading', { name: 'Propinas', exact: true }).waitFor({ timeout: 15000 });
      await page.getByRole('cell', { name: '$20.00' }).first().waitFor({ timeout: 10000 });
      await page.locator('form[aria-label="Filtros del reporte"] select').first().selectOption('ingenieria-menu');
      await page.getByRole('heading', { name: 'Ingeniería de menú' }).waitFor({ timeout: 15000 });
      await page.locator('form[aria-label="Filtros del reporte"] select').first().selectOption('autorizaciones');
      await page.getByRole('heading', { name: /Descuentos, cortesías/ }).waitFor({ timeout: 15000 });
      const descarga = page.waitForEvent('download', { timeout: 15000 });
      await page.getByRole('button', { name: 'Excel' }).click();
      if (!(await descarga).suggestedFilename().endsWith('.xlsx')) throw new Error('la descarga no es un .xlsx');
      await page.locator('form[aria-label="Filtros del reporte"] select').first().selectOption('ventas-periodo');
      await page.getByLabel('Mesero o cajera').waitFor({ timeout: 10000 });
      await page.getByLabel('Forma de pago').selectOption('EFECTIVO');
      await page.getByLabel('Comparar con el periodo anterior').check();
      await page.getByRole('button', { name: 'Generar' }).click();
      await page.getByText(/Periodo anterior/).waitFor({ timeout: 15000 });
      await axe(page, 'Reportes del negocio');
      await page.screenshot({ path: 'test-resultados/reportes-negocio-1366x768.png' });
      sinErrores(page);
    });
    await paso('Generador de reportes: arma uno con la IA apagada, lo genera, lo guarda, lo fija y lo ve en «Mis reportes fijados»', async () => {
      await page.goto(`${WEB}/reports/generador`);
      await page.getByRole('heading', { name: 'Generador' }).waitFor({ timeout: 20000 });
      const desborde = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (desborde > 4) throw new Error('la página tiene scroll vertical (' + desborde + ' px)');
      await page.getByRole('combobox', { name: 'Abrir' }).selectOption('p:ventas-mesero');
      await page.getByRole('table').first().waitFor({ timeout: 15000 });
      await page.getByLabel('Nombre').fill('Ventas por mesero (clics)');
      await page.getByRole('button', { name: 'Guardar', exact: true }).click();
      await page.getByText('Reporte guardado.').waitFor({ timeout: 10000 });
      await page.getByRole('button', { name: 'Fijar en el dashboard' }).click();
      await page.getByText('Fijado en el dashboard.').waitFor({ timeout: 10000 });
      await page.getByRole('button', { name: 'Compartir' }).click();
      await page.getByLabel('Contadores').click();
      await page.getByText('Compartido actualizado.').waitFor({ timeout: 10000 });
      await page.getByRole('button', { name: 'Programar envío' }).click();
      await page.getByLabel(/Correos/).fill('dueno@ejemplo.mx');
      await page.getByRole('button', { name: 'Guardar envío' }).click();
      await page.getByText('Envío programado.').waitFor({ timeout: 10000 });
      await page.keyboard.press('Escape');
      await page.getByRole('group', { name: 'Programar envío' }).waitFor({ state: 'hidden', timeout: 5000 });
      await page.getByLabel('Pídelo con tus palabras (IA)').fill('ventas por mesero de la semana pasada con propinas');
      await page.getByRole('button', { name: 'Proponer reporte' }).click();
      await page.getByRole('alert').filter({ hasText: 'Activa la IA' }).waitFor({ timeout: 15000 });
      page.errores.length = 0; // el 503 «Activa la IA» es la respuesta esperada sin llave
      await page.getByRole('radio', { name: 'Detalle' }).check();
      await page.getByLabel('Folio').check();
      await page.getByRole('button', { name: 'Generar', exact: true }).click();
      await page.getByRole('columnheader', { name: 'Folio' }).waitFor({ timeout: 15000 });
      const descarga = page.waitForEvent('download', { timeout: 15000 });
      await page.getByRole('button', { name: 'Excel' }).click();
      if (!(await descarga).suggestedFilename().endsWith('.xlsx')) throw new Error('la descarga no es un .xlsx');
      await axe(page, 'Generador de reportes');
      await page.screenshot({ path: 'test-resultados/generador-1366x768.png' });
      await page.goto(`${WEB}/dashboard/mis-reportes`);
      await page.getByRole('region', { name: 'Mis reportes fijados' }).getByText('Ventas por mesero (clics)').waitFor({ timeout: 20000 });
      await page.screenshot({ path: 'test-resultados/mis-reportes-fijados.png' });
      sinErrores(page);
    });
    await paso('Importar catálogos: descarga la plantilla, revisa un CSV con errores, importa y revierte el lote', async () => {
      await page.goto(`${WEB}/settings/importar`);
      await page.getByRole('heading', { name: 'Importar catálogos' }).waitFor({ timeout: 20000 });
      const sucursal = page.getByLabel('Sucursal destino');
      // la lista de sucursales llega después del título: se espera antes de elegir
      await sucursal.locator('option').nth(1).waitFor({ state: 'attached', timeout: 10000 }).catch(() => {});
      if (await sucursal.count()) await sucursal.selectOption({ index: 1 });
      const plantilla = page.waitForEvent('download', { timeout: 15000 });
      await page.getByRole('button', { name: 'Descargar plantilla' }).click();
      if (!(await plantilla).suggestedFilename().endsWith('.csv')) throw new Error('la plantilla no es .csv');
      const csv = 'Descripción;Grupo;Precio Venta;Impresora\nTaco CLIC uno;Antojitos CLIC;25,50;Cocina\nCerveza CLIC;Bebidas CLIC;45;Barra\nMal precio;Antojitos CLIC;gratis;Cocina';
      await page.locator('input[type=file]').setInputFiles({ name: 'menu.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
      await page.getByRole('button', { name: 'Revisar' }).click();
      await page.getByText(/2 se crearían/).waitFor({ timeout: 15000 });
      await page.getByText(/Renglón 4/).waitFor({ timeout: 5000 });
      await page.getByRole('button', { name: /^Importar 2/ }).click();
      await page.getByText(/se crearon 2/).waitFor({ timeout: 20000 });
      await page.getByRole('button', { name: 'Revertir' }).first().click();
      await page.getByRole('dialog').getByRole('button', { name: 'Revertir' }).click();
      await page.getByText(/Lote revertido/).waitFor({ timeout: 20000 });
      await axe(page, 'Importar catálogos');
      await page.screenshot({ path: 'test-resultados/importar-1366x768.png' });
      sinErrores(page);
    });
    await paso('Avisos al dueño: se configura, manda el resumen en modo simulado y muestra las alertas', async () => {
      await page.goto(`${WEB}/settings/avisos`);
      await page.getByRole('heading', { name: 'Avisos al dueño' }).waitFor({ timeout: 20000 });
      await page.getByLabel(/Correos/).fill('dueno@ejemplo.mx');
      await page.getByLabel('Mandar el resumen del día').check();
      await page.getByLabel('Mandar alertas cuando pase algo').check();
      await page.getByRole('button', { name: 'Guardar', exact: true }).click();
      await page.getByText('Guardado.').waitFor({ timeout: 10000 });
      await page.getByRole('button', { name: /Enviar el resumen de hoy ahora/ }).click();
      await page.getByText(/Modo simulado/).waitFor({ timeout: 20000 });
      await page.getByRole('region', { name: 'Alertas de ahora' }).waitFor({ timeout: 10000 });
      const desborde = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (desborde > 4) throw new Error('la página tiene scroll vertical (' + desborde + ' px)');
      await axe(page, 'Avisos al dueño');
      await page.screenshot({ path: 'test-resultados/avisos-1366x768.png' });
      sinErrores(page);
    });
    await page.context().close();

    // ───────── Vista ejecutiva y reportes en el CELULAR (390x844) ─────────
    {
      const MOVIL = { width: 390, height: 844 };
      const sinDesbordeLateral = async (nombre) => {
        const d = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (d > 2) throw new Error(nombre + ': la página se desplaza a lo ancho (' + d + ' px)');
        const v = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        if (v > 2) throw new Error(nombre + ': la página tiene barra de scroll vertical (' + v + ' px)');
      };
      const botonesTactiles = async (nombre) => {
        const chicos = await page.evaluate(() => [...document.querySelectorAll('button, a[href], select, input:not([type=hidden]):not([type=checkbox]):not([type=radio])')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 36 && !e.closest('table') && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 30)).slice(0, 5));
        if (chicos.length) throw new Error(nombre + ': controles demasiado chicos para el dedo: ' + chicos.join(' | '));
      };
      page = await conSesion(browser, { width: 1366, height: 768 }, 'admin@demo.com', 'Admin123', '10.77.2.10');
      await page.goto(`${WEB}/login`); // el navegador solo deja llamar a la API desde la dirección de la aplicación
      await page.evaluate(async (api) => {
        const me = await (await fetch(api + '/api/v1/auth/me', { credentials: 'include' })).json(); const u = me.user ?? me;
        await fetch(api + '/api/v1/users/' + (u.id ?? u.sub), { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: u.name, roleCode: u.roleCode, isActive: true, executivePin: '135790' }) });
      }, API);
      await page.context().close();

      page = await conSesion(browser, MOVIL, 'admin@demo.com', 'Admin123', '10.77.2.11');
      console.log('Vista ejecutiva en el celular (390x844)');
      await paso('Celular: pide el PIN ejecutivo (uno falso no entra) y abre la Vista Ejecutiva con las ventas de hoy y los comparativos', async () => {
        await page.goto(`${WEB}/`);
        await page.getByLabel('PIN ejecutivo').waitFor({ timeout: 20000 });
        await page.getByLabel('PIN ejecutivo').fill('111111');
        await page.getByRole('button', { name: 'Entrar' }).click();
        await page.getByRole('alert').waitFor({ timeout: 10000 });
        page.errores.length = 0;
        await page.getByLabel('PIN ejecutivo').fill('135790');
        await page.getByRole('button', { name: 'Entrar' }).click();
        await page.getByText('Ventas netas').waitFor({ timeout: 20000 });
        await page.locator('header').getByRole('img', { name: 'ESTIA ERP' }).waitFor({ timeout: 10000 }); // aún sin logo
        await page.getByText('Costo de insumos hoy').waitFor();
        await page.getByRole('button', { name: 'Salir' }).waitFor();
        await page.getByRole('region', { name: 'Comparativos' }).waitFor({ timeout: 10000 });
        await page.getByRole('region', { name: 'Turnos abiertos' }).waitFor({ timeout: 10000 });
        await page.getByRole('region', { name: 'Cuentas abiertas' }).waitFor({ timeout: 10000 });
        await sinDesbordeLateral('Hoy');
        await botonesTactiles('Hoy');
        await page.screenshot({ path: 'test-resultados/ejecutivo-movil-hoy.png' });
        sinErrores(page);
      });
      await paso('Celular: sucursales con ranking, cortes por revisar, tickets con detalle y «Más» sin desbordes ni controles chicos', async () => {
        await page.getByRole('button', { name: 'Sucursales' }).click();
        await page.getByRole('list', { name: 'Ranking de sucursales' }).waitFor({ timeout: 10000 });
        await sinDesbordeLateral('Sucursales');
        await page.getByRole('button', { name: /^Cortes/ }).click();
        await page.waitForTimeout(500);
        const cortes = page.getByRole('button', { expanded: false }).filter({ hasText: /Z-|Corte/ });
        if (await cortes.count()) {
          await cortes.first().click();
          await page.getByLabel('Chat del corte').waitFor({ timeout: 10000 });
          await page.getByRole('button', { name: 'Pedir corrección' }).click();
          await page.getByRole('button', { name: 'Enviar corrección' }).click();
          await page.getByText('Escribe qué hay que corregir.').first().waitFor({ timeout: 5000 });
          await page.getByLabel('Qué hay que corregir').fill('Falta el comprobante del retiro');
          await page.getByRole('button', { name: 'Enviar corrección' }).click();
          await page.getByText('Se pidió la corrección.').first().waitFor({ timeout: 10000 });
          await page.getByLabel('Mensaje').fill('Gracias, lo reviso');
          await page.getByRole('button', { name: 'Enviar', exact: true }).click();
          await page.getByText('Gracias, lo reviso').first().waitFor({ timeout: 10000 });
          await page.getByRole('button', { name: 'Aprobar' }).click();
          await page.getByText('Corte aprobado.').first().waitFor({ timeout: 10000 });
          await page.screenshot({ path: 'test-resultados/ejecutivo-movil-cortes.png' });
        }
        await sinDesbordeLateral('Cortes');
        await page.getByRole('button', { name: 'Tickets' }).click();
        await page.getByRole('group', { name: 'Tipo de ticket' }).waitFor({ timeout: 10000 });
        await page.getByRole('button', { name: 'Todos' }).click();
        const primero = page.locator('ul button').first();
        if (await primero.count()) { await primero.click(); await page.getByText('Total').first().waitFor({ timeout: 10000 }); await page.getByRole('button', { name: /Volver a la lista/ }).click(); }
        await sinDesbordeLateral('Tickets');
        await botonesTactiles('Tickets');
        await page.getByRole('button', { name: /^Más/ }).click();
        await page.getByRole('region', { name: 'Alertas' }).waitFor({ timeout: 10000 });
        await page.getByRole('region', { name: 'Inventario' }).waitFor();
        await page.getByRole('region', { name: 'Facturación' }).getByText(/Simulada/).waitFor();
        await sinDesbordeLateral('Más');
        await botonesTactiles('Más');
        await page.screenshot({ path: 'test-resultados/ejecutivo-movil-mas.png' });
        sinErrores(page);
      });
      await paso('Celular: «Pregúntale a la IA» sin llave dice «Activa la IA…» y los reportes se abren completos (negocio, generador, fijados)', async () => {
        await page.getByLabel('Pregunta').fill('cuánto vendí por sucursal este mes');
        await page.getByRole('button', { name: 'Preguntar' }).click();
        await page.getByRole('alert').filter({ hasText: 'Activa la IA' }).waitFor({ timeout: 15000 });
        page.errores.length = 0; // el 503 sin llave es la respuesta esperada
        await page.getByRole('link', { name: 'Centro de reportes' }).click();
        await page.getByRole('region', { name: 'Favoritos y fijados' }).waitFor({ timeout: 20000 });
        await page.getByRole('heading', { name: 'Ventas por hora' }).first().waitFor({ timeout: 15000 });
        if (await page.getByRole('button', { name: /^Finanzas/ }).count()) throw new Error('las vistas financieras no deben ofrecerse en el celular');
        await sinDesbordeLateral('Centro de reportes');
        await botonesTactiles('Centro de reportes');
        await page.screenshot({ path: 'test-resultados/reportes-centro-movil.png' });
        await page.getByRole('link', { name: 'Abrir Ventas por día, semana o mes' }).click();
        await page.getByRole('heading', { name: 'Reportes del negocio' }).waitFor({ timeout: 20000 });
        await page.getByRole('table').first().waitFor({ timeout: 15000 });
        await sinDesbordeLateral('Reportes del negocio');
        await botonesTactiles('Reportes del negocio');
        await page.screenshot({ path: 'test-resultados/reportes-negocio-movil.png' });
        await page.getByRole('link', { name: 'Volver al inicio' }).click();
        await page.getByText('Ventas netas').waitFor({ timeout: 15000 });
        await page.goto(`${WEB}/reports/generador`);
        await page.getByRole('heading', { name: 'Generador' }).waitFor({ timeout: 20000 });
        await page.getByLabel('Pídelo con tus palabras (IA)').waitFor();
        await sinDesbordeLateral('Generador');
        await botonesTactiles('Generador');
        await page.screenshot({ path: 'test-resultados/generador-movil.png' });
        await page.goto(`${WEB}/dashboard/mis-reportes`);
        await page.getByRole('heading', { name: 'Mis reportes fijados' }).waitFor({ timeout: 20000 });
        await sinDesbordeLateral('Mis reportes fijados');
        sinErrores(page);
      });
      await page.context().close();

      for (const [correo, clave, ip] of [['cajero@demo.com', '1234', '10.77.2.12'], ['gerente@demo.com', 'Admin123', '10.77.2.13']]) {
        page = await conSesion(browser, MOVIL, correo, clave, ip).catch(() => null);
        if (!page) continue;
        if (correo.startsWith('cajero')) {
          await paso('Celular: el cajero NO ve lo ejecutivo ni los reportes (el resto del ERP sigue bloqueado)', async () => {
            for (const ruta of ['/', '/reports', '/reports/finanzas', '/reports/guardado', '/reports/negocio', '/reports/generador', '/dashboard/mis-reportes', '/pos', '/treasury']) {
              await page.goto(`${WEB}${ruta}`);
              await page.getByText('Acceso restringido en móvil').waitFor({ timeout: 15000 });
            }
            const r = await page.evaluate(async (api) => (await fetch(api + '/api/v1/ejecutivo/resumen', { credentials: 'include' })).status, API);
            if (r !== 403) throw new Error('el servidor le contestó ' + r + ' al cajero en /ejecutivo/resumen');
          });
        }
        await page.context().close();
      }
    }

    // ───────── Logo del cliente ─────────
    // Un logo oscuro de verdad (barras azul marino sobre transparente): se ve en la captura y obliga a la cápsula clara.
    const LOGO_PNG = (() => {
      const ancho = 240, alto = 80;
      const filas = Buffer.alloc((ancho * 4 + 1) * alto);
      for (let y = 10; y < 70; y++) for (let x = 10; x < 230; x++) if ((x - 10) % 56 < 40) filas.set([12, 28, 74, 255], y * (ancho * 4 + 1) + 1 + x * 4);
      const trozo = (tipo, datos) => { const cuerpo = Buffer.concat([Buffer.from(tipo), datos]); const largo = Buffer.alloc(4); largo.writeUInt32BE(datos.length); const suma = Buffer.alloc(4); suma.writeUInt32BE(crc32(cuerpo) >>> 0); return Buffer.concat([largo, cuerpo, suma]); };
      const cab = Buffer.alloc(13); cab.writeUInt32BE(ancho, 0); cab.writeUInt32BE(alto, 4); cab.set([8, 6, 0, 0, 0], 8);
      return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), trozo('IHDR', cab), trozo('IDAT', deflateSync(filas)), trozo('IEND', Buffer.alloc(0))]);
    })();
    let negocioDemo = '';
    const barra = (p) => p.getByRole('complementary', { name: 'Navegación principal' });
    // Dirección propia: sin esto, el límite de peticiones del servidor local (compartido por toda la corrida) contesta 429.
    const conIp = async (p, ip) => { await p.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ip }); return p; };
    {
      page = await conIp(await conSesion(browser, { width: 1366, height: 768 }, 'admin@demo.com', 'Admin123', '10.77.2.20'), '10.77.2.20');
      console.log('Logo del cliente');
      await paso('Logo: sin logo se ve ESTIA ERP; un GIF se rechaza; un PNG guardado aparece en la barra sin deformarse', async () => {
        await page.goto(`${WEB}/settings/appearance`);
        await barra(page).getByRole('img', { name: 'ESTIA ERP' }).waitFor({ timeout: 20000 });
        negocioDemo = await page.evaluate(() => localStorage.getItem('tenant_id'));
        const archivo = page.getByLabel('Subir logotipo de la empresa');
        await archivo.setInputFiles({ name: 'logo.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') });
        await page.getByText('El logo debe ser un archivo PNG, JPG o SVG.').waitFor({ timeout: 5000 });
        await archivo.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: LOGO_PNG });
        await page.getByRole('button', { name: 'Guardar apariencia' }).click();
        await page.getByText('Apariencia guardada correctamente').waitFor({ timeout: 10000 });
        const img = barra(page).getByAltText(/^Logo de/);
        await img.waitFor({ timeout: 10000 });
        const m = await img.evaluate((e) => ({ alto: e.getBoundingClientRect().height, ancho: e.getBoundingClientRect().width, razon: e.naturalWidth / e.naturalHeight }));
        if (Math.abs(m.ancho / m.alto - m.razon) > 0.05) throw new Error('logo deformado: ' + JSON.stringify(m));
        await page.reload();
        await barra(page).getByAltText(/^Logo de/).waitFor({ timeout: 20000 });
        await page.locator('.lateral-marca .logo-negocio.claro').waitFor({ timeout: 10000 }); // logo oscuro: sobre cápsula clara
        await page.screenshot({ path: 'test-resultados/logo-barra.png' });
        sinErrores(page);
      });
      await page.context().close();

      page = await conIp(await nueva(browser, { width: 1366, height: 768 }), '10.77.2.22');
      await paso('Logo: la entrada con ?tenant= muestra el logo del cliente y «Powered by ESTIA»; sin enlace, solo ESTIA', async () => {
        await page.goto(`${WEB}/login?tenant=${negocioDemo}`);
        await page.getByAltText(/^Logo de/).waitFor({ timeout: 20000 });
        await page.getByText('Powered by ESTIA').waitFor();
        await page.screenshot({ path: 'test-resultados/logo-entrada.png' });
        await page.goto(`${WEB}/login`);
        await page.getByRole('button', { name: /Sistema Principal/ }).waitFor({ timeout: 20000 });
        if (await page.getByAltText(/^Logo de/).count()) throw new Error('sin enlace no debe verse el logo de ningún cliente');
        sinErrores(page);
      });
      await page.context().close();

      page = await conIp(await conSesion(browser, { width: 1366, height: 768 }, 'admin@estia.com', 'admin123', '10.77.2.21'), '10.77.2.21');
      await paso('Logo: Soporte sin negocio elegido ve ESTIA; al elegir el negocio ve el suyo y al elegir otro ya no', async () => {
        await page.goto(`${WEB}/`);
        await barra(page).getByRole('img', { name: 'ESTIA ERP' }).waitFor({ timeout: 20000 });
        await page.evaluate((id) => localStorage.setItem('soporte_tenant_id', id), negocioDemo);
        await page.reload();
        await barra(page).getByAltText(/^Logo de/).waitFor({ timeout: 20000 });
        await page.evaluate(() => localStorage.setItem('soporte_tenant_id', '00000000-0000-4000-8000-000000000000'));
        await page.reload();
        await barra(page).getByRole('img', { name: 'ESTIA ERP' }).waitFor({ timeout: 20000 });
        if (await page.getByAltText(/^Logo de/).count()) throw new Error('se ve el logo de otro negocio');
        page.errores.length = 0;
      });
      await page.context().close();
    }

    // ───────── Portal del empleado a 1366x768 y en móvil ─────────
    for (const [etiqueta, vp] of [['1366x768', { width: 1366, height: 768 }], ['móvil 390x844', { width: 390, height: 844 }]]) {
      page = await nueva(browser, vp);
      await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': vp.width > 1000 ? '10.77.2.23' : '10.77.2.24' });
      console.log(`Portal del empleado (${etiqueta})`);
      await paso(`Portal ${etiqueta}: entra con el acceso que dio RH`, async () => {
        await page.goto(`${WEB}/employee`);
        await page.locator('input[type="email"]').fill('ana.ui@e2e.mx');
        await page.locator('input[type="password"]').fill('ClaveUi12345');
        await page.locator('button[type="submit"]').click();
        await page.waitForURL(/\/employee\/home/, { timeout: 20000 });
        // ana es del negocio de la demo, que en este punto tiene logo cargado
        await page.locator('header').getByAltText(/^Logo de/).waitFor({ timeout: 10000 });
      });
      await paso(`Portal ${etiqueta}: checar entrada`, async () => {
        const entrada = page.getByRole('button', { name: /registrar entrada/i });
        await entrada.or(page.getByText('EN TURNO')).first().waitFor({ timeout: 15000 });
        if (await entrada.count()) { await entrada.click(); await page.getByText(/Entrada registrada/).waitFor({ timeout: 15000 }); }
        else await page.getByText('EN TURNO').waitFor({ timeout: 10000 }); // ya había checado en la vuelta anterior
        await axe(page, `Portal inicio ${etiqueta}`);
      });
      await paso(`Portal ${etiqueta}: asistencia del mes`, async () => {
        await page.getByRole('button', { name: /Asistencia/ }).first().click();
        await page.getByText('Mi asistencia').waitFor();
        await page.getByText(/fuera de zona|Días con registro/).first().waitFor();
        await axe(page, `Portal asistencia ${etiqueta}`);
      });
      await paso(`Portal ${etiqueta}: mis recibos con la leyenda «sin validez fiscal»`, async () => {
        await page.getByRole('button', { name: /Recibos/ }).first().click();
        await page.getByText('Mis recibos de nómina').waitFor();
        await page.getByText(/sin validez fiscal/i).waitFor();
        await axe(page, `Portal recibos ${etiqueta}`);
      });
      await paso(`Portal ${etiqueta}: pedir una carta de trabajo queda en espera de aprobación`, async () => {
        await page.getByRole('button', { name: /Solicitudes/ }).first().click();
        await page.getByRole('button', { name: 'Carta de trabajo' }).click();
        await page.getByRole('button', { name: 'Enviar solicitud' }).click();
        await page.getByText('En espera de aprobación').first().waitFor({ timeout: 15000 });
        await axe(page, `Portal solicitudes ${etiqueta}`);
      });
      if (etiqueta === '1366x768') {
        await paso('Portal: pedir vacaciones y un permiso quedan en espera', async () => {
          await page.getByRole('button', { name: 'Vacaciones', exact: true }).click();
          let f = page.getByRole('form');
          await f.getByLabel('Del').fill('2031-04-07');
          await f.getByLabel('Al').fill('2031-04-09');
          await f.getByLabel(/Motivo/).fill('Viaje familiar');
          await f.getByRole('button', { name: 'Enviar solicitud' }).click();
          await page.getByText(/Solicitud enviada|En espera de aprobación/).first().waitFor({ timeout: 15000 });
          await page.getByRole('button', { name: /Permiso/ }).first().click();
          f = page.getByRole('form');
          await f.getByLabel('Día').fill('2031-05-12');
          await f.getByLabel(/Motivo/).fill('Cita médica');
          await f.getByRole('button', { name: 'Enviar solicitud' }).click();
          await page.getByText(/Solicitud enviada|En espera de aprobación/).first().waitFor({ timeout: 15000 });
          sinErrores(page);
        });
        const rh = await nueva(browser, { width: 1366, height: 768 });
        await paso('RH: rechazar exige motivo, aprueba, guarda el firmante y aprueba la carta', async () => {
          // Por API y con otra IP: la batería ya entró muchas veces desde esta y el límite por minuto la frenaría.
          const entro = await rh.context().request.post(`${API}/api/v1/auth/login`, { data: { email: 'admin@demo.com', password: 'Admin123' }, headers: { 'X-Forwarded-For': '10.77.0.9' } });
          if (!entro.ok()) throw new Error('login de RH: ' + entro.status());
          const sesion = (await entro.json()).user;
          await rh.goto(`${WEB}/login`);
          await rh.evaluate((u) => { localStorage.setItem('user', JSON.stringify(u)); localStorage.setItem('tenant_id', u.tenantId); }, sesion);
          await rh.goto(`${WEB}/hr`);
          await rh.getByRole('button', { name: 'Vacaciones' }).last().click();
          await rh.getByText(/permisos en total/).waitFor({ timeout: 20000 }); // primero la lista de vacaciones y permisos (la bandeja del portal también tiene «Rechazar»)
          // El «Rechazar» de las vacaciones de Ana (la bandeja del portal, abajo, tiene otro botón igual).
          const filaVac = rh.getByText('07/04/2031', { exact: false }).locator('xpath=ancestor::div[.//button][1]');
          await filaVac.getByRole('button', { name: 'Rechazar' }).first().click();
          await rh.getByRole('button', { name: 'Confirmar rechazo' }).first().click();
          await rh.getByText('Escribe el motivo del rechazo (al menos 3 letras).').waitFor({ timeout: 5000 });
          await rh.getByLabel('Motivo del rechazo').first().fill('Temporada alta');
          await rh.getByRole('button', { name: 'Confirmar rechazo' }).first().click();
          await rh.getByRole('button', { name: 'Confirmar rechazo' }).waitFor({ state: 'detached', timeout: 10000 });
          const bandeja = rh.getByRole('region', { name: 'Solicitudes del portal del empleado' });
          await bandeja.getByLabel('Firmante de las cartas').fill('María Fernández');
          await bandeja.getByLabel('Cargo').fill('Directora de RH');
          await bandeja.getByRole('button', { name: 'Guardar firmante' }).click();
          await bandeja.getByText('Firmante de las cartas guardado.').waitFor({ timeout: 10000 });
          const carta = bandeja.locator('li', { hasText: 'Carta de trabajo' }).first();
          await carta.getByRole('button', { name: 'Aprobar' }).click();
          await bandeja.getByText('Solicitud aprobada.').waitFor({ timeout: 20000 });
          await rh.screenshot({ path: 'test-resultados/rh-solicitudes.png' });
          rh.errores.length = 0;
        });
        await rh.context().close();
        await paso('Portal: la carta aprobada se descarga en PDF', async () => {
          await page.reload();
          await page.getByRole('button', { name: /Solicitudes/ }).first().click().catch(() => {});
          const boton = page.getByRole('button', { name: 'Descargar' }).first();
          await boton.waitFor({ timeout: 20000 });
          const descarga = page.waitForEvent('download', { timeout: 20000 });
          await boton.click();
          const archivo = (await descarga).suggestedFilename();
          if (!/\.pdf$/i.test(archivo)) throw new Error('la carta no se descarga como PDF: ' + archivo);
          await page.screenshot({ path: 'test-resultados/portal-solicitudes.png' });
          sinErrores(page);
        });
      }
      await paso(`Portal ${etiqueta}: sin desplazamiento horizontal y sin errores`, async () => {
        const ancho = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (ancho > 2) throw new Error(`La pantalla se desborda ${ancho}px a lo ancho`);
        sinErrores(page);
      });
      await page.context().close();
    }

  } finally {
    // ───────── «Demasiadas peticiones» al revisar la sesión: se reintenta; nadie sale a la pantalla de acceso ─────────
    await paso('Sesión: un 429 al revisarla se reintenta y no manda al acceso (1366x768)', async () => {
      const p = await nueva(browser, { width: 1366, height: 768 });
      await p.route(`${API}/**`, (r) => r.continue({ headers: { ...r.request().headers(), 'x-forwarded-for': '10.99.0.9' } }));
      await p.goto(`${WEB}/login`);
      await p.getByRole('button', { name: /Sistema Principal/ }).press('Enter');
      await p.getByPlaceholder('Correo electrónico').fill('admin@demo.com');
      await p.getByPlaceholder('Contraseña').fill('Admin123');
      await p.getByRole('button', { name: /Ingresar/ }).click();
      await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
      let rechazos = 0;
      await p.route(`${API}/api/v1/auth/me`, (r) => (rechazos < 2
        ? (rechazos++, r.fulfill({ status: 429, headers: { 'access-control-allow-origin': WEB, 'access-control-allow-credentials': 'true' }, contentType: 'application/json', body: '{"message":"Too Many Requests"}' }))
        : r.fallback()));
      await p.goto(`${WEB}/banks`);
      await p.getByRole('complementary', { name: 'Navegación principal' }).waitFor({ timeout: 30000 });
      if (rechazos !== 2) throw new Error('no se llegó a rechazar la revisión de sesión: ' + rechazos);
      if (new URL(p.url()).pathname !== '/banks') throw new Error('la pantalla cambió a ' + p.url());
      await p.context().close();
    });

    // ───────── Contador: solo consulta. En ninguna pantalla ni pestaña de esos módulos hay botones para capturar o borrar ─────────
    await paso('Contador: sin botones de escritura en RH, Costos, Compras, Tesorería y Bancos (1366x768)', async () => {
      const p = await nueva(browser, { width: 1366, height: 768 });
      // dirección propia para el límite de peticiones: a estas alturas la corrida ya gastó las de la dirección común y un 429 lo regresa al acceso
      await p.route(`${API}/**`, (r) => r.continue({ headers: { ...r.request().headers(), 'x-forwarded-for': '10.99.0.5' } }));
      await p.goto(`${WEB}/login`);
      await p.getByRole('button', { name: /Sistema Principal/ }).press('Enter');
      await p.getByPlaceholder('Correo electrónico').fill('contador@demo.com');
      await p.getByPlaceholder('Contraseña').fill('Admin123');
      await p.getByRole('button', { name: /Ingresar/ }).click();
      await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
      // Con empresa y sucursal elegidas: sin ellas las pantallas salen vacías y no habría nada que revisar.
      const elegido = await p.evaluate(async (api) => {
        const g = async (u) => (await fetch(`${api}/api/v1${u}`, { credentials: 'include' })).json();
        const [empresas, sucursales] = [await g('/companies'), await g('/branches')];
        const s = sucursales.find((b) => b.name === 'Centro') || sucursales[0];
        const e = empresas.find((x) => x.id === s?.companyId);
        if (!e) return false;
        localStorage.setItem('active_company_id', e.id); localStorage.setItem('active_company_name', e.tradeName || '');
        localStorage.setItem('active_branch_id', s.id); localStorage.setItem('active_branch_name', s.name);
        return true;
      }, API);
      if (!elegido) throw new Error('el contador no tiene empresa que elegir');
      const ESCRIBE = /^(\+|✎|🗑|✓|✗|×)|nuev[oa]|agregar|añadir|crear|editar|eliminar|borrar|guardar|aprobar|rechazar|importar|registrar|confirmar|pagar|programar|subir|conciliar|revertir|desactivar|activar|reemplazar|traspas|capturar|ajustar|dispersi|marcar|cancelar orden|solicitar|generar recibos|cerrar periodo|dar acceso|quitar/i;
      const IGNORAR = /cuentas por pagar|exportar|descargar|imprimir|limpiar|filtr|ver |ver$|historial|anterior|siguiente|tema|salir|buscar|reporte|cfdi de nómina \(simulación|calcular|actualizar datos|recargar|desbloquear/i;
      const hallazgos = [];
      const sinPestana = [];
      const mirar = async (donde) => {
        await p.waitForTimeout(500);
        const textos = await p.evaluate(() => [...document.querySelectorAll('main button, main a[role="button"], .cabecera-acciones button')].filter((b) => b.offsetParent && !b.disabled && b.getAttribute('role') !== 'tab').map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)));
        for (const t of new Set(textos)) if (t && ESCRIBE.test(t) && !IGNORAR.test(t)) hallazgos.push(`${donde}: ${t}`);
      };
      const rutas = {
        '/hr': ['Empleados', 'Contratos', 'Nómina', 'Asistencias', 'Turnos', 'Vacaciones', 'Cumpleaños'],
        '/costs': ['Insumos', 'Recetas', 'Inventario', 'Almacenes', 'Familias', 'Costo de venta'],
        '/purchases': ['Órdenes', 'Facturas'], '/suppliers': [], '/banks': [], '/movements': [], '/transfers': [], '/reconciliation': [],
        '/treasury': ['Resumen', 'Posición Bancaria', 'Traslado de Fondos', 'CxP', 'Cobros', 'Alertas', 'Antigüedad', 'Depósitos'],
      };
      for (const [ruta, pestanas] of Object.entries(rutas)) {
        await p.goto(`${WEB}${ruta}`);
        await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
        await mirar(ruta);
        for (const nombre of pestanas) {
          // las pestañas viven en la barra superior; las secciones internas (p. ej. dentro de Inventario) siguen en la página
          const boton = p.locator('nav.pestanas').getByRole('button', { name: nombre, exact: false }).or(p.locator('main').getByRole('button', { name: nombre, exact: false })).or(p.locator('main').getByRole('tab', { name: nombre }));
          if (await boton.count()) { await boton.first().click(); await mirar(`${ruta} › ${nombre}`); } else sinPestana.push(`${ruta} › ${nombre}`);
        }
        // El detalle de la primera fila también puede tener acciones.
        const fila = p.locator('main tbody tr').first();
        if (await fila.count()) { await fila.click().catch(() => {}); await mirar(`${ruta} (detalle)`); await p.keyboard.press('Escape'); }
      }
      await p.screenshot({ path: 'test-resultados/contador-tesoreria.png' });
      if (new URL(p.url()).pathname.startsWith('/login')) throw new Error('la sesión del contador se perdió a media revisión');
      await p.context().close();
      console.log('CONTADOR_BOTONES ' + JSON.stringify([...new Set(hallazgos)]));
      console.log('CONTADOR_SIN_PESTANA ' + JSON.stringify(sinPestana));
      if (sinPestana.some((x) => ['/costs', '/treasury', '/purchases'].some((m) => x.startsWith(m)))) throw new Error('no se encontraron pestañas: ' + sinPestana.join(' | '));
      if (hallazgos.length) throw new Error('botones de escritura visibles: ' + [...new Set(hallazgos)].slice(0, 6).join(' | '));
    });

    // ───────── Barrido visual de las pantallas principales: sin scroll de página, sin textos cortados, sin errores ─────────
    const barrido = [];
    for (const [ancho, alto] of [[1366, 768], [1920, 1080]]) {
      const p = await nueva(browser, { width: ancho, height: alto });
      const entro = await p.context().request.post(`${API}/api/v1/auth/login`, { data: { email: 'admin@demo.com', password: 'Admin123' }, headers: { 'X-Forwarded-For': `10.88.${ancho % 250}.7` } });
      const sesion = (await entro.json()).user;
      await p.goto(`${WEB}/login`);
      await p.evaluate((u) => { localStorage.setItem('user', JSON.stringify(u)); localStorage.setItem('tenant_id', u.tenantId); }, sesion);
      for (const ruta of ['/dashboard', '/pos', '/pos/cortes', '/mesas', '/users', '/roles', '/hr', '/treasury', '/banks', '/movements', '/transfers', '/purchases', '/suppliers', '/costs', '/reports', '/reconciliation', '/settings', '/settings/ticket', '/settings/fiscal', '/settings/appearance', '/settings/login-config', '/companies', '/branches', '/administration', '/logs']) {
        p.errores.length = 0;
        await p.goto(`${WEB}${ruta}`);
        await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
        await p.waitForTimeout(400);
        const m = await p.evaluate(() => {
          const cortados = [...document.querySelectorAll('button, th, h1, h2, h3, label, a')].filter((e) => {
            const s = getComputedStyle(e);
            return e.offsetParent && e.scrollWidth > e.clientWidth + 2 && s.overflow !== 'visible' && !e.title && (e.textContent || '').trim();
          }).map((e) => (e.textContent || '').trim().slice(0, 40));
          // Botones sin ninguna acción conectada (ni clic, ni envío de formulario).
          const fantasma = [...document.querySelectorAll('button')].filter((b) => {
            if (b.disabled || !b.offsetParent) return false;
            const k = Object.keys(b).find((x) => x.startsWith('__reactProps'));
            const props = k ? b[k] : {};
            if (props.onClick || props.onMouseDown || props.onPointerDown || props.onKeyDown) return false;
            return !(b.type === 'submit' && b.closest('form'));
          }).map((b) => (b.textContent || b.getAttribute('aria-label') || '?').trim().slice(0, 40));
          return { fantasma: [...new Set(fantasma)].slice(0, 8), alto: document.documentElement.scrollHeight - window.innerHeight, ancho: document.documentElement.scrollWidth - window.innerWidth, cortados: cortados.slice(0, 6), vacia: (document.body.innerText || '').trim().length < 40, url: location.pathname };
        });
        barrido.push({ pantalla: ruta, tam: `${ancho}x${alto}`, ...m, errores: p.errores.slice(0, 3) });
        if (ancho === 1366) { try { mkdirSync('test-resultados/barrido', { recursive: true }); await p.screenshot({ path: `test-resultados/barrido/${ruta.replace(/\//g, '_').slice(1)}.png` }); } catch { /* sin captura */ } }
      }
      await p.context().close();
    }
    writeFileSync('test-resultados/barrido.json', JSON.stringify(barrido, null, 1));
    for (const b of barrido) if (b.fantasma.length) console.log(`  barrido botones sin accion ${b.pantalla}: ${JSON.stringify(b.fantasma)}`);
    for (const b of barrido) if (b.alto > 4 || b.ancho > 2 || b.cortados.length || b.errores.length || b.vacia) console.log(`  barrido ${b.tam} ${b.pantalla}: alto+${b.alto} ancho+${b.ancho} cortados=${JSON.stringify(b.cortados)} errores=${JSON.stringify(b.errores)} vacia=${b.vacia} url=${b.url}`);
    await browser.close();
  }
}

let salida = 0;
try { await main(); } catch (e) { console.error('Error general:', e.message); salida = 1; }
apagar();
mkdirSync('test-resultados', { recursive: true });
writeFileSync('test-resultados/ui-clicks.json', JSON.stringify({ resultados, accesibilidad }, null, 1));
const fallas = resultados.filter((r) => r.estado === 'FALLA').length;
console.log(`\nPantallas: ${resultados.length - fallas} OK, ${fallas} con falla. Accesibilidad: test-resultados/ui-clicks.json`);
for (const a of accesibilidad) if (a.aaa) console.log(`  AAA (7:1) ${a.pantalla}: ${a.aaa} elementos`);
for (const a of accesibilidad) if (a.graves.length) console.log(`  a11y ${a.pantalla}: ${a.graves.map((v) => `${v.id}(${v.nodos})`).join(', ')}`);
process.exit(fallas || salida ? 1 : 0);
