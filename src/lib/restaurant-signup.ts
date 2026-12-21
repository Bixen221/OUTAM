import { supabase } from '@/lib/supabase';

// Infos du restaurant saisies à l'inscription. Elles voyagent dans user_metadata
// (pending_restaurant) : si Supabase demande de confirmer l'email, signUp ne renvoie
// pas de session et le restaurant est créé à la première connexion.
export type PendingRestaurant = { name: string; address?: string; phone?: string; theme_color?: string };

function slugify(name: string) {
  const base = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (base || 'restaurant') + '-' + Date.now().toString(36).slice(-4);
}

/** Crée le restaurant pour l'utilisateur connecté. Renvoie un message d'erreur, ou null. */
export async function createRestaurant(userId: string, info: PendingRestaurant): Promise<string | null> {
  const { error } = await supabase.from('restaurants').insert({
    owner_id: userId, name: info.name.trim(), slug: slugify(info.name),
    address: (info.address || '').trim(), phone: (info.phone || '').trim(), theme_color: info.theme_color || '#1A1917',
  });
  return error ? error.message : null;
}
