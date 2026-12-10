'use client';
import { supabase } from '@/lib/supabase';

// Lance le paiement d'abonnement : le serveur crée le paiement Bictorys, puis on ouvre sa page.
// Renvoie un code d'erreur ('not_open', 'quote', ...) si le paiement n'a pas pu démarrer.
export async function startCheckout(kind: 'restaurant' | 'hotel'): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return 'unauthorized';
  try {
    const res = await fetch('/api/pay/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + session.access_token },
      body: JSON.stringify({ kind }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok && j.url) { window.location.href = j.url; return null; }
    return (j.error || 'error') + (j.detail ? ' : ' + j.detail : '') + (j.error ? '' : ' (' + res.status + ')');
  } catch {
    return 'network';
  }
}
