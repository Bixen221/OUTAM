'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { FREE_LIMITS, UNLIMITED, hasFullAccess, inTrial } from '@/lib/plans';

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
  /** Toutes les options de l'abonnement (abonné ou en essai). */
  isPremium: boolean;
  /** En essai gratuit, pas encore abonné. */
  isTrial: boolean;
  maxDishes: number;
  maxCategories: number;
  maxSpecials: number;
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
      // Un super admin sans restaurant va directement sur son espace
      if (!data) {
        if (admin) { router.replace('/admin'); return; }
        // Compte hôtel (OUTAM Hôtels) : son espace est /hotel
        const { data: hotel } = await supabase.from('hotels').select('id').eq('owner_id', user.id).maybeSingle();
        // Compte créé depuis l'inscription hôtel mais email confirmé ensuite : on termine la création
        router.replace(hotel ? '/hotel' : user.user_metadata?.outam_space === 'hotel' ? '/hotel/inscription' : '/auth/signup'); return;
      }
      resto = data;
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
  }, [restaurant?.slug, restaurant?.name, restaurant?.address, restaurant?.phone, restaurant?.theme_color]);

  const setRestaurantSafe = useCallback((fn: any) => {
    setRestaurant((prev: any) => {
      const next = typeof fn === 'function' ? fn(prev) : fn;
      restoRef.current = next;
      return next;
    });
  }, []);

  async function logout() { leaving.current = true; await supabase.auth.signOut(); router.push('/'); }

  const isPremium = hasFullAccess(restaurant);
  const isTrial = inTrial(restaurant);

  return (
    <Ctx.Provider value={{
      restaurant, setRestaurant: setRestaurantSafe, categories, dishes, trashedCats, trashedDishes, dailySpecials,
      scansCount, scansToday, earnings, qrUrl, isAdmin, loading, reload, logout, isPremium, isTrial,
      maxDishes: isPremium ? UNLIMITED : FREE_LIMITS.dishes,
      maxCategories: isPremium ? UNLIMITED : FREE_LIMITS.categories,
      maxSpecials: isPremium ? UNLIMITED : FREE_LIMITS.specials,
    }}>
      {children}
    </Ctx.Provider>
  );
}

/** Affiche du QR code (même rendu qu'avant). */
async function generateQR(resto: any): Promise<string> {
  const QRCode = (await import('qrcode')).default;
  const menuUrl = window.location.origin + '/menu/' + resto.slug;
  const qrData = await QRCode.toDataURL(menuUrl, { width: 400, margin: 1, color: { dark: '#1A1917', light: '#FFFFFF' } });
  const canvas = document.createElement('canvas');
  const W = 560, H = 680;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const clr = resto?.theme_color || '#E0CD57';
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#FFFFFF'); grad.addColorStop(1, '#F8F7F4');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 24); ctx.fill();
  ctx.strokeStyle = clr; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(6, 6, W - 12, H - 12, 20); ctx.stroke();
  ctx.strokeStyle = clr + '25'; ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 16); ctx.stroke();
  const cL = 30, cO = 20;
  ctx.strokeStyle = clr; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cO, cO + cL); ctx.lineTo(cO, cO); ctx.lineTo(cO + cL, cO); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - cO - cL, cO); ctx.lineTo(W - cO, cO); ctx.lineTo(W - cO, cO + cL); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cO, H - cO - cL); ctx.lineTo(cO, H - cO); ctx.lineTo(cO + cL, H - cO); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - cO - cL, H - cO); ctx.lineTo(W - cO, H - cO); ctx.lineTo(W - cO, H - cO - cL); ctx.stroke();
  ctx.fillStyle = clr;
  ctx.beginPath(); ctx.roundRect(W / 2 - 40, 6, 80, 4, 2); ctx.fill();
  ctx.fillStyle = '#1A1917'; ctx.textAlign = 'center';
  const rName = resto?.name || 'Restaurant';
  ctx.font = 'bold 28px Arial, sans-serif';
  const nameWidth = ctx.measureText(rName).width;
  if (nameWidth > W - 60) {
    const initials = rName.split(' ').map((w: string) => w[0]).join('').toUpperCase();
    ctx.font = 'bold 32px Arial, sans-serif';
    ctx.fillText(initials, W / 2, 58);
  } else {
    ctx.fillText(rName, W / 2, 58);
  }
  ctx.fillStyle = '#1A1917'; ctx.font = '500 13px Arial, sans-serif';
  ctx.fillText('SCANNEZ POUR VOIR LE MENU', W / 2, 80);
  ctx.strokeStyle = clr + '50'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(W / 2 - 72, 94); ctx.lineTo(W / 2 - 8, 94); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 + 8, 94); ctx.lineTo(W / 2 + 72, 94); ctx.stroke();
  ctx.fillStyle = clr;
  ctx.beginPath(); ctx.moveTo(W / 2, 89); ctx.lineTo(W / 2 + 5, 94); ctx.lineTo(W / 2, 99); ctx.lineTo(W / 2 - 5, 94); ctx.fill();
  ctx.beginPath(); ctx.arc(W / 2 - 76, 94, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W / 2 + 76, 94, 2, 0, Math.PI * 2); ctx.fill();
  const qS = 370, qX = (W - qS) / 2, qY = 114;
  ctx.fillStyle = 'rgba(0,0,0,0.03)';
  ctx.beginPath(); ctx.roundRect(qX + 4, qY + 4, qS, qS, 14); ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.roundRect(qX, qY, qS, qS, 14); ctx.fill();
  const qrImg = new Image(); qrImg.src = qrData;
  await new Promise(r => { qrImg.onload = r; });
  ctx.drawImage(qrImg, qX + 15, qY + 15, qS - 30, qS - 30);
  const logo = new Image(); logo.src = '/logo.png';
  await new Promise(r => { logo.onload = r; logo.onerror = r; });
  const lS = 90, lX = (W - lS) / 2, lY = qY + (qS - lS) / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(W / 2, lY + lS / 2, lS / 2 + 8, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(logo, lX, lY, lS, lS);
  ctx.fillStyle = '#1A1917'; ctx.font = '12px Arial, sans-serif'; ctx.textAlign = 'center';
  if (resto?.address) ctx.fillText(resto.address, W / 2, qY + qS + 28);
  if (resto?.phone) ctx.fillText(resto.phone, W / 2, qY + qS + 46);
  ctx.fillStyle = '#1A1917'; ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('Propulse par Outam', W / 2, H - 30);
  return canvas.toDataURL('image/png');
}
