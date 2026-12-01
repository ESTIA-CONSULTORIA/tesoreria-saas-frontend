import { useState } from "react";
import { api } from "../../core/api/api";
import { useAuthStore } from "../../core/store/useAuthStore";
import { ModalPOS } from "../../core/components/ModalPOS";
import { ModalFooter } from "../../core/components/ModalFooter";
import { Boton } from "../../core/components/Boton";
import { AlertaModal } from "../../core/components/AlertaModal";
import { ChatCorte } from "./cortes/ChatCorte";

interface Props {
  turnoId: string;
  folio?: string | null;
  onClose: () => void;
  onApproved?: () => void;
  onRejected?: () => void;
}

/** Chat del turno desde el POS. La cajera escribe y adjunta; ADMIN, GERENTE y SOPORTE además dan visto bueno o piden corrección. */
export default function PosChatPanel({ turnoId, folio, onClose, onApproved, onRejected }: Props) {
  const rol = useAuthStore((s) => s.user?.roleCode);
  const supervisor = rol === "ADMIN" || rol === "GERENTE" || rol === "SOPORTE";
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function resolver(ruta: "approve" | "reject") {
    if (ruta === "reject" && comentario.trim().length < 3) { setError("Escribe el motivo de la corrección."); return; }
    setEnviando(true);
    setError("");
    try {
      await api.put(`/pos-chat/${turnoId}/${ruta}`, { comment: comentario.trim() || undefined });
      setComentario("");
      (ruta === "approve" ? onApproved : onRejected)?.();
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "No se pudo guardar. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <ModalPOS
      size="md"
      title={`Chat del turno ${folio ?? ""}`}
      subtitle="Queda como evidencia: no se edita ni se borra"
      onClose={onClose}
      enterModo="siguiente"
      footer={<ModalFooter principal={<Boton variante="secundario" onClick={onClose}>Cerrar chat</Boton>} />}
    >
      {error ? <AlertaModal className="mb-3">{error}</AlertaModal> : null}
      <ChatCorte turnoId={turnoId} alto={320} />
      {supervisor ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t !border-line pt-3">
          <input value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Comentario del supervisor" placeholder="Comentario (obligatorio para pedir corrección)"
            className="min-w-0 flex-1 rounded border !border-line !bg-nav px-2 py-1.5 text-xs !text-content-1" />
          <Boton variante="exito" tamano="sm" confirma={false} cargando={enviando} onClick={() => void resolver("approve")}>Aprobar</Boton>
          <Boton variante="peligro" tamano="sm" confirma={false} cargando={enviando} onClick={() => void resolver("reject")}>Pedir corrección</Boton>
        </div>
      ) : null}
    </ModalPOS>
  );
}
