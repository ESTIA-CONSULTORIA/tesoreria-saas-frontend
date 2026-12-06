import { useEffect, useRef } from 'react';
import type { Motivo } from './temporada';

// Hilo con focos tenues que se curva entre puntos fijos del borde superior y respira muy despacio.
const HILO = '150 160 180'; // gris azulado del hilo, como «R G B»
function guirnalda(ctx: CanvasRenderingContext2D, ancho: number, colores: string[], t: number) {
  const paso = 86, caida = 22;
  ctx.save();
  ctx.strokeStyle = `rgb(${HILO} / 0.35)`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < ancho + paso; x += paso) {
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + paso / 2, caida * 2, x + paso, 0);
  }
  ctx.stroke();
  let n = 0;
  for (let x = 0; x < ancho + paso; x += paso) {
    for (const f of [0.25, 0.5, 0.75]) {
      const u = f, y = 2 * caida * 2 * u * (1 - u) * 0.5 + 0;
      const px = x + paso * u, py = y;
      const brillo = 0.45 + 0.35 * Math.sin(t * 1.4 + n * 1.7);
      const c = colores[n % colores.length];
      const g = ctx.createRadialGradient(px, py + 4, 0, px, py + 4, 14);
      g.addColorStop(0, `rgba(${c.split(' ').join(',')}, ${brillo * 0.55})`);
      g.addColorStop(1, `rgba(${c.split(' ').join(',')}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(px - 14, py - 10, 28, 28);
      ctx.fillStyle = `rgba(${c.split(' ').join(',')}, ${0.55 + brillo * 0.4})`;
      ctx.beginPath(); ctx.ellipse(px, py + 4, 2.2, 3.2, 0, 0, 6.28); ctx.fill();
      n++;
    }
  }
  ctx.restore();
}

// Partículas suaves sobre todo el login. No reciben clics, respetan «reducir movimiento» (entonces no se dibujan) y se pausan con la pestaña oculta.
export default function MotivoTemporada({ motivo }: { motivo: Motivo }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ajustar = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    ajustar();
    window.addEventListener('resize', ajustar);
    const al = (a: number, b: number) => a + Math.random() * (b - a);
    const nueva = (arriba: boolean) => ({
      x: al(0, canvas.width), y: arriba ? (motivo.vy >= 0 ? -10 : canvas.height + 10) : al(0, canvas.height),
      r: al(motivo.tam[0], motivo.tam[1]), v: motivo.vy * al(0.6, 1.4), d: al(-motivo.deriva, motivo.deriva), a: al(0.25, 0.75),
      ang: al(0, 6.28), g: al(-0.02, 0.02), c: motivo.colores[Math.floor(Math.random() * motivo.colores.length)], f: al(0, 6.28),
    });
    const ps = Array.from({ length: motivo.cantidad }, () => nueva(false));
    let id = 0;
    let tiempo = 0;
    const cuadro = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      tiempo += 0.03;
      if (motivo.luces) guirnalda(ctx, canvas.width, motivo.luces, tiempo);
      for (const p of ps) {
        p.y += p.v; p.f += 0.015; p.x += p.d + Math.sin(p.f) * 0.3; p.ang += p.g;
        if (p.y > canvas.height + 12 || p.y < -12 || p.x < -12 || p.x > canvas.width + 12) Object.assign(p, nueva(true));
        ctx.save();
        ctx.globalAlpha = motivo.forma === 'chispa' ? p.a * (0.55 + 0.45 * Math.sin(p.f * 3)) : p.a;
        ctx.fillStyle = `rgb(${p.c})`;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.ang);
        if (motivo.forma === 'petalo') { ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.28); ctx.fill(); }
        else if (motivo.forma === 'copo' && p.r > 3) { ctx.strokeStyle = `rgb(${p.c})`; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; ctx.moveTo(Math.cos(a) * p.r, Math.sin(a) * p.r); ctx.lineTo(-Math.cos(a) * p.r, -Math.sin(a) * p.r); } ctx.stroke(); }
        else if (motivo.forma === 'confeti') ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.28); ctx.fill(); }
        ctx.restore();
      }
      id = requestAnimationFrame(cuadro);
    };
    const visible = () => { cancelAnimationFrame(id); if (!document.hidden) id = requestAnimationFrame(cuadro); };
    document.addEventListener('visibilitychange', visible);
    id = requestAnimationFrame(cuadro);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', ajustar); document.removeEventListener('visibilitychange', visible); };
  }, [motivo]);
  return <canvas ref={ref} aria-hidden="true" className="motivo-temporada" />;
}
