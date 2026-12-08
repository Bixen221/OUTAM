'use client';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, Sheet } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';
import { ago, fcfa, KINDS, STATUS } from '@/lib/hotel';
import { notifyGuest } from '@/lib/push';

type Tab = 'todo' | 'doing' | 'closed';

export default function HotelRequests() {
  const { requests, items, L, lang, reloadRequests } = useHotel();
  const [tab, setTab] = useState<Tab>('todo');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>('default');
  const [, tick] = useState(0);

  useEffect(() => {
    if ('Notification' in window) setNotifPerm(Notification.permission);
    const t = setInterval(() => tick(x => x + 1), 30000); // rafraîchit « il y a X min »
    return () => clearInterval(t);
  }, []);

  // Carte d'origine de chaque demande (les anciennes lignes n'ont pas « kind » : on le retrouve par l'article).
  const kindsOf = useMemo(() => {
    const byId = new Map(items.map(i => [i.id, i.kind]));
    const m = new Map<string, Set<string>>();
    requests.forEach(r => m.set(r.id, new Set((r.lines || []).map((l: any) => l.kind || byId.get(l.item_id) || (r.kind === 'order' ? 'food' : 'request')))));
    return m;
  }, [requests, items]);
  const kindCounts = useMemo(() => {
    const c: Record<string, number> = {};
    kindsOf.forEach(set => set.forEach(k => { c[k] = (c[k] || 0) + 1; }));
    return c;
  }, [kindsOf]);

  const filtered = useMemo(() => {
    const needle = q.trim().toUpperCase();
    return requests.filter(r =>
      (kindFilter === 'all' || kindsOf.get(r.id)?.has(kindFilter)) &&
      (!needle || String(r.room_number).toUpperCase().includes(needle) || String(r.title).toUpperCase().includes(needle)));
  }, [requests, kindFilter, q, kindsOf]);

  const lists = useMemo(() => ({
    todo: filtered.filter(r => r.status === 'envoyee').sort((a, b) => a.created_at.localeCompare(b.created_at)),
    doing: filtered.filter(r => r.status === 'prise_en_charge').sort((a, b) => a.created_at.localeCompare(b.created_at)),
    closed: filtered.filter(r => r.status === 'terminee' || r.status === 'refusee').slice(0, 100),
  }), [filtered]);

  const current = requests.find(r => r.id === openId) || null;

  async function askNotif() {
    try { const p = await Notification.requestPermission(); setNotifPerm(p); } catch { /* ignore */ }
  }

  const tabs: { key: Tab; label: string; n: number }[] = [
    { key: 'todo', label: L('En attente', 'Waiting'), n: lists.todo.length },
    { key: 'doing', label: L('En cours', 'In progress'), n: lists.doing.length },
    { key: 'closed', label: L('Clôturées', 'Closed'), n: lists.closed.length },
  ];

  return (
    <div>
      <PageHeader
        title={L('Demandes des clients', 'Guest requests')}
        subtitle={L('Les demandes arrivent ici en direct, avec un son.', 'Requests arrive here live, with a sound.')}
        actions={notifPerm === 'default' && (
          <button onClick={askNotif} className="btn-ghost"><Icon name="bell" size={16} /> {L('Activer les alertes', 'Turn on alerts')}</button>
        )}
      />

      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <div className="relative sm:w-64">
          <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input className="input-field !pl-9" value={q} onChange={e => setQ(e.target.value)} placeholder={L('Chambre ou demande…', 'Room or request…')} aria-label={L('Rechercher', 'Search')} inputMode="search" />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar items-center">
          <button onClick={() => setKindFilter('all')} className={'chip ' + (kindFilter === 'all' ? 'chip-on' : 'chip-off')}>{L('Tout', 'All')}</button>
          {KINDS.filter(k => kindCounts[k.key]).map(k => (
            <button key={k.key} onClick={() => setKindFilter(k.key)} className={'chip whitespace-nowrap ' + (kindFilter === k.key ? 'chip-on' : 'chip-off')}><Icon name={k.icon} size={14} /> {k[lang]}</button>
          ))}
        </div>
      </div>

      <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={'chip ' + (tab === t.key ? 'chip-on' : 'chip-off')}>
            {t.label} <span className={'badge ' + (tab === t.key ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600')}>{t.n}</span>
          </button>
        ))}
      </div>

      {lists[tab].length === 0 ? (
        <EmptyState icon="message"
          title={tab === 'todo' ? L('Aucune demande en attente', 'No waiting requests') : tab === 'doing' ? L('Rien en cours', 'Nothing in progress') : L('Aucune demande clôturée', 'No closed requests')}
          text={tab === 'todo' ? L('Quand un client scanne le QR code de sa chambre et fait une demande, elle apparaît ici.', 'When a guest scans their room QR code and sends a request, it shows up here.') : undefined} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {lists[tab].map(r => (
            <button key={r.id} onClick={() => setOpenId(r.id)} className="panel p-4 text-left hover:border-ink-300 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-400">{L('Chambre', 'Room')} <span className="text-ink-900 text-sm">{r.room_number}</span> · {ago(r.created_at, lang)}</p>
                  <p className="font-semibold text-ink-900 mt-1 truncate">{r.title}</p>
                </div>
                <span className={'badge border ' + STATUS[r.status].tone}>{STATUS[r.status][lang]}</span>
              </div>
              {r.comment && <p className="mt-2 text-sm text-ink-800 bg-gold-50 border border-gold-200 rounded-lg px-2.5 py-1.5 line-clamp-2"><Icon name="message" size={12} className="inline mr-1 text-gold-700" />{r.comment}</p>}
              <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-ink-500">
                {r.kind === 'order' && r.total > 0 && <span className="badge bg-ink-100 text-ink-700">{fcfa(r.total)}</span>}
                {r.signed_at && <span className="badge bg-violet-50 text-violet-700"><Icon name="pen" size={11} /> {L('Signée', 'Signed')}</span>}

                {r.rating && <span className="badge bg-gold-50 text-gold-700"><Icon name="star" size={11} /> {r.rating}/5</span>}
              </div>
            </button>
          ))}
        </div>
      )}

      {current && <RequestSheet r={current} onClose={() => setOpenId(null)} onChanged={reloadRequests} />}
    </div>
  );
}

function RequestSheet({ r, onClose, onChanged }: { r: any; onClose: () => void; onChanged: () => Promise<void> }) {
  const { L, lang, hotel } = useHotel();
  const [messages, setMessages] = useState<any[]>([]);
  const [signature, setSignature] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [refusing, setRefusing] = useState(false);
  const [confirmDone, setConfirmDone] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.from('hotel_messages').select('*').eq('request_id', r.id).order('created_at').then(({ data }) => { if (alive) setMessages(data || []); });
    if (r.signed_at) supabase.from('hotel_requests').select('signature, consent_text, proof_hash').eq('id', r.id).single().then(({ data }) => { if (alive) setSignature(data); });
    return () => { alive = false; };
  }, [r.id, r.signed_at, r.last_hotel_update_at]);

  async function setStatus(status: string, refuse_reason?: string) {
    setBusy(true);
    const { error } = await supabase.from('hotel_requests').update({ status, refuse_reason: refuse_reason || null }).eq('id', r.id);
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    notifyGuest(r.id);
    showToast(r.status === 'terminee' || r.status === 'refusee' ? L('Demande rouverte', 'Request reopened') : L('Statut mis à jour', 'Status updated'));
    setRefusing(false); setConfirmDone(false);
    await onChanged();
    if (status !== 'prise_en_charge') {
      showToast(L('Erreur ? Rouvrez-la depuis « Clôturées » pendant 15 min.', 'Mistake? Reopen it from “Closed” within 15 min.'), 'info');
      onClose();
    }
  }

  async function sendReply() {
    const body = reply.trim(); if (!body) return;
    setBusy(true);
    const { data, error } = await supabase.from('hotel_messages').insert({ request_id: r.id, hotel_id: hotel.id, body }).select().single();
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    notifyGuest(r.id);
    setMessages(m => [...m, data]); setReply('');
    showToast(L('Réponse envoyée au client', 'Reply sent to the guest'));
    onChanged();
  }

  const closed = r.status === 'terminee' || r.status === 'refusee';
  const closedAt = r.done_at || r.refused_at;
  const canReopen = closed && !r.rating && !!closedAt && Date.now() - new Date(closedAt).getTime() < 15 * 60000;
  // Une seule ligne, quantité 1, sans prix : c'est déjà le titre, on ne la répète pas.
  const lines = r.lines || [];
  const simple = lines.length === 1 && (lines[0].qty || 1) === 1 && lines[0].price == null;
  const timeline = [
    { at: r.created_at, label: L('Envoyée', 'Sent') },
    { at: r.taken_at, label: L('Prise en charge', 'Taken in charge') },
    { at: r.done_at, label: L('Terminée', 'Done') },
    { at: r.refused_at, label: L('Refusée', 'Declined') },
  ].filter(t => t.at);

  return (
    <Sheet open onClose={onClose} wide
      title={<>{L('Chambre', 'Room')} {r.room_number} · {r.title}</>}
      subtitle={<span className={'badge border ' + STATUS[r.status].tone}>{STATUS[r.status][lang]}</span>}
      footer={closed ? (canReopen && (
        <div className="space-y-2">
          <p className="text-xs text-ink-500 text-center">{L('Clôturée par erreur ? Vous pouvez la rouvrir pendant 15 minutes.', 'Closed by mistake? You can reopen it for 15 minutes.')}</p>
          <button onClick={() => setStatus('prise_en_charge')} disabled={busy} className="btn-ghost w-full"><Icon name="restore" size={16} /> {L('Rouvrir la demande', 'Reopen request')}</button>
        </div>
      )) : refusing ? (
        <div className="space-y-2">
          <input className="input-field" value={reason} onChange={e => setReason(e.target.value)} maxLength={300} autoFocus
            placeholder={L('Motif visible par le client (ex : blanchisserie fermée le dimanche)', 'Reason shown to the guest (e.g. laundry closed on Sundays)')} />
          <div className="flex gap-2">
            <button onClick={() => setRefusing(false)} className="btn-ghost">{L('Annuler', 'Cancel')}</button>
            <button onClick={() => setStatus('refusee', reason.trim())} disabled={busy || reason.trim().length < 3} className="btn-danger flex-1">{L('Refuser la demande', 'Decline request')}</button>
          </div>
        </div>
      ) : confirmDone ? (
        <div className="space-y-2 rounded-xl border-2 border-[#3A53BF] bg-[#3A53BF]/5 p-3">
          <p className="text-sm text-[#3A53BF] font-medium text-center">{L('Confirmer que la demande est terminée ? Le client sera prévenu et invité à noter le service.', 'Confirm the request is done? The guest will be told and asked to rate the service.')}</p>
          <div className="flex gap-2">
            <button onClick={() => setConfirmDone(false)} className="btn-ghost flex-1">{L('Non, pas encore', 'Not yet')}</button>
            <button onClick={() => setStatus('terminee')} disabled={busy} className="btn-primary flex-1 !bg-[#3A53BF] hover:!bg-[#31469f] !text-white !border-[#3A53BF]"><Icon name="check" size={16} /> {L('Oui, terminée', 'Yes, done')}</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {r.status === 'envoyee'
            ? <button onClick={() => setStatus('prise_en_charge')} disabled={busy} className="btn-primary w-full !py-3.5">{L('Prendre en charge', 'Take in charge')}</button>
            : <button onClick={() => setConfirmDone(true)} disabled={busy} className="btn-primary w-full !py-3.5 !bg-[#3A53BF] hover:!bg-[#31469f] !text-white !border-[#3A53BF]"><Icon name="check" size={16} /> {L('Marquer terminée…', 'Mark as done…')}</button>}
          <button onClick={() => setRefusing(true)} className="block mx-auto text-sm font-medium text-red-600 underline underline-offset-2">{L('Refuser cette demande', 'Decline this request')}</button>
        </div>
      )}
    >
      <div className="space-y-5">
        {r.comment && (
          <section className="rounded-xl border-2 border-gold-300 bg-gold-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gold-800 flex items-center gap-1.5"><Icon name="message" size={14} /> {L('Message du client', 'Guest message')}</p>
            <p className="mt-1.5 text-base text-ink-900 whitespace-pre-line">{r.comment}</p>
          </section>
        )}
        <section>
          {!simple && <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100">
            {(r.lines || []).map((l: any, i: number) => (
              <li key={i} className="flex justify-between gap-3 px-3 py-2.5 text-sm">
                <span>{l.qty > 1 && <strong>{l.qty} × </strong>}{l.name}</span>
                {l.price != null && <span className="text-ink-500 whitespace-nowrap">{fcfa(l.price * l.qty)}</span>}
              </li>
            ))}
            {r.kind === 'order' && r.total > 0 && <li className="flex justify-between px-3 py-2.5 text-sm font-semibold"><span>{L('Total', 'Total')}</span><span>{fcfa(r.total)}</span></li>}
          </ul>}
          <p className="text-xs text-ink-400 mt-2">{L('Langue du client', 'Guest language')} : {r.lang === 'en' ? 'English' : 'Français'}</p>
        </section>

        {r.signed_at && (
          <section className="rounded-xl border border-violet-200 bg-violet-50/50 p-3">
            <p className="text-sm font-semibold text-violet-900 flex items-center gap-2"><Icon name="pen" size={15} /> {L('Accord signé par', 'Signed by')} {r.signer_name}</p>
            {signature?.consent_text && <p className="text-xs text-ink-600 mt-1">« {signature.consent_text} »</p>}
            {signature?.signature && <img src={signature.signature} alt={L('Paraphe du client', 'Guest signature')} className="mt-2 h-24 bg-white rounded-lg border border-ink-100" />}
            <p className="text-[11px] text-ink-400 mt-2 break-all">{new Date(r.signed_at).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR')} · {L('Empreinte', 'Fingerprint')} {signature?.proof_hash?.slice(0, 16)}…</p>
          </section>
        )}

        <section>
          <h3 className="text-sm font-semibold text-ink-900 mb-2">{L('Suivi', 'Timeline')}</h3>
          <ol className="space-y-1.5 text-sm">
            {timeline.map(t => <li key={t.label} className="flex justify-between gap-3"><span className="text-ink-600">{t.label}</span><span className="text-ink-400">{new Date(t.at).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></li>)}
          </ol>
          {r.refuse_reason && <p className="mt-2 text-sm text-red-700">{L('Motif', 'Reason')} : {r.refuse_reason}</p>}
          {r.rating && <p className="mt-2 text-sm"><Icon name="star" size={13} className="inline text-gold-500" /> {r.rating}/5 {r.rating_comment && <>· « {r.rating_comment} »</>}</p>}
          {r.notify_channel !== 'none' && <p className="mt-2 text-xs text-ink-400">{L('Le client sera prévenu par', 'The guest will be alerted by')} {r.notify_channel === 'whatsapp' ? 'WhatsApp' : 'email'} {L("s'il ne voit pas la réponse en 30 min.", "if they don't see the reply within 30 min.")}</p>}
        </section>

        <section>
          <h3 className="text-sm font-semibold text-ink-900 mb-2">{L('Messages au client', 'Messages to the guest')}</h3>
          {messages.length === 0 && <p className="text-sm text-ink-400">{L('Aucun message pour le moment.', 'No messages yet.')}</p>}
          <div className="space-y-2">
            {messages.map(m => (
              <div key={m.id} className="ml-auto max-w-[85%] bg-ink-900 text-white rounded-2xl rounded-br-md px-3 py-2 text-sm">
                {m.body}<div className="text-[10px] text-white/50 mt-0.5 text-right">{ago(m.created_at, lang)}</div>
              </div>
            ))}
          </div>
          {!closed && (
            <form onSubmit={e => { e.preventDefault(); sendReply(); }} className="flex gap-2 mt-3">
              <input className="input-field" value={reply} onChange={e => setReply(e.target.value)} maxLength={500}
                placeholder={L('Ex : votre taxi arrive dans 10 minutes', 'E.g. your taxi arrives in 10 minutes')} />
              <button type="submit" disabled={busy || !reply.trim()} className="btn-primary !px-4" aria-label={L('Envoyer', 'Send')}><Icon name="send" size={16} /></button>
            </form>
          )}
        </section>
      </div>
    </Sheet>
  );
}
