import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { BICTORYS_LIVE, HOTEL_PRICES, RESTAURANT_PRICE, createCharge, hotelPlanForRooms } from '@/lib/bictorys';

// Crée un paiement d'abonnement chez Bictorys et renvoie le lien de la page de paiement.
// Le montant est toujours calculé ici, jamais envoyé par le navigateur.
export const dynamic = 'force-dynamic';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.outam.app').replace(/\/$/, '');

// Retour sur le même site que le client (production ou prévisualisation Vercel).
function siteFor(req: NextRequest): string {
  const origin = req.headers.get('origin') || '';
  try {
    const u = new URL(origin);
    if (u.protocol === 'https:' && (/(^|\.)outam\.app$/.test(u.hostname) || /\.vercel\.app$/.test(u.hostname))) return u.origin;
  } catch {}
  return SITE;
}

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: 'config' }, { status: 500 });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const { kind } = await req.json().catch(() => ({}));
  if (!token || (kind !== 'restaurant' && kind !== 'hotel')) return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: u } = await db.auth.getUser(token);
  const user = u?.user;
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  // En mode test, seuls les admins OUTAM (et les emails de BICTORYS_TEST_EMAILS) peuvent payer :
  // personne ne doit obtenir un abonnement avec une carte de test.
  if (!BICTORYS_LIVE) {
    const testers = (process.env.BICTORYS_TEST_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    const { data: admin } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!admin && !testers.includes((user.email || '').toLowerCase())) {
      return NextResponse.json({ error: 'not_open' }, { status: 403 });
    }
  }

  let targetId: string, plan: string, amount: number, name: string, label: string, back: string;
  if (kind === 'restaurant') {
    const { data: r } = await db.from('restaurants').select('id, name').eq('owner_id', user.id).maybeSingle();
    if (!r) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    targetId = String(r.id); plan = 'abonnement'; amount = RESTAURANT_PRICE; name = r.name;
    label = 'Abonnement OUTAM restaurant (1 an)'; back = '/dashboard';
  } else {
    const { data: h } = await db.from('hotels').select('id, name').eq('owner_id', user.id).maybeSingle();
    if (!h) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const { count } = await db.from('hotel_rooms').select('id', { count: 'exact', head: true }).eq('hotel_id', h.id);
    const p = hotelPlanForRooms(count || 0);
    if (!p) return NextResponse.json({ error: 'quote' }, { status: 409 }); // Grand hôtel : sur devis
    targetId = String(h.id); plan = p; amount = HOTEL_PRICES[p]; name = h.name;
    label = `Abonnement OUTAM Hôtel ${p === 'essentiel' ? 'Essentiel' : 'Standard'} (1 an)`; back = '/hotel/reglages';
  }

  const { data: pay, error } = await db.from('payments').insert({
    kind, target_id: targetId, payer_id: user.id, plan, amount, mode: BICTORYS_LIVE ? 'live' : 'test',
  }).select('id').single();
  if (error || !pay) return NextResponse.json({ error: 'db', detail: error?.message }, { status: 500 });

  const site = siteFor(req);
  const ret = `${site}/paiement/retour?ref=${pay.id}&back=${encodeURIComponent(back)}`;
  const charge = await createCharge({
    amount, reference: pay.id, label,
    successUrl: ret, errorUrl: ret + '&err=1',
    customer: { name, email: user.email || undefined },
  });
  if (!charge.ok) {
    const fail = charge as { error: string; raw?: any };
    await db.from('payments').update({ status: 'echoue', last_event: { create_error: fail.error, raw: fail.raw ?? null }, updated_at: new Date().toISOString() }).eq('id', pay.id);
    return NextResponse.json({ error: 'provider', detail: fail.error }, { status: 502 });
  }
  const okCharge = charge as { url: string; chargeId: string | null };
  if (okCharge.chargeId) await db.from('payments').update({ provider_charge_id: okCharge.chargeId }).eq('id', pay.id);
  return NextResponse.json({ url: okCharge.url, ref: pay.id });
}
