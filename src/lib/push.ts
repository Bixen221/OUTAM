import { supabase } from '@/lib/supabase';

// Clé publique VAPID (publique par nature). La clé privée est dans Vercel : VAPID_PRIVATE_KEY.
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || 'BDzPM0Zpx9BJF9-SOapTq2hGdNV_nS6QcMR52IbwbZABX7NGSS1NieJmXjMj14qw7KO-Y4V1wTbznu06fs9c3uE';

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function b64ToUint8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/** Abonne ce téléphone aux notifications et l'enregistre pour ce client (identifiant d'appareil). */
export async function subscribePush(device: string, ask: boolean): Promise<boolean> {
  if (!pushSupported()) return false;
  try {
    if (Notification.permission === 'denied') return false;
    if (Notification.permission !== 'granted') {
      if (!ask) return false;
      if ((await Notification.requestPermission()) !== 'granted') return false;
    }
    const reg = await navigator.serviceWorker.register('/push-sw.js', { scope: '/h/' });
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription())
      || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID_PUBLIC_KEY) }));
    const j = sub.toJSON();
    const { data } = await supabase.rpc('guest_push_subscribe', {
      p_device: device, p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth,
    });
    return !!data;
  } catch {
    return false;
  }
}

/** Côté hôtel : demande l'envoi d'une notification au client après une réponse (sans bloquer). */
export async function notifyGuest(requestId: string) {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch('/api/hotel/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify({ request_id: requestId }),
      keepalive: true,
    });
  } catch { /* la relance email/WhatsApp prendra le relais */ }
}
