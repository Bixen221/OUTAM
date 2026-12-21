import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendBrevoEmail } from '@/lib/brevo';

// Prévient OUTAM (ADMIN_NOTIFY_EMAIL) qu'un restaurant vient de commander des supports QR.
// Appelé par le tableau de bord juste après la commande ; ne fait rien si l'email n'est pas configuré.
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!url || !serviceKey || !to) return NextResponse.json({ ok: false, skipped: true });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const { id } = await req.json().catch(() => ({}));
  if (!token || typeof id !== 'string') return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: o } = await db.from('support_orders').select('*').eq('id', id).eq('user_id', u.user.id).maybeSingle();
  if (!o) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const { data: r } = await db.from('restaurants').select('name, city').eq('id', o.restaurant_id).maybeSingle();

  const who = r?.name || 'Restaurant';
  const lines = [
    `Restaurant : ${who}${r?.city ? ' (' + r.city + ')' : ''}`,
    ...(o.items || []).map((it: any) => `- ${it.qty} x ${it.name} (${Number(it.price).toLocaleString('fr-FR')} F)`),
    `Total : ${Number(o.total).toLocaleString('fr-FR')} FCFA`,
    `Contact : ${o.contact_name} · ${o.phone}`,
    `Livraison : ${o.address}`,
    o.note ? `Note : ${o.note}` : '',
    'À traiter dans Admin > Supports.',
  ].filter(Boolean);
  const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const res = await sendBrevoEmail({
    to, senderName: 'OUTAM Supports',
    subject: `Commande de supports QR : ${who}`,
    text: lines.join('\n'),
    html: lines.map(l => `<p>${esc(l)}</p>`).join(''),
  }).catch(() => ({ ok: false }));
  return NextResponse.json({ ok: res.ok });
}
