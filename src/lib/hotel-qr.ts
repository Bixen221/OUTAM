// Affiche du QR code des chambres : le visuel que l'hôtel imprime et pose dans la chambre.
import { PATHS } from '@/components/Icon';

const INK = '#12110F';
const GOLD = '#E0CD57';
const GREY = '#615C51';
/** Le dessin est posé sur 1050 x 1480 unités : 10 unités par millimètre en A6. */
const W = 1050, H = 1480;
/** Marge blanche autour du code, en modules : minimum demandé par la norme QR. */
const QUIET = 4;
const DISPLAY = 'Montserrat, Arial, sans-serif';
const TEXT = 'Inter, Arial, sans-serif';

export type RoomPoster = {
  hotelName: string;
  /** Numéro de chambre. Absent : QR code unique de l'hôtel. */
  room?: string;
  url: string;
  features: PosterFeature[];
};
export type PosterFeature = { icon: string; fr: string; en: string };

/** Ce que le client trouve vraiment après le scan : on n'annonce que les rubriques remplies par l'hôtel. */
export function posterFeatures(hotel: any, items: any[]): PosterFeature[] {
  const active = items.filter(i => i.active);
  const free: string[] = hotel?.free_kinds || [];
  const has = (...kinds: string[]) => active.some(i => kinds.includes(i.kind)) || kinds.some(k => free.includes(k));
  const out: PosterFeature[] = [];
  if (has('request')) out.push({ icon: 'bell', fr: 'Vos demandes', en: 'Your requests' });
  if (has('meal', 'drink', 'food')) out.push({ icon: 'utensils', fr: 'Repas et boissons', en: 'Food and drinks' });
  else if (has('service')) out.push({ icon: 'tag', fr: 'Services', en: 'Services' });
  if ((hotel?.guide || []).some((s: any) => (s.body || s.body_en || '').trim())) out.push({ icon: 'book', fr: 'Infos de l’hôtel', en: 'Hotel guide' });
  return out;
}

/** Texte centré sur une seule ligne : taille réduite si besoin, puis coupé. */
function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, o: { size: number; min?: number; weight?: number; font?: string; color: string; max: number }) {
  const setFont = (size: number) => { ctx.font = (o.weight || 400) + ' ' + size + 'px ' + (o.font || TEXT); };
  let size = o.size, t = text;
  setFont(size);
  while (size > (o.min || o.size) && ctx.measureText(t).width > o.max) setFont(size -= 2);
  if (ctx.measureText(t).width > o.max) {
    while (t.length > 1 && ctx.measureText(t + '…').width > o.max) t = t.slice(0, -1);
    t = t.trimEnd() + '…';
  }
  ctx.fillStyle = o.color;
  ctx.fillText(t, x, y);
}

function icon(ctx: CanvasRenderingContext2D, name: string, cx: number, cy: number, size: number) {
  const k = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2); ctx.scale(k, k);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  (PATHS[name] || '').replace(/<path d="([^"]+)"/g, (m, d) => { ctx.stroke(new Path2D(d)); return m; });
  ctx.restore();
}

/** Dessine l'affiche. `scale` : 2 pour l'image à télécharger (2100 px de large), 1,2 pour la planche PDF. */
export async function drawRoomPoster(p: RoomPoster, scale = 2): Promise<HTMLCanvasElement> {
  const QRCode = (await import('qrcode')).default;
  const { modules } = QRCode.create(p.url, { errorCorrectionLevel: 'M' });
  // Polices du site ; hors connexion, Arial prend le relais.
  try { await Promise.all(['800 40px Montserrat', '700 40px Montserrat', '400 30px Inter', '600 30px Inter'].map(f => document.fonts.load(f))); } catch { /* Arial */ }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  const cx = W / 2;

  // Fond blanc (peu d'encre, code bien lisible), en-tête noir
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, 372);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 372, W, 10);

  line(ctx, p.hotelName.trim(), cx, 104, { size: 50, min: 34, weight: 700, font: DISPLAY, color: GOLD, max: W - 140 });
  if (p.room) {
    line(ctx, 'Chambre · Room', cx, 166, { size: 34, color: '#FFFFFF', max: W - 140 });
    line(ctx, p.room, cx, 322, { size: 170, min: 60, weight: 800, font: DISPLAY, color: '#FFFFFF', max: W - 140 });
  } else {
    line(ctx, 'Bienvenue', cx, 242, { size: 118, weight: 800, font: DISPLAY, color: '#FFFFFF', max: W - 140 });
    line(ctx, 'Welcome', cx, 314, { size: 46, color: '#FFFFFF', max: W - 140 });
  }

  // La mention pour le client
  line(ctx, 'Besoin de quelque chose ?', cx, 474, { size: 60, weight: 800, font: DISPLAY, color: INK, max: W - 120 });
  line(ctx, 'Need anything?', cx, 526, { size: 38, color: GREY, max: W - 120 });

  // Le code, module par module sur des pixels entiers pour des bords nets, entre quatre coins dorés
  const qS = 560, qX = (W - qS) / 2, qY = 556, arm = 74;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [x, y, dx, dy] of [[qX, qY, 1, 1], [qX + qS, qY, -1, 1], [qX, qY + qS, 1, -1], [qX + qS, qY + qS, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + arm * dx, y); ctx.arcTo(x, y, x, y + arm * dy, 26); ctx.lineTo(x, y + arm * dy); ctx.stroke();
  }
  const n = modules.size;
  const px = Math.floor((qS * scale) / (n + QUIET * 2));
  const offset = (qS * scale - px * n) / 2;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, Math.round(qX * scale + offset), Math.round(qY * scale + offset));
  ctx.fillStyle = INK;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (modules.get(r, c)) ctx.fillRect(c * px, r * px, px, px);
  ctx.restore();

  line(ctx, 'Scannez avec l’appareil photo de votre téléphone', cx, 1172, { size: 35, weight: 600, color: INK, max: W - 90 });
  line(ctx, 'Scan with your phone camera', cx, 1214, { size: 30, color: GREY, max: W - 90 });

  // Ce que le client trouve après le scan
  const col = 316, x0 = cx - (col * (p.features.length - 1)) / 2;
  p.features.forEach((f, i) => {
    const x = x0 + i * col;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, 1284, 38, 0, Math.PI * 2); ctx.fill();
    icon(ctx, f.icon, x, 1284, 40);
    line(ctx, f.fr, x, 1360, { size: 31, min: 26, weight: 600, color: INK, max: col - 16 });
    line(ctx, f.en, x, 1394, { size: 26, color: GREY, max: col - 16 });
  });

  const foot = p.room ? 'Sans application ni compte · No app, no account' : 'Votre numéro de chambre vous sera demandé · Have your room number ready';
  line(ctx, foot, cx, 1448, { size: 26, min: 22, color: GREY, max: W - 80 });
  return canvas;
}
