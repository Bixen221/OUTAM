'use client';
import { useEffect, useRef, useState } from 'react';

/** Cadre de signature au doigt (paraphe). Renvoie une image PNG en data URL, ou null si vide. */
export default function SignaturePad({ onChange, clearLabel, hint }: { onChange: (dataUrl: string | null) => void; clearLabel: string; hint: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = ref.current!;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth, h = c.clientHeight;
    c.width = w * ratio; c.height = h * ratio;
    const ctx = c.getContext('2d')!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#12110F';
  }, []);

  const pos = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  function down(e: React.PointerEvent) {
    e.preventDefault();
    ref.current!.setPointerCapture(e.pointerId);
    drawing.current = true; last.current = pos(e);
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current || !last.current) return;
    const p = pos(e); const ctx = ref.current!.getContext('2d')!;
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
    if (empty) setEmpty(false);
  }
  function up() {
    if (!drawing.current) return;
    drawing.current = false; last.current = null;
    if (!empty) onChange(exportPng());
  }
  function exportPng() {
    // Image réduite et sur fond blanc pour un stockage léger
    const c = ref.current!; const out = document.createElement('canvas');
    out.width = Math.min(600, c.width); out.height = Math.round(out.width * c.height / c.width);
    const ctx = out.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(c, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
  function clear() {
    const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    setEmpty(true); onChange(null);
  }

  return (
    <div>
      <div className="relative rounded-xl border-2 border-dashed border-ink-200 bg-white">
        <canvas ref={ref} className="w-full h-36 touch-none block rounded-xl" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} aria-label={hint} />
        {empty && <span className="absolute inset-0 flex items-center justify-center text-sm text-ink-300 pointer-events-none">{hint}</span>}
      </div>
      <button type="button" onClick={clear} className="text-xs font-semibold text-ink-500 mt-1.5 hover:text-ink-900">{clearLabel}</button>
    </div>
  );
}
