import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { webhookSecretOk } from '@/lib/bictorys';
import { sendBrevoEmail } from '@/lib/brevo';

// Webhook Bictorys : confirme un paiement et active l'abonnement.
// Bictorys envoie la clé secrète du webhook dans l'en-tête X-Secret-Key.
export const dynamic = 'force-dynamic';

const OK = ['succeeded', 'success', 'successful', 'authorized', 'paid', 'completed'];
const FAILED = ['failed', 'failure', 'cancelled', 'canceled', 'rejected', 'error'];
const EXPIRED = ['expired'];

export async function POST(req: NextRequest) {
  if (!webhookSecretOk(req.headers.get('x-secret-key'))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: 'config' }, { status: 500 });

  const event: any = await req.json().catch(() => null);
  // La doc ne détaille pas le contenu : on le journalise pour le vérifier en mode test.
  console.log('[bictorys] webhook', JSON.stringify(event).slice(0, 2000));
  if (!event || typeof event !== 'object') return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const ev = event.data && typeof event.data === 'object' ? { ...event.data, ...event } : event;

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const ref = String(ev.paymentReference || ev.merchantReference || '');
  const chargeId = ev.chargeId || ev.id || ev.transactionId;
  let q = db.from('payments').select('*');
  q = /^[0-9a-f-]{36}$/i.test(ref) ? q.eq('id', ref) : q.eq('provider_charge_id', String(chargeId || '-'));
  const { data: pay } = await q.maybeSingle();
  if (!pay) return NextResponse.json({ ok: true, ignored: 'unknown_payment' }); // 200 : pas de renvoi en boucle

  const status = String(ev.status || '').toLowerCase();
  if (OK.includes(status)) {
    // Contrôle du montant et de la devise quand Bictorys les envoie.
    if (ev.amount != null && Number(ev.amount) !== pay.amount) {
      await db.from('payments').update({ last_event: event, updated_at: new Date().toISOString() }).eq('id', pay.id);
      console.error('[bictorys] montant différent', pay.id, ev.amount, pay.amount);
      return NextResponse.json({ error: 'amount_mismatch' }, { status: 400 });
    }
    if (ev.currency && String(ev.currency).toUpperCase() !== pay.currency) {
      return NextResponse.json({ error: 'currency_mismatch' }, { status: 400 });
    }
    const { data: res, error } = await db.rpc('apply_payment', { p_id: pay.id, p_event: event });
    if (error) { console.error('[bictorys] apply_payment', error.message); return NextResponse.json({ error: 'db' }, { status: 500 }); }
    if (!res?.already) await notifyAdmin(db, pay, res?.period_end);
    return NextResponse.json({ ok: true });
  }

  if (pay.status !== 'succes') {
    const next = FAILED.includes(status) ? 'echoue' : EXPIRED.includes(status) ? 'expire' : pay.status;
    await db.from('payments').update({ status: next, last_event: event, updated_at: new Date().toISOString() }).eq('id', pay.id);
  }
  return NextResponse.json({ ok: true });
}

// Prévient OUTAM (ADMIN_NOTIFY_EMAIL) de chaque abonnement payé, par exemple pour remettre les autocollants QR.
async function notifyAdmin(db: any, pay: any, periodEnd?: string) {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return;
  const table = pay.kind === 'restaurant' ? 'restaurants' : 'hotels';
  const { data: t } = await db.from(table).select('name, phone, city').eq('id', pay.target_id).maybeSingle();
  const { data: u } = await db.auth.admin.getUserById(pay.payer_id);
  const who = t?.name || pay.target_id;
  const end = periodEnd ? new Date(periodEnd).toLocaleDateString('fr-FR') : '';
  const kits = pay.kind === 'restaurant' ? 'Abonnement sans pub : pensez à poser les 5 autocollants QR offerts.' : '';
  const lines = [
    `${pay.kind === 'restaurant' ? 'Restaurant' : 'Hôtel'} : ${who}${t?.city ? ' (' + t.city + ')' : ''}`,
    `Formule : ${pay.plan} · ${pay.amount.toLocaleString('fr-FR')} FCFA${pay.mode === 'test' ? ' (MODE TEST)' : ''}`,
    `Compte : ${u?.user?.email || '-'}${t?.phone ? ' · Tél. ' + t.phone : ''}`,
    `Abonné jusqu'au ${end}`,
    kits,
  ].filter(Boolean);
  const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  await sendBrevoEmail({
    to, senderName: 'OUTAM Paiements',
    subject: `${pay.mode === 'test' ? '[TEST] ' : ''}Nouvel abonnement payé : ${who}`,
    text: lines.join('\n'),
    html: lines.map(l => `<p>${esc(l)}</p>`).join(''),
  }).catch(() => {});
}
