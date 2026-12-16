// Alertes au gérant de l'hôtel (côté serveur uniquement) :
// notification push dès qu'une demande arrive, puis email si elle attend encore après 20 minutes.
import type { SupabaseClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { VAPID_PUBLIC_KEY } from '@/lib/push';
import { sendBrevoEmail } from '@/lib/brevo';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.outam.app').replace(/\/$/, '');
export const MANAGER_REMINDER_MINUTES = 20;

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

type Req = { id: string; hotel_id: string; room_number: string; title: string; total: number; created_at: string };

/** Envoie la notification « nouvelle demande » sur les appareils du gérant. Une seule fois par demande. */
export async function pushNewRequestsToManager(db: SupabaseClient, requestIds: string[]) {
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  if (!vapidPrivate || !requestIds.length) return 0;
  // On « réserve » les demandes avant d'envoyer, pour ne jamais notifier deux fois.
  const { data: claimed } = await db.from('hotel_requests')
    .update({ manager_push_sent_at: new Date().toISOString() })
    .in('id', requestIds).is('manager_push_sent_at', null)
    .select('id, hotel_id, room_number, title, total, created_at');
  if (!claimed?.length) return 0;

  webpush.setVapidDetails('mailto:notifications@outam.app', VAPID_PUBLIC_KEY, vapidPrivate);
  let sent = 0;
  for (const r of claimed as Req[]) {
    const { data: subs } = await db.from('hotel_manager_push_subs').select('id, endpoint, p256dh, auth, lang').eq('hotel_id', r.hotel_id);
    await Promise.all((subs || []).map(async s => {
      const en = s.lang === 'en';
      const payload = JSON.stringify({
        title: (en ? 'New request, room ' : 'Nouvelle demande, chambre ') + r.room_number,
        body: (r.title + (r.total > 0 ? ' · ' + r.total.toLocaleString('fr-FR') + ' FCFA' : '')).slice(0, 200),
        url: SITE + '/hotel',
        tag: 'req-' + r.id,
      });
      try {
        // urgency high : le téléphone en veille réveille l'appareil pour l'afficher tout de suite.
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high' });
        sent++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('hotel_manager_push_subs').delete().eq('id', s.id);
      }
    }));
  }
  return sent;
}

/** Filet de sécurité : demandes récentes dont la notification n'est pas partie (téléphone du client coupé…). */
export async function pushMissedRequests(db: SupabaseClient) {
  const { data } = await db.from('hotel_requests').select('id')
    .is('manager_push_sent_at', null)
    .lt('created_at', new Date(Date.now() - 60 * 1000).toISOString())
    .gt('created_at', new Date(Date.now() - 3600 * 1000).toISOString())
    .limit(100);
  return pushNewRequestsToManager(db, (data || []).map(r => r.id));
}

/** Email au gérant pour les demandes toujours « envoyées » (non prises en charge) après 20 minutes. */
export async function emailWaitingRequestsToManager(db: SupabaseClient) {
  const { data: rows, error } = await db.from('hotel_requests')
    .select('id, hotel_id, room_number, title, total, created_at')
    .eq('status', 'envoyee')
    .is('manager_alert_sent_at', null)
    .lt('created_at', new Date(Date.now() - MANAGER_REMINDER_MINUTES * 60 * 1000).toISOString())
    .gt('created_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString())
    .limit(200);
  if (error) return { sent: 0, error: error.message };

  // Un seul email par hôtel, qui liste toutes ses demandes en attente.
  const byHotel = new Map<string, Req[]>();
  (rows as Req[] || []).forEach(r => byHotel.set(r.hotel_id, [...(byHotel.get(r.hotel_id) || []), r]));

  let sent = 0;
  const errors: string[] = [];
  for (const [hotelId, list] of Array.from(byHotel.entries())) {
    const ids = list.map(r => r.id);
    const { data: claimed } = await db.from('hotel_requests')
      .update({ manager_alert_sent_at: new Date().toISOString() })
      .in('id', ids).is('manager_alert_sent_at', null).eq('status', 'envoyee')
      .select('id');
    const claimedIds = new Set((claimed || []).map(c => c.id));
    const reqs = list.filter(r => claimedIds.has(r.id));
    if (!reqs.length) continue;

    const { data: hotel } = await db.from('hotels').select('name, lang, owner_id, suspended, alert_email').eq('id', hotelId).single();
    if (!hotel || hotel.suspended || hotel.alert_email === false) continue;
    const { data: owner } = await db.auth.admin.getUserById(hotel.owner_id);
    const to = owner?.user?.email;
    if (!to) continue;

    const en = hotel.lang === 'en';
    const L = (fr: string, e: string) => (en ? e : fr);
    const mins = (d: string) => Math.max(MANAGER_REMINDER_MINUTES, Math.round((Date.now() - new Date(d).getTime()) / 60000));
    const n = reqs.length;
    const subject = n === 1
      ? L(`Chambre ${reqs[0].room_number} attend depuis ${mins(reqs[0].created_at)} min`, `Room ${reqs[0].room_number} has been waiting ${mins(reqs[0].created_at)} min`)
      : L(`${n} demandes attendent depuis plus de ${MANAGER_REMINDER_MINUTES} min`, `${n} requests waiting for over ${MANAGER_REMINDER_MINUTES} min`);
    const link = SITE + '/hotel';
    const line = (r: Req) => L(`Chambre ${r.room_number} : ${r.title} (il y a ${mins(r.created_at)} min)`, `Room ${r.room_number}: ${r.title} (${mins(r.created_at)} min ago)`);
    const intro = L(
      `Ces demandes de vos clients n'ont pas encore été prises en charge sur OUTAM :`,
      `These guest requests have not been taken in charge on OUTAM yet:`);
    const text = [L('Bonjour,', 'Hello,'), intro, ...reqs.map(r => '- ' + line(r)), '', L(`Ouvrir le tableau de bord : ${link}`, `Open the dashboard: ${link}`), '',
      L('Vous pouvez couper ces emails dans Réglages et compte.', 'You can turn these emails off in Settings and account.')].join('\n');
    const html = `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<div style="background:#111;color:#E0CD57;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:bold;font-size:18px">${esc(hotel.name)}</div>
<div style="background:#fff;padding:20px;border-radius:0 0 12px 12px">
<p style="margin:0 0 12px">${L('Bonjour,', 'Hello,')}</p>
<p style="margin:0 0 12px">${esc(intro)}</p>
<ul style="margin:0 0 16px;padding-left:20px">${reqs.map(r => `<li style="margin:0 0 6px">${esc(line(r))}</li>`).join('')}</ul>
<p style="margin:20px 0"><a href="${esc(link)}" style="background:#111;color:#E0CD57;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold;display:inline-block">${L('Ouvrir le tableau de bord', 'Open the dashboard')}</a></p>
<p style="margin:16px 0 0;font-size:12px;color:#57534e">${L('Vous pouvez couper ces emails dans Réglages et compte. Envoyé par OUTAM.', 'You can turn these emails off in Settings and account. Sent by OUTAM.')}</p>
</div></div></body></html>`;

    const res = await sendBrevoEmail({ to, subject, html, text, senderName: 'OUTAM Hôtels' });
    if (res.ok) sent++;
    else {
      // Échec : on libère les demandes pour réessayer au prochain passage.
      await db.from('hotel_requests').update({ manager_alert_sent_at: null }).in('id', reqs.map(r => r.id));
      errors.push(res.error || 'brevo');
    }
  }
  return { sent, error: errors[0] };
}
