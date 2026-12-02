import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { C } from "./portalPaleta";
import EmployeeLayout from "./EmployeeLayout";
import { employeeApi } from "../../core/api/employeeApi";
import { Aviso, Titulo, Vacio, card, mensajeError } from "./portalUi";

interface Datos { cobradas: number; pagadas: number; porPagar: number; dias: Array<{ fecha: string; propinas: number }>; pagos: Array<{ fecha: string; monto: number; forma: string; motivo: string }>; nota: string }
const dinero = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

// Mis propinas: lo que cobré en mis cuentas (últimos 60 días), lo que la caja ya me pagó y lo que falta. Solo lo propio.
export default function EmployeePropinas() {
  const navigate = useNavigate();
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    employeeApi.get("/hr/portal/propinas")
      .then((r) => setD(r.data))
      .catch((e) => { if (e?.response?.status === 401) navigate("/employee"); else setError(mensajeError(e, "No se pudieron cargar tus propinas.")); });
  }, [navigate]);

  const tarjeta = (titulo: string, valor: number, color?: string) => (
    <div style={{ ...card, flex: 1, minWidth: 130 }}><div style={{ fontSize: "0.74rem", color: C.suave }}>{titulo}</div><div style={{ fontSize: "1.25rem", fontWeight: 600, color: color ?? C.texto }}>{dinero(valor)}</div></div>
  );

  return (
    <EmployeeLayout>
      <Titulo>Mis propinas</Titulo>
      <Aviso texto={error} />
      {!d ? (error ? null : <Vacio texto="Cargando…" />) : (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>{tarjeta("Cobradas", d.cobradas)}{tarjeta("Ya me las pagaron", d.pagadas)}{tarjeta("Por pagar", d.porPagar)}</div>
          <h2 style={{ fontSize: "0.9rem", margin: "6px 0" }}>Pagos recibidos</h2>
          {d.pagos.length === 0 ? <Vacio texto="Todavía no te han pagado propinas." /> : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
              {d.pagos.map((p, i) => <li key={i} style={{ ...card, display: "flex", justifyContent: "space-between", gap: 8 }}><span>{new Date(p.fecha).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })} · {p.forma}</span><strong>{dinero(p.monto)}</strong></li>)}
            </ul>
          )}
          <h2 style={{ fontSize: "0.9rem", margin: "12px 0 6px" }}>Propinas por día</h2>
          {d.dias.length === 0 ? <Vacio texto="No hay propinas en tus cuentas de los últimos 60 días." /> : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
              {d.dias.map((x) => <li key={x.fecha} style={{ ...card, display: "flex", justifyContent: "space-between" }}><span>{new Date(`${x.fecha}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" })}</span><strong>{dinero(x.propinas)}</strong></li>)}
            </ul>
          )}
          <p style={{ fontSize: "0.74rem", color: C.suave, marginTop: 10 }}>{d.nota}</p>
        </>
      )}
    </EmployeeLayout>
  );
}
