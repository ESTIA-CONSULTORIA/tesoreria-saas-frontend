import { Boton } from '../components/Boton';
import { Modal } from '../components/Modal';
import { ModalFooter } from '../components/ModalFooter';
import { useAuthStore } from '../store/useAuthStore';
import { useInactividad } from './inactividad';

// Cierra la sesión del ERP y del POS tras 30 min sin actividad (o con la pestaña cerrada ese tiempo). Un minuto antes avisa.
// Sin esto la cookie de sesión se renueva sola y la pantalla queda abierta indefinidamente.
async function cerrarPorInactividad() {
  try { sessionStorage.setItem('session_expired_message', 'Tu sesión se cerró por inactividad. Entra de nuevo para continuar.'); } catch { /* nada */ }
  await useAuthStore.getState().logout();
}

export default function ControlInactividad() {
  const { aviso, seguir } = useInactividad(true, cerrarPorInactividad);
  if (aviso === null) return null;
  return (
    <Modal
      title="¿Sigues ahí?"
      subtitle="Por seguridad, la sesión se cierra sola si no hay actividad."
      size="sm"
      onClose={seguir}
      footer={<ModalFooter principal={<Boton confirma onClick={seguir}>Seguir trabajando</Boton>} />}
    >
      <p className="text-sm !text-content-2">La sesión se cerrará en {aviso} {aviso === 1 ? 'segundo' : 'segundos'}.</p>
    </Modal>
  );
}
