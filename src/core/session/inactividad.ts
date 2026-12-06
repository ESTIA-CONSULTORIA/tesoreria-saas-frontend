import { useCallback, useEffect, useRef, useState } from 'react'

/** Minutos sin tocar la pantalla antes de cerrar la sesión (también cuenta el tiempo con la pestaña cerrada). */
export const MINUTOS_INACTIVIDAD = 30
/** Segundos de aviso antes de cerrar, para poder seguir trabajando. */
export const SEGUNDOS_AVISO = 60
const CLAVE = 'estia_ultima_actividad'
export const CLAVE_CERRADA = 'estia_cerrada_por_inactividad'

const ahora = () => Date.now()
const leer = (): number => { try { return Number(localStorage.getItem(CLAVE)) || 0 } catch { return 0 } }
const marcar = () => { try { localStorage.setItem(CLAVE, String(ahora())) } catch { /* sin almacenamiento: no se puede medir */ } }

/** Segundos que faltan para cerrar (puro, con spec). Sin marca previa no hay nada que vencer. */
export function segundosRestantes(ultima: number, actual: number, minutos = MINUTOS_INACTIVIDAD): number {
  if (!ultima) return minutos * 60
  return Math.max(0, Math.ceil((ultima + minutos * 60_000 - actual) / 1000))
}

/**
 * Cierra la sesión tras un rato sin actividad. La marca vive en localStorage: sirve entre pestañas y también si el equipo estuvo
 * apagado o la pestaña cerrada horas o días. Devuelve los segundos que quedan solo cuando falta poco (para avisar), o null.
 */
export function useInactividad(activo: boolean, alExpirar: () => void | Promise<void>) {
  const [aviso, setAviso] = useState<number | null>(null)
  const expirar = useRef(alExpirar)
  useEffect(() => { expirar.current = alExpirar })

  const seguir = useCallback(() => { marcar(); setAviso(null) }, [])

  useEffect(() => {
    if (!activo) return
    // Sesión recién abierta: si la marca es vieja (días sin entrar), se cierra; si no, se empieza a contar desde ahora.
    if (leer() && segundosRestantes(leer(), ahora()) === 0) { try { localStorage.setItem(CLAVE_CERRADA, '1') } catch { /* nada */ } void expirar.current(); return }
    marcar()
    let ultimoRegistro = ahora()
    const actividad = () => { const t = ahora(); if (t - ultimoRegistro > 5000) { ultimoRegistro = t; marcar() } }
    const revisar = () => {
      const faltan = segundosRestantes(leer(), ahora())
      if (faltan === 0) { try { localStorage.setItem(CLAVE_CERRADA, '1') } catch { /* nada */ } void expirar.current(); return }
      setAviso(faltan <= SEGUNDOS_AVISO ? faltan : null)
    }
    const eventos = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'] as const
    // Con el aviso a la vista, solo el botón cuenta como actividad: mover el ratón no debe esconder el aviso.
    const alActividad = () => { if (segundosRestantes(leer(), ahora()) > SEGUNDOS_AVISO) actividad() }
    eventos.forEach(e => window.addEventListener(e, alActividad, { passive: true }))
    const id = window.setInterval(revisar, 1000)
    const alVolver = () => { if (!document.hidden) revisar() }
    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('focus', alVolver)
    return () => {
      eventos.forEach(e => window.removeEventListener(e, alActividad))
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('focus', alVolver)
    }
  }, [activo])

  return { aviso: activo ? aviso : null, seguir }
}

/** ¿La última salida fue por inactividad? Se consulta una vez (en el login) y se borra. */
export function salioPorInactividad(): boolean {
  try { const v = localStorage.getItem(CLAVE_CERRADA) === '1'; localStorage.removeItem(CLAVE_CERRADA); return v } catch { return false }
}
