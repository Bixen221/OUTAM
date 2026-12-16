'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { beep, hotelOpen, Lang, makeL, useStoredLang } from '@/lib/hotel';

/**
 * Données de l'hôtel chargées une fois pour tout l'espace du responsable.
 * Les nouvelles demandes arrivent en temps réel (Supabase Realtime) avec un son et une notification.
 */
type HotelData = {
  hotel: any;
  rooms: any[];
  items: any[];
  requests: any[];
  loading: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  L: (fr: string, en: string) => string;
  open: boolean;
  pending: number;
  reload: () => Promise<void>;
  reloadRequests: () => Promise<void>;
  setHotel: (h: any) => void;
  logout: () => Promise<void>;
};

const Ctx = createContext<HotelData | null>(null);

export function useHotel() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useHotel doit être utilisé dans l’espace hôtel');
  return c;
}

export function HotelProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [hotel, setHotel] = useState<any>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useStoredLang('outam_hotel_lang', 'fr');
  const hotelRef = useRef<any>(null);
  const leaving = useRef(false);
  const L = makeL(lang);

  const reloadRequests = useCallback(async () => {
    const h = hotelRef.current; if (!h) return;
    const since = new Date(Date.now() - 90 * 864e5).toISOString();
    const { data } = await supabase.from('hotel_requests')
      .select('id, created_at, room_number, kind, title, lines, total, comment, lang, status, refuse_reason, taken_at, done_at, refused_at, signer_name, signed_at, rating, rating_comment, rated_at, notify_channel, last_hotel_update_at, guest_seen_at')
      .eq('hotel_id', h.id).gte('created_at', since).order('created_at', { ascending: false }).limit(1000);
    setRequests(data || []);
  }, []);

  const reload = useCallback(async () => {
    let h = hotelRef.current;
    if (!h) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/hotel/connexion'); return; }
      const { data } = await supabase.from('hotels').select('*').eq('owner_id', user.id).maybeSingle();
      if (!data) { router.replace('/hotel/inscription'); return; }
      h = data;
    } else {
      const { data } = await supabase.from('hotels').select('*').eq('id', h.id).single();
      if (data) h = data;
    }
    hotelRef.current = h;
    setHotel(h);
    const [r, i] = await Promise.all([
      supabase.from('hotel_rooms').select('*').eq('hotel_id', h.id).order('number'),
      supabase.from('hotel_items').select('*').eq('hotel_id', h.id).order('sort_order').order('created_at'),
    ]);
    setRooms((r.data || []).sort((a: any, b: any) => a.number.localeCompare(b.number, 'fr', { numeric: true })));
    setItems(i.data || []);
    await reloadRequests();
    setLoading(false);
  }, [router, reloadRequests]);

  useEffect(() => { reload(); }, [reload]);

  // Temps réel : nouvelle demande → son, notification, liste à jour
  useEffect(() => {
    if (!hotel?.id) return;
    const channel = supabase.channel('hotel-requests-' + hotel.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'hotel_requests', filter: 'hotel_id=eq.' + hotel.id }, (payload: any) => {
        const r = payload.new || {};
        const msg = (lang === 'en' ? 'New request, room ' : 'Nouvelle demande, chambre ') + (r.room_number || '') + ' : ' + (r.title || '');
        beep();
        showToast(msg, 'info');
        try {
          if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
            new Notification('OUTAM Hôtels', { body: msg, icon: '/icons/hotel-192.png', tag: 'req-' + r.id });
          }
        } catch { /* notifications indisponibles */ }
        reloadRequests();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'hotel_requests', filter: 'hotel_id=eq.' + hotel.id }, () => reloadRequests())
      .subscribe();
    // Filet de sécurité si le temps réel décroche (réseau mobile)
    const poll = setInterval(() => { if (document.visibilityState === 'visible') reloadRequests(); }, 30000);
    return () => { supabase.removeChannel(channel); clearInterval(poll); };
  }, [hotel?.id, lang, reloadRequests]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !leaving.current) router.replace('/hotel/connexion');
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  const setHotelSafe = useCallback((h: any) => { hotelRef.current = h; setHotel(h); }, []);
  async function logout() { leaving.current = true; await supabase.auth.signOut(); router.push('/hotels'); }

  const pending = requests.filter(r => r.status === 'envoyee').length;

  return (
    <Ctx.Provider value={{ hotel, rooms, items, requests, loading, lang, setLang, L, open: hotelOpen(hotel), pending, reload, reloadRequests, setHotel: setHotelSafe, logout }}>
      {children}
    </Ctx.Provider>
  );
}
