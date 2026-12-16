import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Session gardée sur l'appareil et renouvelée automatiquement : le gérant n'a pas à se reconnecter.
// (Elle ne s'arrête que s'il se déconnecte ou si le mot de passe du compte est changé.)
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
