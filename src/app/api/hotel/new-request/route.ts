import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { pushNewRequestsToManager } from '@/lib/manager-alerts';

// Appelée par la page client juste après l'envoi d'une demande : prévient le gérant sur son téléphone.
// Sans compte côté client : on n'accepte qu'une demande récente, jamais encore notifiée (une seule notification par demande).
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: 'config' }, { status: 500 });
  const { request_id } = await req.json().catch(() => ({}));
  if (typeof request_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(request_id)) return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: r } = await db.from('hotel_requests').select('id, created_at, manager_push_sent_at').eq('id', request_id).maybeSingle();
  if (!r || r.manager_push_sent_at || Date.now() - new Date(r.created_at).getTime() > 10 * 60 * 1000) return NextResponse.json({ sent: 0 });
  const sent = await pushNewRequestsToManager(db, [r.id]);
  return NextResponse.json({ sent });
}
