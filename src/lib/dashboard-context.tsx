'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { isSubscribed, subscriptionVisible } from '@/lib/plans';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { createRestaurant, PendingRestaurant } from '@/lib/restaurant-signup';

/**
 * Données du restaurant chargées UNE seule fois pour tout l'espace restaurateur.
 * Les onglets lisent ce contexte : changer d'onglet ne relance ni la vérification
 * de connexion ni les requêtes, d'où des transitions instantanées.
 * reload() rafraîchit en arrière-plan après chaque modification.
 */
type DashboardData = {
  restaurant: any;
  setRestaurant: (fn: any) => void;
  categories: any[];
  dishes: any[];
  trashedCats: any[];
  trashedDishes: any[];
  dailySpecials: any[];
  scansCount: number;
  scansToday: number;
  earnings: any;
  qrUrl: string;
  isAdmin: boolean;
  loading: boolean;
  reload: () => Promise<void>;
  logout: () => Promise<void>;
  /** Abonnement « sans pub » en cours (tout le reste est gratuit pour tous). */
  isSubscribed: boolean;
  /** Offre d'abonnement affichée (après la 1re année ou si déjà abonné). */
  showSubscription: boolean;
};

const Ctx = createContext<DashboardData | null>(null);

export function useDashboard() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDashboard doit être utilisé dans le tableau de bord');
  return c;
}

export function DashboardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [restaurant, setRestaurant] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [dishes, setDishes] = useState<any[]>([]);
  const [trashedCats, setTrashedCats] = useState<any[]>([]);
  const [trashedDishes, setTrashedDishes] = useState<any[]>([]);
  const [dailySpecials, setDailySpecials] = useState<any[]>([]);
  const [scansCount, setScansCount] = useState(0);
  const [scansToday, setScansToday] = useState(0);
  const [earnings, setEarnings] = useState<any>(null);
  const [qrUrl, setQrUrl] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const restoRef = useRef<any>(null);
  const leaving = useRef(false);

  const reload = useCallback(async () => {
    let resto = restoRef.current;
    if (!resto) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/auth/login'); return; }
      const [{ data }, { data: admin }] = await Promise.all([
        supabase.from('restaurants').select('*').eq('owner_id', user.id).single(),
        supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle(),
      ]);
      setIsAdmin(!!admin);
      let resto0 = data;
      // Compte qui vient de confirmer son email : on crée le restaurant saisi à l'inscription
      const pending = user.user_metadata?.pending_restaurant as PendingRestaurant | undefined;
      if (!resto0 && pending?.name) {
        const err = await createRestaurant(user.id, pending);
        if (!err) {
          await supabase.auth.updateUser({ data: { pending_restaurant: null } }).catch(() => {});
          const { data: created } = await supabase.from('restaurants').select('*').eq('owner_id', user.id).single();
          resto0 = created;
        }
      }
      // Un super admin sans restaurant va directement sur son espace
      if (!resto0) {
        if (admin) { router.replace('/admin'); return; }
        // Compte hôtel (OUTAM Hôtels) : son espace est /hotel
        const { data: hotel } = await supabase.from('hotels').select('id').eq('owner_id', user.id).maybeSingle();
        // Compte créé depuis l'inscription hôtel mais email confirmé ensuite : on termine la création
        router.replace(hotel ? '/hotel' : user.user_metadata?.outam_space === 'hotel' ? '/hotel/inscription' : '/auth/signup'); return;
      }
      resto = resto0;
    } else {
      const { data } = await supabase.from('restaurants').select('*').eq('id', resto.id).single();
      if (data) resto = data;
    }
    restoRef.current = resto;
    setRestaurant(resto);

    const today = new Date().toISOString().split('T')[0];
    const currentMonth = new Date().toISOString().slice(0, 7);
    // Requêtes lancées en parallèle (avant : les unes après les autres)
    const [cats, d, tCats, tDishes, specials, total, todayCount, earn] = await Promise.all([
      supabase.from('categories').select('*').eq('restaurant_id', resto.id).is('deleted_at', null).order('sort_order'),
      supabase.from('dishes').select('*').eq('restaurant_id', resto.id).is('deleted_at', null).order('sort_order'),
      supabase.from('categories').select('*').eq('restaurant_id', resto.id).not('deleted_at', 'is', null),
      supabase.from('dishes').select('*').eq('restaurant_id', resto.id).not('deleted_at', 'is', null),
      supabase.from('daily_specials').select('*').eq('restaurant_id', resto.id).gte('valid_date', today).order('created_at', { ascending: false }),
      supabase.from('menu_scans').select('*', { count: 'exact', head: true }).eq('restaurant_id', resto.id),
      supabase.from('menu_scans').select('*', { count: 'exact', head: true }).eq('restaurant_id', resto.id).gte('scanned_at', today),
      resto.plan === 'premium'
        ? supabase.from('restaurant_earnings').select('*').eq('restaurant_id', resto.id).eq('month', currentMonth).single()
        : Promise.resolve({ data: null }),
    ]);
    setCategories(cats.data || []);
    setDishes(d.data || []);
    setTrashedCats(tCats.data || []);
    setTrashedDishes(tDishes.data || []);
    setDailySpecials(specials.data || []);
    setScansCount((total as any).count || 0);
    setScansToday((todayCount as any).count || 0);
    setEarnings((earn as any).data || null);
    setLoading(false);
  }, [router]);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !leaving.current) router.replace('/auth/login');
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  // QR code : régénéré seulement quand les infos imprimées dessus changent
  useEffect(() => {
    if (restaurant?.slug) generateQR(restaurant).then(setQrUrl).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurant?.slug, restaurant?.name, restaurant?.logo_url]);

  const setRestaurantSafe = useCallback((fn: any) => {
    setRestaurant((prev: any) => {
      const next = typeof fn === 'function' ? fn(prev) : fn;
      restoRef.current = next;
      return next;
    });
  }, []);

  async function logout() { leaving.current = true; await supabase.auth.signOut(); router.push('/'); }

  return (
    <Ctx.Provider value={{
      restaurant, setRestaurant: setRestaurantSafe, categories, dishes, trashedCats, trashedDishes, dailySpecials,
      scansCount, scansToday, earnings, qrUrl, isAdmin, loading, reload, logout, isSubscribed: isSubscribed(restaurant), showSubscription: subscriptionVisible(restaurant),
    }}>
      {children}
    </Ctx.Provider>
  );
}

/**
 * Affiche du QR code : un seul modèle OUTAM (noir et doré), identique pour tous les restaurants.
 * Seuls le logo et le nom du restaurant changent. Le restaurant ne choisit ni couleur ni mise en page :
 * le rendu reste celui des kits imprimés fournis par OUTAM.
 */
const QR_INK = '#0A0A0A';
const QR_GOLD = '#E0CD57';
/** Le dessin est posé sur 600 unités de large, puis exporté 4 fois plus grand (2400 px) pour l'impression. */
const QR_SCALE = 4;
/** Marge blanche autour du code, en modules : minimum demandé par la norme QR. */
const QR_QUIET = 4;

function loadImage(src: string, cors = false): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Coupe le nom en 2 lignes au plus, en réduisant la taille si besoin. */
function fitName(ctx: CanvasRenderingContext2D, name: string, maxW: number): { lines: string[]; size: number } {
  for (const size of [34, 30, 26, 22]) {
    ctx.font = 'bold ' + size + 'px Arial, sans-serif';
    if (ctx.measureText(name).width <= maxW) return { lines: [name], size };
    const words = name.split(/\s+/);
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width <= maxW || !cur) cur = test;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (lines.length <= 2 && lines.every(l => ctx.measureText(l).width <= maxW)) return { lines, size };
  }
  ctx.font = 'bold 22px Arial, sans-serif';
  let cut = name;
  while (cut.length > 1 && ctx.measureText(cut + '…').width > maxW) cut = cut.slice(0, -1);
  return { lines: [cut + '…'], size: 22 };
}

async function generateQR(resto: any): Promise<string> {
  const QRCode = (await import('qrcode')).default;
  const menuUrl = window.location.origin + '/menu/' + resto.slug;
  const { modules } = QRCode.create(menuUrl, { errorCorrectionLevel: 'Q' });

  // Hauteur ajustée à la longueur du nom (1 ou 2 lignes)
  const W = 600;
  const measure = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  const { lines, size } = fitName(measure, resto?.name || 'Restaurant', W - 100);
  const qS = 420, qX = (W - qS) / 2;
  const qY = 180 + lines.length * (size + 6) + 24;
  const H = qY + qS + 110;
  const canvas = document.createElement('canvas');
  canvas.width = W * QR_SCALE; canvas.height = H * QR_SCALE;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.scale(QR_SCALE, QR_SCALE);
  ctx.textAlign = 'center';

  // Fond noir, filet doré
  ctx.fillStyle = QR_INK;
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 28); ctx.fill();
  ctx.strokeStyle = QR_GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 20); ctx.stroke();

  // Logo du restaurant (ou initiale) en haut
  const restoLogo = resto?.logo_url ? await loadImage(resto.logo_url, true) : null;
  const cx = W / 2, lR = 44, lCy = 92;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(cx, lCy, lR + 4, 0, Math.PI * 2); ctx.fill();
  if (restoLogo) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, lCy, lR, 0, Math.PI * 2); ctx.clip();
    const s = Math.max((lR * 2) / restoLogo.width, (lR * 2) / restoLogo.height);
    const w = restoLogo.width * s, h = restoLogo.height * s;
    ctx.drawImage(restoLogo, cx - w / 2, lCy - h / 2, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = QR_INK; ctx.font = 'bold 40px Arial, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText((resto?.name || 'R').trim()[0]?.toUpperCase() || 'R', cx, lCy + 2);
    ctx.textBaseline = 'alphabetic';
  }

  // Nom du restaurant
  ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold ' + size + 'px Arial, sans-serif';
  let y = 180;
  for (const l of lines) { ctx.fillText(l, cx, y); y += size + 6; }

  // Consigne
  ctx.fillStyle = QR_GOLD; ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('SCANNEZ POUR VOIR LE MENU', cx, y + 10);

  // Carte blanche du QR
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.roundRect(qX, qY, qS, qS, 18); ctx.fill();

  // Code dessiné module par module, sur des pixels entiers pour des bords nets, sans logo par-dessus
  const n = modules.size;
  const px = Math.floor((qS * QR_SCALE) / (n + QR_QUIET * 2));
  const offset = Math.floor((qS * QR_SCALE - px * n) / 2);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, qX * QR_SCALE + offset, qY * QR_SCALE + offset);
  ctx.fillStyle = QR_INK;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (modules.get(row, col)) ctx.fillRect(col * px, row * px, px, px);
    }
  }
  ctx.restore();

  // Pied : marque OUTAM
  ctx.fillStyle = '#FFFFFF'; ctx.font = '14px Arial, sans-serif';
  ctx.fillText('Menu propulsé par', cx, H - 64);
  ctx.fillStyle = QR_GOLD; ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('OUTAM', cx, H - 40);

  try { return canvas.toDataURL('image/png'); }
  catch {
    // Logo du restaurant refusé par le navigateur (CORS) : on refait l'affiche sans lui
    return generateQR({ ...resto, logo_url: null });
  }
}
