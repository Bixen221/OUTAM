import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { VAPID_PUBLIC_KEY } from '@/lib/push';

// Notification navigateur au client quand l'hôtel répond (statut ou message).
export const dynamic = 'force-dynamic';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.outam.app').replace(/\/$/, '');
const STATUS: Record<string, [string, string]> = {
  envoyee: ['Envoyée', 'Sent'],
  prise_en_charge: ['Prise en charge', 'In progress'],
  terminee: ['Terminée', 'Done'],
  refusee: ['Refusée', 'Declined'],
};

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  if (!url || !serviceKey || !vapidPrivate) return NextResponse.json({ error: 'config' }, { status: 500 });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const { request_id } = await req.json().catch(() => ({}));
  if (!token || typeof request_id !== 'string') return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: r } = await db.from('hotel_requests')
    .select('id, hotel_id, room_id, room_number, title, status, refuse_reason, lang, device_token').eq('id', request_id).single();
  if (!r) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const { data: hotel } = await db.from('hotels').select('name, slug, owner_id').eq('id', r.hotel_id).single();
  if (!hotel || hotel.owner_id !== u.user.id) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const { data: subs } = await db.from('hotel_push_subs').select('id, endpoint, p256dh, auth').eq('device_token', r.device_token);
  if (!subs?.length) return NextResponse.json({ sent: 0 });

  const [{ data: room }, { data: msg }] = await Promise.all([
    r.room_id ? db.from('hotel_rooms').select('qr_token').eq('id', r.room_id).single() : Promise.resolve({ data: null }),
    db.from('hotel_messages').select('body').eq('request_id', r.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const en = r.lang === 'en';
  const status = STATUS[r.status]?.[en ? 1 : 0] || r.status;
  const note = msg?.body || (r.status === 'refusee' ? r.refuse_reason : null);
  const payload = JSON.stringify({
    title: hotel.name,
    body: `${r.title} · ${status}${note ? ' · ' + note : ''}`.slice(0, 200),
    url: `${SITE}/h/${hotel.slug}${room?.qr_token ? '/' + room.qr_token : ''}`,
    tag: 'req-' + r.id,
  });

  webpush.setVapidDetails('mailto:notifications@outam.app', VAPID_PUBLIC_KEY, vapidPrivate);
  let sent = 0;
  await Promise.all(subs.map(async s => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
      sent++;
    } catch (e: any) {
      // Abonnement expiré ou retiré par le client : on le supprime.
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('hotel_push_subs').delete().eq('id', s.id);
    }
  }));
  return NextResponse.json({ sent });
}
