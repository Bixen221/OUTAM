// Bictorys (passerelle de paiement : Wave, Orange Money, carte). Côté serveur uniquement.
// Variables Vercel : BICTORYS_API_KEY, BICTORYS_WEBHOOK_SECRET, BICTORYS_ENV ('live' en production réelle, sinon test).
import { timingSafeEqual } from 'crypto';
import { SUBSCRIPTION_PRICE } from '@/lib/plans';

export const BICTORYS_LIVE = process.env.BICTORYS_ENV === 'live';
const BASE = BICTORYS_LIVE ? 'https://api.bictorys.com' : 'https://api.test.bictorys.com';

// Prix annuels (FCFA). « Grand hôtel » (plus de 40 chambres) reste sur devis, pas de paiement en ligne.
export const HOTEL_PRICES = { essentiel: 25000, standard: 60000 } as const;
export function hotelPlanForRooms(rooms: number): 'essentiel' | 'standard' | null {
  if (rooms <= 15) return 'essentiel';
  if (rooms <= 40) return 'standard';
  return null;
}
export const RESTAURANT_PRICE = SUBSCRIPTION_PRICE;

export async function createCharge(opts: {
  amount: number; reference: string; successUrl: string; errorUrl: string;
  customer: { name?: string; email?: string; phone?: string };
  label: string;
}): Promise<{ ok: true; url: string; chargeId: string | null; raw: any } | { ok: false; error: string; raw?: any }> {
  const key = process.env.BICTORYS_API_KEY;
  if (!key) return { ok: false, error: 'BICTORYS_API_KEY manquante' };
  const customerObject: Record<string, string> = { country: 'SN', locale: 'fr-FR' };
  if (opts.customer.name) customerObject.name = opts.customer.name.slice(0, 100);
  if (opts.customer.email) customerObject.email = opts.customer.email;
  if (opts.customer.phone) customerObject.phone = opts.customer.phone;
  const res = await fetch(`${BASE}/pay/v1/charges`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', 'X-Api-Key': key },
    body: JSON.stringify({
      amount: opts.amount,
      currency: 'XOF',
      paymentReference: opts.reference,
      merchantReference: opts.reference,
      successRedirectUrl: opts.successUrl,
      errorRedirectUrl: opts.errorUrl,
      orderDetails: [{ name: opts.label, price: opts.amount, quantity: 1, taxRate: 0 }],
      customerObject,
      allowUpdateCustomer: true,
    }),
    cache: 'no-store',
  });
  const text = await res.text();
  let raw: any = null;
  try { raw = JSON.parse(text); } catch { raw = text; }
  // La doc ne précise pas le format de la réponse : on le journalise pour le vérifier en mode test.
  console.log('[bictorys] charge', res.status, typeof raw === 'string' ? raw.slice(0, 1000) : JSON.stringify(raw).slice(0, 1000));
  if (!res.ok) return { ok: false, error: `Bictorys ${res.status} ${(typeof raw === 'string' ? raw : raw?.message || raw?.error || JSON.stringify(raw)).slice(0, 160)}`, raw };
  const url = findUrl(raw);
  if (!url) return { ok: false, error: 'Lien de paiement introuvable dans la réponse Bictorys', raw };
  const chargeId = raw?.chargeId || raw?.id || raw?.transactionId || raw?.data?.id || null;
  return { ok: true, url, chargeId: chargeId ? String(chargeId) : null, raw };
}

// Cherche le lien de paiement dans la réponse, quel que soit le nom du champ.
function findUrl(raw: any): string | null {
  if (!raw || typeof raw !== 'object') return null;
  for (const k of ['link', 'checkoutUrl', 'checkout_url', 'paymentUrl', 'payment_url', 'redirectUrl', 'redirect_url', 'url']) {
    const v = raw[k] ?? raw?.data?.[k];
    if (typeof v === 'string' && /^https:\/\//.test(v)) return v;
  }
  const s = JSON.stringify(raw).match(/https:\/\/[^"]*bictorys[^"]*/);
  return s ? s[0] : null;
}

export function webhookSecretOk(given: string | null): boolean {
  const expected = process.env.BICTORYS_WEBHOOK_SECRET;
  if (!expected || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
