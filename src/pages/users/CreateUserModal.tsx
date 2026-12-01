import { createPortal } from "react-dom";
import { usePilaEscape } from "../../core/components/usePilaEscape";
import { useEffect, useRef, useState } from "react";
import { api } from "../../core/api/api";
import { useAuthStore } from "../../core/store/useAuthStore";
import { leerNegocioActivo } from "../../core/api/negocioActivo";
import { negocioParaAlta, errorNegocioFaltante, etiquetaSucursal, etiquetaNegocioOpcion, type NegocioOpcion } from "./altaUsuario";

interface User {
  id: string;
  name?: string;
  email: string;
  roleId?: string;
  roleCode?: string;
  companyId?: string;
  branchId?: string;
  isActive: boolean;
  tienePinEjecutivo?: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (aviso?: string) => void;
  user?: User | null;
  /** Negocio que la pantalla Usuarios tiene filtrado (SOPORTE). */
  negocioFiltro?: string;
}

interface Role {
  id: string;
  code: string;
  name: string;
}

interface Branch {
  id: string;
  name: string;
  companyId?: string;
}

interface Company {
  id: string;
  tradeName: string;
  legalName: string;
}

export default function CreateUserModal({ open, onClose, onCreated, user, negocioFiltro = "" }: Props) {
  const currentUser = useAuthStore((s) => s.user);
  // Selector de empresa: solo SOPORTE lo ve y lo puede editar — casos de corrección de
  // datos, no un campo normal de alta/edición. El backend refuerza lo mismo del lado
  // servidor (PUT /users/:id/company con @Roles('SOPORTE')), esto no es la única barrera.
  const isSoporte = currentUser?.roleCode === "SOPORTE";

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");
  const [roleCode, setRoleCode] = useState("USER");
  const [companyId, setCompanyId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [executivePin, setExecutivePin] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [negocios, setNegocios] = useState<NegocioOpcion[]>([]);
  const [negocioId, setNegocioId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // El mensaje sale junto al botón y se desplaza a la vista: arriba de la ventana quedaba oculto al estar abajo.
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (error) errorRef.current?.scrollIntoView?.({ block: "nearest" }); }, [error]);

  useEffect(() => {
    if (open) {
      loadRoles();
      if (isSoporte) {
        api.get("/tenants").then((r) => setNegocios(Array.isArray(r.data) ? r.data : [])).catch(() => setNegocios([]));
        // Negocio de partida: el filtro de la pantalla y, si no hay, el del encabezado
        setNegocioId(negocioParaAlta(true, "", negocioFiltro, leerNegocioActivo(localStorage)?.id ?? null));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Sucursales y empresas del negocio elegido (para SOPORTE se piden con ese negocio explícito; para los demás, el servidor usa su sesión)
  useEffect(() => {
    if (!open) return;
    if (isSoporte && !negocioId) { setBranches([]); setCompanies([]); return; }
    loadBranches();
    loadCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, negocioId]);

  useEffect(() => {
    if (user) {
      const nameParts = (user.name || "").split(" ");
      setFirstName(nameParts[0] || "");
      setLastName(nameParts.slice(1).join(" ") || "");
      setEmail(user.email);
      setRoleId(user.roleId || "");
      setRoleCode(user.roleCode || "USER");
      setCompanyId(user.companyId || "");
      setBranchId(user.branchId || "");
      setIsActive(user.isActive);
      setExecutivePin(""); // el PIN guardado nunca vuelve del servidor: vacío = no cambia
      setPassword("");
    } else {
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      setRoleId("");
      setRoleCode("USER");
      setCompanyId("");
      setBranchId("");
      setIsActive(true);
      setExecutivePin("");
    }
  }, [user, open]);

  async function loadRoles() {
    try {
      const response = await api.get("/roles");
      const roleList = Array.isArray(response.data) ? response.data : [];
      setRoles(roleList);
    } catch {
      setRoles([]);
    }
  }

  async function loadBranches() {
    try {
      const response = await api.get("/branches", isSoporte ? { params: { tenantId: negocioId } } : undefined);
      const branchList = Array.isArray(response.data) ? response.data : [];
      setBranches(branchList);
    } catch {
      setBranches([]);
    }
  }

  async function loadCompanies() {
    try {
      const response = await api.get("/companies", isSoporte ? { params: { tenantId: negocioId } } : undefined);
      const companyList = Array.isArray(response.data) ? response.data : [];
      setCompanies(companyList);
    } catch {
      setCompanies([]);
    }
  }

  usePilaEscape(onClose, open);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");

      const fullName = `${firstName} ${lastName}`.trim();

      const faltaNegocio = !user ? errorNegocioFaltante(isSoporte, negocioId) : null;
      if (faltaNegocio) {
        setError(faltaNegocio);
        setLoading(false);
        return;
      }

      const isExecRole = roleCode === "ADMIN" || roleCode === "GERENTE";
      const isCajero = roleCode === "CAJERO";

      // El PIN de POS es literalmente el mismo campo password — POST /pos/cashiers/nip
      // (backend) compara el NIP contra este mismo hash vía bcrypt.compare, no existe una
      // columna separada. Se exige exactamente 4 dígitos numéricos solo para CAJERO, para
      // que no quede un cajero con una contraseña larga que nunca podría teclear en el
      // NIP-pad de 4 dígitos de LoginPage.tsx/POSPage.tsx.
      if (isCajero && password && !/^\d{4}$/.test(password)) {
        setError("El PIN del cajero debe ser de exactamente 4 dígitos numéricos.");
        setLoading(false);
        return;
      }
      if (isCajero && !user && !password) {
        setError("El PIN del cajero es obligatorio (4 dígitos numéricos).");
        setLoading(false);
        return;
      }

      if (isExecRole && executivePin && !/^[0-9]{6,12}$/.test(executivePin)) {
        setError("El PIN ejecutivo debe tener entre 6 y 12 dígitos numéricos.");
        setLoading(false);
        return;
      }

      // Error frecuente: teclear el PIN del supervisor en el campo de contraseña. Ese campo cambia la contraseña de ACCESO; el PIN va en «PIN Ejecutivo».
      if (isExecRole && password && /^[0-9]{6,12}$/.test(password) && !executivePin) {
        setError("Escribiste solo números en la contraseña de acceso. Si querías poner el PIN del supervisor, captúralo en «PIN Ejecutivo» (más abajo). Esta contraseña es para iniciar sesión.");
        setLoading(false);
        return;
      }

      if (user) {
        const payload: Record<string, any> = {
          name: fullName,
          roleId: roleId || undefined,
          roleCode,
          isActive,
          branchId: branchId || undefined,
          ...(isExecRole ? { executivePin: executivePin || undefined } : {}),
        };
        if (password) payload.password = password;
        await api.put(`/users/${user.id}`, payload);

        // Empresa: endpoint separado y SOPORTE-only a propósito (ver users.controller.ts)
        // — solo se llama si de verdad cambió, para no disparar una request extra en el
        // caso común de editar un usuario sin tocar su empresa.
        if (isSoporte && companyId && companyId !== (user.companyId || "")) {
          await api.put(`/users/${user.id}/company`, { companyId });
        }
      } else {
        await api.post("/users", {
          name: fullName,
          email,
          password,
          roleId: roleId || undefined,
          roleCode,
          branchId: branchId || undefined,
          // SOPORTE no pertenece a ningún negocio: el servidor toma el negocio del cuerpo. Los demás roles no lo mandan (manda su sesión).
          ...(isSoporte ? { tenantId: negocioId } : {}),
          // Un ADMIN/GERENTE normal nunca manda esto — el backend ya asigna su propio
          // companyId al usuario nuevo. Solo SOPORTE (sin companyId propio) lo elige
          // explícito acá, para tenants/empresas específicas.
          ...(isSoporte && companyId ? { companyId } : {}),
          ...(isExecRole ? { executivePin: executivePin || undefined } : {}),
        });
      }

      // Siempre se dice qué quedó guardado, con la contraseña o NIP y el PIN por su nombre.
      const hecho = [
        password && user ? (isCajero ? "NIP de acceso guardado." : "Contraseña de acceso guardada.") : "",
        isExecRole && executivePin ? "PIN ejecutivo guardado." : "",
      ].filter(Boolean).join(" ") || (user ? "Cambios guardados." : "Usuario creado.");
      onCreated(isExecRole && !executivePin && !user?.tienePinEjecutivo ? `${hecho} Este usuario sigue SIN PIN de supervisor: todavía no puede autorizar retiros ni depósitos.` : hecho);
      onClose();

      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      setRoleId("");
      setRoleCode("USER");
      setCompanyId("");
      setBranchId("");
      setIsActive(true);
      setExecutivePin("");
    } catch (err: any) {
      const motivo = err.response?.data?.message;
      setError((Array.isArray(motivo) ? motivo.join(". ") : motivo) || (err.response ? "No fue posible guardar el usuario." : "No hubo respuesta del servidor. Revisa tu conexión e inténtalo de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  function handleRoleChange(selectedRoleId: string) {
    setRoleId(selectedRoleId);
    const selectedRole = roles.find((role) => role.id === selectedRoleId);
    setRoleCode(selectedRole?.code || "USER");
  }

  return createPortal(
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header - flex-shrink-0 */}
        <div className="flex-shrink-0 p-6 border-b border-slate-800">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-white">{user ? "Editar Usuario" : "Nuevo Usuario"}</h3>
              <p className="text-sm text-slate-400">
                {user ? "Modifica los datos del usuario" : "Crea un usuario y asigna un rol"}
              </p>
            </div>

            <button
              onClick={onClose}
              className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-700"
            >
              Cerrar
            </button>
          </div>
        </div>

        {/* Body - flex-1 overflow-y-auto */}
        <div className="flex-1 overflow-y-auto p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {isSoporte && !user && (
              <div>
                <label htmlFor="alta-negocio" className="block text-xs text-content-3 mb-1">Negocio</label>
                <select
                  id="alta-negocio"
                  value={negocioId}
                  onChange={(e) => { setNegocioId(e.target.value); setBranchId(""); setCompanyId(""); }}
                  required
                  className="w-full rounded-lg border border-line bg-surface-1 p-3 text-content-1 outline-none focus:border-accent"
                >
                  <option value="">Elegir negocio…</option>
                  {negocios.map((n) => (
                    <option key={n.id} value={n.id}>{etiquetaNegocioOpcion(n)}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Nombre"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
              />
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Apellido"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
              />
            </div>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo electrónico"
              required={!user}
              disabled={!!user}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500 disabled:opacity-50"
            />

            {!user && (
              roleCode === "CAJERO" ? (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">PIN de acceso al POS (4 dígitos)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="1234"
                    required
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
                  />
                  <p className="text-xs text-slate-500 mt-1">Es lo que teclea el cajero en el NIP-pad del POS — no un password separado.</p>
                </div>
              ) : (
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña"
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
                />
              )
            )}

            {user && (
              roleCode === "CAJERO" ? (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Nuevo PIN de POS (4 dígitos — dejar vacío para no cambiar)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="Dejar vacío para mantener el actual"
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Nueva contraseña de acceso (no es el PIN del supervisor; dejar vacío para no cambiar)</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Dejar vacío para mantener el actual"
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
                  />
                </div>
              )
            )}

            <select
              value={roleId}
              onChange={(e) => handleRoleChange(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
            >
              <option value="">Seleccionar rol (opcional)</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name} ({role.code})
                </option>
              ))}
            </select>

            {/* Antes solo aparecía al crear — un CAJERO/GERENTE editado no tenía forma de
                que le asignaran/corrigieran sucursal después de creado. */}
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
            >
              <option value="">Seleccionar sucursal (opcional)</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {etiquetaSucursal(branch, companies)}
                </option>
              ))}
            </select>

            {isSoporte && (
              <div>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
                >
                  <option value="">Seleccionar empresa (SOPORTE)</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.tradeName || company.legalName}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">Solo visible para SOPORTE — reasignar empresa es un caso de corrección, no una edición normal.</p>
              </div>
            )}

            {(roleCode === "ADMIN" || roleCode === "GERENTE") && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">PIN Ejecutivo (6 a 12 dígitos)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label="PIN Ejecutivo"
                  maxLength={12}
                  value={executivePin}
                  onChange={(e) => setExecutivePin(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  placeholder="••••••"
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
                />
                <p className="text-xs text-slate-500 mt-1">{user ? (user.tienePinEjecutivo ? "Este usuario ya tiene un PIN guardado. " : "Este usuario todavía no tiene PIN guardado. ") : ""}Es el PIN con el que autoriza retiros y depósitos de caja y entra a la vista ejecutiva. Debe ser distinto al de otros usuarios; si lo dejas vacío no cambia.</p>
              </div>
            )}

            {user && (
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded"
                />
                Activo
              </label>
            )}

            {error && (
              <div ref={errorRef} role="alert" className="rounded-lg border border-red-700 bg-red-900/30 p-3 text-sm text-red-300">
                No se guardó: {error}
              </div>
            )}

            <button
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 p-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Guardando..." : user ? "Actualizar usuario" : "Guardar usuario"}
            </button>
          </form>
        </div>

        {/* Footer - flex-shrink-0 */}
        <div className="flex-shrink-0 p-4 border-t border-slate-800 text-center text-xs text-slate-500">
          ESC para cerrar
        </div>
      </div>
    </div>,
    document.body,
  );
}
