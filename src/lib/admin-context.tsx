'use client';
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

/**
 * Vérification admin + données plateforme chargées UNE fois pour tout l'espace admin.
 * Les onglets Restaurants et Analytics lisent ces données : changement d'onglet instantané.
 */
type AdminData = {
  ready: boolean;
  restaurants: any[];
  dishes: any[];
  scans: any[];
  reload: () => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AdminData | null>(null);

export function useAdmin() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAdmin doit être utilisé dans l’espace admin');
  return c;
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [dishes, setDishes] = useState<any[]>([]);
  const [scans, setScans] = useState<any[]>([]);

  const reload = useCallback(async () => {
    const [r, d, s] = await Promise.all([
      supabase.from('restaurants').select('*').order('created_at', { ascending: false }),
      supabase.from('dishes').select('id, restaurant_id'),
      supabase.from('menu_scans').select('restaurant_id, scanned_at').order('scanned_at', { ascending: false }),
    ]);
    setRestaurants(r.data || []);
    setDishes(d.data || []);
    setScans(s.data || []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/auth/login'); return; }
      const { data: admin } = await supabase.from('admins').select('*').eq('user_id', user.id).single();
      if (!admin) { router.replace('/dashboard'); return; }
      await reload();
      setReady(true);
    })();
  }, [reload, router]);

  async function logout() { await supabase.auth.signOut(); router.push('/'); }

  return <Ctx.Provider value={{ ready, restaurants, dishes, scans, reload, logout }}>{children}</Ctx.Provider>;
}
