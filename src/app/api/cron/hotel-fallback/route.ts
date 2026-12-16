import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendBrevoEmail } from '@/lib/brevo';
import { emailWaitingRequestsToManager, pushMissedRequests } from '@/lib/manager-alerts';

// Relance du client : si la réponse de l'hôtel n'a pas été vue 30 minutes après,
// on prévient le client par le canal qu'il a choisi (email pour l'instant, WhatsApp à venir).
// Côté gérant : notification push ratée renvoyée, et email si une demande attend depuis 20 minutes.
// Appelée toutes les 5 minutes par pg_cron (Supabase), protégée par CRON_SECRET.
export const dynamic = 'force-dynamic';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.outam.app').replace(/\/$/, '');

const STATUS: Record<string, [string, string]> = {
  envoyee: ['Envoyée', 'Sent'],
  prise_en_charge: ['Prise en charge', 'In progress'],
  terminee: ['Terminée', 'Done'],
  refusee: ['Refusée', 'Declined'],
};

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY manquante' }, { status: 500 });
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  const managerPush = await pushMissedRequests(db).catch(() => 0);
  const managerEmail = await emailWaitingRequestsToManager(db).catch((e: any) => ({ sent: 0, error: String(e?.message || e) }));

  const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data: rows, error } = await db
    .from('hotel_requests')
    .select('id, hotel_id, room_id, room_number, title, status, refuse_reason, lang, notify_email, last_hotel_update_at, guest_seen_at')
    .eq('notify_channel', 'email')
    .is('fallback_sent_at', null)
    .not('notify_email', 'is', null)
    .lt('last_hotel_update_at', cutoff)
    .gt('last_hotel_update_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString()) // pas de relance pour une vieille réponse
    .limit(50);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const pending = (rows || []).filter(r => !r.guest_seen_at || r.guest_seen_at < r.last_hotel_update_at);
  const results: { id: string; ok: boolean; error?: string }[] = [];

  for (const r of pending) {
    // On « réserve » la ligne avant d'envoyer, pour ne jamais envoyer deux fois.
    const { data: claimed } = await db.from('hotel_requests')
      .update({ fallback_sent_at: new Date().toISOString() })
      .eq('id', r.id).is('fallback_sent_at', null).eq('last_hotel_update_at', r.last_hotel_update_at)
      .select('id');
    if (!claimed?.length) continue;

    const [{ data: hotel }, { data: room }, { data: msg }] = await Promise.all([
      db.from('hotels').select('name, slug, suspended').eq('id', r.hotel_id).single(),
      r.room_id ? db.from('hotel_rooms').select('qr_token').eq('id', r.room_id).single() : Promise.resolve({ data: null }),
      db.from('hotel_messages').select('body').eq('request_id', r.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (!hotel || hotel.suspended) { results.push({ id: r.id, ok: false, error: 'hotel' }); continue; }

    const en = r.lang === 'en';
    const L = (fr: string, e: string) => (en ? e : fr);
    const link = `${SITE}/h/${hotel.slug}${room?.qr_token ? '/' + room.qr_token : ''}`;
    const status = STATUS[r.status]?.[en ? 1 : 0] || r.status;
    const note = msg?.body || (r.status === 'refusee' ? r.refuse_reason : null);
    const subject = L(`${hotel.name} a répondu à votre demande`, `${hotel.name} replied to your request`);
    const text = [
      L(`Bonjour,`, `Hello,`),
      L(`${hotel.name} a répondu à votre demande « ${r.title} » (chambre ${r.room_number}).`, `${hotel.name} replied to your request "${r.title}" (room ${r.room_number}).`),
      L(`Statut : ${status}`, `Status: ${status}`),
      note ? L(`Message : ${note}`, `Message: ${note}`) : '',
      L(`Voir la réponse : ${link}`, `See the reply: ${link}`),
      '',
      L(`Vous recevez cet email car vous l'avez demandé sur la page de l'hôtel. Envoyé par OUTAM.`, `You receive this email because you asked for it on the hotel's page. Sent by OUTAM.`),
    ].filter(Boolean).join('\n');
    const html = `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<div style="background:#111;color:#E0CD57;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:bold;font-size:18px">${esc(hotel.name)}</div>
<div style="background:#fff;padding:20px;border-radius:0 0 12px 12px">
<p style="margin:0 0 12px">${L('Bonjour,', 'Hello,')}</p>
<p style="margin:0 0 12px">${esc(L(`L'hôtel a répondu à votre demande « ${r.title} » (chambre ${r.room_number}).`, `The hotel replied to your request "${r.title}" (room ${r.room_number}).`))}</p>
<p style="margin:0 0 12px"><strong>${L('Statut', 'Status')} :</strong> ${esc(status)}</p>
${note ? `<p style="margin:0 0 16px;padding:12px;background:#fafaf9;border-left:3px solid #E0CD57;border-radius:6px">${esc(note)}</p>` : ''}
<p style="margin:20px 0"><a href="${esc(link)}" style="background:#111;color:#E0CD57;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold;display:inline-block">${L('Voir la réponse', 'See the reply')}</a></p>
<p style="margin:16px 0 0;font-size:12px;color:#78716c">${L("Vous recevez cet email car vous l'avez demandé sur la page de l'hôtel. Envoyé par OUTAM.", "You receive this email because you asked for it on the hotel's page. Sent by OUTAM.")}</p>
</div></div></body></html>`;

    const sent = await sendBrevoEmail({ to: r.notify_email!, subject, html, text, senderName: `${hotel.name} via OUTAM` });
    if (!sent.ok) {
      // Échec : on libère la ligne pour réessayer au prochain passage.
      await db.from('hotel_requests').update({ fallback_sent_at: null }).eq('id', r.id);
    }
    results.push({ id: r.id, ok: sent.ok, error: sent.error });
  }

  return NextResponse.json({ checked: rows?.length || 0, sent: results.filter(r => r.ok).length, results, manager: { push: managerPush, email: managerEmail } });
}
