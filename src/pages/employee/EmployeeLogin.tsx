import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { LogoNegocio, PieEstia } from "../../core/branding/LogoNegocio";
import { useLogoNegocio } from "../../core/branding/useLogos";
import { employeeApi } from "../../core/api/employeeApi";

export default function EmployeeLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Con ?tenant= (nombre corto o id) la entrada del portal muestra el logo de esa empresa.
  const [params] = useSearchParams();
  const enlace = params.get("tenant") || "";
  const esId = /^[0-9a-f-]{36}$/i.test(enlace);
  const [resuelto, setResuelto] = useState("");
  useEffect(() => {
    if (!enlace || esId) return;
    employeeApi.get(`/tenants/resolve/${encodeURIComponent(enlace)}`).then((r) => setResuelto(r.data?.id || "")).catch(() => {});
  }, [enlace, esId]);
  const negocio = esId ? enlace : resuelto;
  const conLogoCliente = !!useLogoNegocio(negocio)?.logo;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await employeeApi.post("/auth/portal-login", { email, password });
      // Desde la migración a cookies httpOnly, /auth/portal-login ya no manda
      // access_token en el body (lo pone directo como cookie, mismo mecanismo que el
      // login del ERP normal) — un 200 acá ya significa sesión creada. `user` solo se
      // guarda para que la UI tenga algo que mostrar, no para autenticar nada.
      const { user } = res.data;
      sessionStorage.setItem("employee_user", JSON.stringify(user));
      navigate("/employee/home");
    } catch (e: any) {
      setError(e?.response?.data?.message || "Credenciales incorrectas");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "linear-gradient(160deg, #0A0A0A 0%, #111111 50%, #0D0D0D 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        overflowY: "auto",
        padding: "16px 24px",
        fontFamily: "'Montserrat', 'Inter', system-ui, sans-serif",
      }}
    >
      {/* Centrado que, si no cabe (teléfono acostado), deja desplazar en vez de cortar arriba. */}
      <div style={{ margin: "auto 0", width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
      {conLogoCliente ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 16 }}>
          <LogoNegocio tenantId={negocio} alto={72} anchoMax={260} respaldo={null} />
          <p className="powered">Powered by ESTIA</p>
        </div>
      ) : (
        <img src="/logo-estia-erp.png" alt="ESTIA ERP" style={{ width: 200, height: "auto", marginBottom: 12, mixBlendMode: "screen" }} />
      )}

      <div style={{ width: "100%", maxWidth: 360 }}>
        <h1
          style={{
            color: "#F5F5F5",
            fontSize: "1.5rem",
            fontWeight: 600,
            marginBottom: 6,
            textAlign: "center",
          }}
        >
          Portal del Empleado
        </h1>
        <p
          style={{
            color: "#9A9A9A",
            fontSize: "0.8rem",
            textAlign: "center",
            marginBottom: 24,
            letterSpacing: "0.05em",
          }}
        >
          Accede con tus credenciales
        </p>

        <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.75rem",
                color: "#9A9A9A",
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              Correo electrónico
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              style={{
                width: "100%",
                background: "#0E0E0E",
                border: "1px solid #222222",
                borderRadius: 10,
                padding: "13px 16px",
                color: "#F5F5F5",
                fontSize: "1rem",
                fontFamily: "inherit",
                outline: "none",
                boxSizing: "border-box",
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#383838")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "#222222")}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.75rem",
                color: "#9A9A9A",
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              style={{
                width: "100%",
                background: "#0E0E0E",
                border: "1px solid #222222",
                borderRadius: 10,
                padding: "13px 16px",
                color: "#F5F5F5",
                fontSize: "1rem",
                fontFamily: "inherit",
                outline: "none",
                boxSizing: "border-box",
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#383838")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "#222222")}
            />
          </div>

          {error && (
            <div
              style={{
                background: "#1A0808",
                border: "1px solid #3A1515",
                borderRadius: 8,
                padding: "10px 14px",
                color: "#EF4444",
                fontSize: "0.8rem",
                lineHeight: 1.4,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "14px",
              background: loading ? "#1A1A1A" : "#F5F5F5",
              color: loading ? "#505050" : "#0A0A0A",
              border: "none",
              borderRadius: 10,
              fontSize: "0.9rem",
              fontWeight: 600,
              cursor: loading ? "not-allowed" : "pointer",
              marginTop: 4,
              letterSpacing: "0.05em",
              transition: "background 0.15s, color 0.15s",
            }}
          >
            {loading ? "Verificando..." : "Entrar"}
          </button>
        </form>
      </div>
      </div>
    </div>
  );
}
