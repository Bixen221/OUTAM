// Génère une image PNG (ticket de commande ou carte du menu) côté navigateur,
// sans dépendance : tout est dessiné sur un <canvas>.

export type ImgRow = { left: string; right: string; old?: string; tag?: string };
export type ImgSection = { title?: string; rows: ImgRow[] };

type Opts = {
  title: string;
  subtitle?: string;
  badge?: string;
  sections: ImgSection[];
  totalLabel?: string;
  totalValue?: string;
  footer?: string;
  color?: string;
};

const W = 1080;
const PAD = 72;
const FONT = "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

function textOn(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5 ? '#0A0A0A' : '#FFFFFF';
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

export function renderListImage(o: Opts): HTMLCanvasElement {
  const color = /^#[0-9a-f]{6}$/i.test(o.color || '') ? (o.color as string) : '#E0CD57';
  const onColor = textOn(color);
  const HEAD = (o.subtitle ? 260 : 210) + (o.badge ? 40 : 0);
  const ROW = 84;
  const SEC = 96;
  let h = HEAD + 40;
  o.sections.forEach(s => { if (s.title) h += SEC; h += s.rows.length * ROW; });
  if (o.totalValue) h += 150;
  h += 120;
  // Les navigateurs mobiles limitent la taille des canvas : on réduit l'échelle si besoin.
  const scale = Math.min(1, 12000 / h);

  const c = document.createElement('canvas');
  c.width = Math.round(W * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, h);

  // En-tête
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, HEAD);
  ctx.fillStyle = onColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(fit(ctx, o.title, W - PAD * 2), W / 2, 120);
  if (o.subtitle) {
    ctx.globalAlpha = 0.8;
    ctx.font = `500 32px ${FONT}`;
    ctx.fillText(fit(ctx, o.subtitle, W - PAD * 2), W / 2, 180);
    ctx.globalAlpha = 1;
  }
  if (o.badge) {
    ctx.font = `700 30px ${FONT}`;
    const bw = ctx.measureText(o.badge).width + 48;
    const by = HEAD - 56;
    ctx.fillStyle = '#0A0A0A';
    roundRect(ctx, W / 2 - bw / 2, by - 30, bw, 60, 30);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.badge, W / 2, by);
    ctx.textBaseline = 'alphabetic';
  }

  let y = HEAD + 40;
  o.sections.forEach(s => {
    if (s.title) {
      y += 30;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1A1917';
      ctx.font = `800 40px ${FONT}`;
      ctx.fillText(fit(ctx, s.title, W - PAD * 2), PAD, y + 36);
      ctx.fillStyle = color;
      ctx.fillRect(PAD, y + 56, 64, 6);
      y += SEC - 30;
    }
    s.rows.forEach((r, i) => {
      if (i % 2 === 1) { ctx.fillStyle = '#F7F7F5'; ctx.fillRect(PAD - 24, y, W - (PAD - 24) * 2, ROW); }
      const mid = y + ROW / 2 + 12;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1A1917';
      ctx.font = `700 34px ${FONT}`;
      ctx.fillText(r.right, W - PAD, mid);
      let rightW = ctx.measureText(r.right).width + 24;
      if (r.old) {
        ctx.font = `400 28px ${FONT}`;
        ctx.fillStyle = '#9CA3AF';
        const ow = ctx.measureText(r.old).width;
        const ox = W - PAD - rightW;
        ctx.fillText(r.old, ox, mid);
        ctx.fillRect(ox - ow, mid - 10, ow, 3);
        rightW += ow + 20;
      }
      ctx.textAlign = 'left';
      let x = PAD;
      if (r.tag) {
        ctx.font = `800 24px ${FONT}`;
        const tw = ctx.measureText(r.tag).width + 24;
        ctx.fillStyle = '#E11D48';
        roundRect(ctx, x, mid - 32, tw, 40, 10);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(r.tag, x + 12, mid - 3);
        x += tw + 14;
      }
      ctx.fillStyle = '#1A1917';
      ctx.font = `500 34px ${FONT}`;
      ctx.fillText(fit(ctx, r.left, W - PAD - rightW - x), x, mid);
      y += ROW;
    });
  });

  if (o.totalValue) {
    y += 30;
    ctx.fillStyle = '#1A1917';
    ctx.fillRect(PAD, y, W - PAD * 2, 3);
    y += 90;
    ctx.textAlign = 'left';
    ctx.font = `800 48px ${FONT}`;
    ctx.fillText(o.totalLabel || 'Total', PAD, y);
    ctx.textAlign = 'right';
    ctx.fillText(o.totalValue, W - PAD, y);
    y += 30;
  }

  if (o.footer) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9CA3AF';
    ctx.font = `400 26px ${FONT}`;
    ctx.fillText(o.footer, W / 2, h - 50);
  }
  return c;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function downloadCanvas(c: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise(resolve => {
    c.toBlob(blob => {
      if (!blob) { resolve(); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve();
    }, 'image/png');
  });
}

export function openWhatsApp(text: string) {
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
}
