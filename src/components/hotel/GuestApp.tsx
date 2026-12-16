'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { Sheet } from '@/components/ui';
import SignaturePad from '@/components/hotel/SignaturePad';
import PhoneInput from '@/components/PhoneInput';
import { supabase } from '@/lib/supabase';
import { ago, beep, dialOf, fcfa, getDeviceToken, itemDesc, itemName, KINDS, Lang, makeL, STATUS } from '@/lib/hotel';
import { pushSupported, subscribePush } from '@/lib/push';
import FlagSwitch from '@/components/FlagSwitch';

type Tab = 'ask' | 'order' | 'guide' | 'mine';

/**
 * Page du client, ouverte par le QR code d'une chambre (token) ou par le QR code unique de l'hôtel.
 * Pas de compte : le téléphone est reconnu par un identifiant aléatoire (30 jours).
 */
export default function GuestApp({ slug, token }: { slug: string; token: string | null }) {
  const [data, setData] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'notfound' | 'room'>('loading');
  const [lang, setLangState] = useState<Lang>('fr');
  const [device, setDevice] = useState('');
  const [tab, setTab] = useState<Tab>('ask');
  const [welcome, setWelcome] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [confirm, setConfirm] = useState<{ lines: { item: any; qty: number }[] } | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);
  const [mine, setMine] = useState<any[]>([]);
  const [rateFor, setRateFor] = useState<any>(null);
  const prevMine = useRef<Record<string, string>>({});
  const askedRating = useRef<Set<string>>(new Set());
  const L = makeL(lang);

  // Chargement de l'hôtel, de la langue et de l'identifiant du téléphone
  useEffect(() => {
    setDevice(getDeviceToken());
    (async () => {
      const { data: res, error } = await supabase.rpc('guest_hotel', { p_slug: slug, p_room_token: token });
      if (error || !res) { setState('notfound'); return; }
      if (res.error) { setState('room'); return; }
      setData(res);
      let l: Lang = res.hotel.lang === 'en' ? 'en' : 'fr';
      try {
        const saved = localStorage.getItem('outam_guest_lang');
        if (saved === 'fr' || saved === 'en') l = saved;
        else if (!navigator.language.toLowerCase().startsWith('fr')) l = 'en';
        if (!localStorage.getItem('outam_welcome_' + slug)) setWelcome(true);
      } catch { setWelcome(true); }
      setLangState(l);
      setState('ok');
    })();
  }, [slug, token]);

  const setLang = (l: Lang) => { setLangState(l); try { localStorage.setItem('outam_guest_lang', l); } catch { /* ignore */ } };

  const loadMine = useCallback(async () => {
    if (!device) return;
    const { data: rs } = await supabase.rpc('guest_requests', { p_slug: slug, p_device: device });
    const list: any[] = rs || [];
    // Changement depuis le dernier passage : son discret
    let changed = false;
    list.forEach(r => { const sig = r.status + '|' + r.messages.length; if (prevMine.current[r.id] && prevMine.current[r.id] !== sig) changed = true; prevMine.current[r.id] = sig; });
    if (changed) beep();
    setMine(list);
    // Note demandée tout de suite quand une demande passe à « Terminée »
    const toRate = list.find(r => r.status === 'terminee' && !r.rating && !askedRating.current.has(r.id));
    if (toRate) { askedRating.current.add(toRate.id); setRateFor(toRate); }
  }, [device, slug]);

  useEffect(() => {
    if (!device || state !== 'ok') return;
    loadMine();
    const t = setInterval(() => { if (document.visibilityState === 'visible') loadMine(); }, 15000);
    const onVis = () => { if (document.visibilityState === 'visible') loadMine(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [device, state, loadMine]);

  const unseen = mine.filter(r => r.last_hotel_update_at && (!r.guest_seen_at || r.guest_seen_at < r.last_hotel_update_at));

  // Le client regarde ses demandes : les réponses sont vues, pas de WhatsApp / email de secours
  useEffect(() => {
    if (tab !== 'mine' || !unseen.length || !device) return;
    supabase.rpc('guest_mark_seen', { p_device: device, p_request_ids: unseen.map(r => r.id) }).then(() => loadMine());
  }, [tab, unseen.length, device, loadMine]); // eslint-disable-line react-hooks/exhaustive-deps

  const items: any[] = data?.items || [];
  const requestTypes = items.filter(i => i.kind === 'request');
  const shop = items.filter(i => i.kind !== 'request');
  const freeKinds: string[] = data?.hotel?.free_kinds || [];
  // Groupes de la page « Commander » : Nourriture, Boissons, Room service, Services, puis par catégorie.
  // Nourriture et Boissons ont un bouton « Autre chose ? » si l'hôtel l'a activé, même sans aucun choix listé.
  const shopGroups = useMemo(() => {
    const out: { key: string; kind: string; title: string; list: any[]; free: boolean }[] = [];
    KINDS.filter(k => k.key !== 'request').forEach(k => {
      const ofKind = shop.filter(i => i.kind === k.key);
      const cats = Array.from(new Set(ofKind.map(i => i.category || '')));
      const allowFree = freeKinds.includes(k.key);
      if (!ofKind.length && allowFree) out.push({ key: k.key, kind: k.key, title: k[lang], list: [], free: true });
      cats.forEach((c, ci) => out.push({ key: k.key + '|' + c, kind: k.key, title: k[lang] + (c ? ' · ' + c : ''), list: ofKind.filter(i => (i.category || '') === c), free: allowFree && ci === cats.length - 1 }));
    });
    return out;
  }, [shop, lang, freeKinds.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const guide: any[] = (data?.hotel?.guide || []).filter((s: any) => (s.body || s.body_en || '').trim());
  const cartLines = Object.entries(cart).filter(([, q]) => q > 0).map(([id, qty]) => ({ item: items.find(i => i.id === id), qty })).filter(l => l.item);
  const cartTotal = cartLines.reduce((a, l) => a + (l.item.price || 0) * l.qty, 0);

  if (state === 'loading') return <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6]"><div className="skeleton w-48 h-8" /></div>;
  if (state !== 'ok') return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] p-6 text-center">
      <div><Icon name="qr" size={40} className="mx-auto text-ink-500" />
        <p className="font-semibold mt-3">{state === 'room' ? 'Ce QR code n’est plus actif · This QR code is no longer active' : 'Hôtel introuvable · Hotel not found'}</p>
        <p className="text-sm text-ink-500 mt-1">Demandez à la réception · Please ask reception</p></div>
    </div>
  );

  const { hotel, room } = data;
  const closed = !hotel.open;

  function closeWelcome() { setWelcome(false); try { localStorage.setItem('outam_welcome_' + slug, String(Date.now())); } catch { /* ignore */ } }

  const tabs: { key: Tab; label: string; icon: string; badge?: number; show: boolean }[] = [
    { key: 'ask', label: L('Demander', 'Ask'), icon: 'bell', show: requestTypes.length > 0 },
    { key: 'order', label: L('Commander', 'Order'), icon: 'utensils', show: shop.length > 0 || freeKinds.length > 0 },
    { key: 'guide', label: L('Livret', 'Guide'), icon: 'book', show: guide.length > 0 },
    { key: 'mine', label: L('Mes demandes', 'My requests'), icon: 'message', badge: unseen.length || undefined, show: true },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-28">
      {/* En-tête */}
      <header className="bg-ink-950 text-white px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-5">
        <div className="max-w-xl mx-auto flex items-center gap-3">
          {hotel.logo_url ? <img src={hotel.logo_url} alt="" className="w-11 h-11 rounded-xl object-cover" /> : <span className="w-11 h-11 rounded-xl bg-gold-400 text-ink-950 font-display font-bold flex items-center justify-center">{hotel.name[0]}</span>}
          <div className="min-w-0 flex-1">
            <p className="font-display font-bold truncate">{hotel.name}</p>
            <p className="text-xs text-white/70">{room ? L('Chambre ', 'Room ') + room.number : hotel.city || ''}</p>
          </div>
          <FlagSwitch lang={lang} onChange={setLang} />
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 -mt-2">
        {closed && <p className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">{L('Les demandes en ligne sont momentanément indisponibles. Merci de contacter la réception.', 'Online requests are temporarily unavailable. Please contact reception.')}{hotel.phone && <> · {hotel.phone}</>}</p>}

        {tab === 'ask' && (
          <section className="mt-5">
            <h1 className="font-display text-2xl font-bold">{L('Que pouvons-nous faire pour vous ?', 'How can we help you?')}</h1>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {requestTypes.map(it => (
                <button key={it.id} disabled={closed} onClick={() => setConfirm({ lines: [{ item: it, qty: 1 }] })} className="panel p-4 text-left min-h-[84px] hover:border-ink-300 disabled:opacity-50">
                  <span className="font-semibold text-ink-900 leading-tight block">{itemName(it, lang)}</span>
                  {itemDesc(it, lang) && <span className="text-xs text-ink-500 mt-1 block">{itemDesc(it, lang)}</span>}
                </button>
              ))}
            </div>
          </section>
        )}

        {tab === 'order' && (
          <section className="mt-5 space-y-6">
            {shopGroups.map(({ key: g, title, list, free, kind }) => (
              <div key={g}>
                <h2 className="font-display font-bold text-lg mb-2">{title}</h2>
                {list.length > 0 && <div className="panel divide-y divide-ink-100">
                  {list.map(it => {
                    const q = cart[it.id] || 0;
                    return (
                      <div key={it.id} className="flex items-center gap-3 px-4 py-3">
                        {it.image_url && <img src={it.image_url} alt="" loading="lazy" className="w-16 h-16 rounded-xl object-cover flex-shrink-0 bg-ink-50" />}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-ink-900">{itemName(it, lang)}</p>
                          {itemDesc(it, lang) && <p className="text-xs text-ink-500">{itemDesc(it, lang)}</p>}
                          <p className="text-sm font-semibold text-ink-700 mt-0.5 whitespace-nowrap">{it.price != null && fcfa(it.price)}{it.needs_consent && <span className="ml-2 text-[11px] font-medium text-violet-700">{L('signature requise', 'signature required')}</span>}</p>
                        </div>
                        {q > 0 ? (
                          <div className="flex items-center gap-2">
                            <button onClick={() => setCart({ ...cart, [it.id]: q - 1 })} className="w-10 h-10 rounded-full border border-ink-200 flex items-center justify-center" aria-label={L('Retirer', 'Remove')}><Icon name="minus" size={16} /></button>
                            <span className="w-5 text-center font-semibold tabular-nums">{q}</span>
                            <button onClick={() => setCart({ ...cart, [it.id]: q + 1 })} className="w-10 h-10 rounded-full bg-ink-900 text-white flex items-center justify-center" aria-label={L('Ajouter', 'Add')}><Icon name="plus" size={16} /></button>
                          </div>
                        ) : (
                          <button disabled={closed} onClick={() => setCart({ ...cart, [it.id]: 1 })} className="btn-ghost !rounded-full !px-4 min-h-[40px]">{L('Ajouter', 'Add')}</button>
                        )}
                      </div>
                    );
                  })}
                </div>}
                {free && (
                  <button disabled={closed} onClick={() => setConfirm({ lines: [{ item: { id: 'free-' + kind, free: kind, name: kind === 'meal' ? 'Nourriture' : 'Boisson', name_en: kind === 'meal' ? 'Food' : 'Drink', price: null }, qty: 1 }] })}
                    className="w-full mt-2 panel p-4 flex items-center gap-3 text-left border-dashed hover:border-ink-300 disabled:opacity-50">
                    <Icon name="edit" size={18} className="text-ink-500" />
                    <span className="flex-1 text-sm"><b className="text-ink-900">{L('Autre chose ?', 'Something else?')}</b> <span className="text-ink-500">{kind === 'meal' ? L('Écrivez ce que vous souhaitez manger.', 'Write what you would like to eat.') : L('Écrivez ce que vous souhaitez boire.', 'Write what you would like to drink.')}</span></span>
                  </button>
                )}
              </div>
            ))}
          </section>
        )}

        {tab === 'guide' && <GuideView guide={guide} lang={lang} hotel={hotel} onLang={setLang} />}

        {tab === 'mine' && (
          <section className="mt-5 space-y-3">
            <h1 className="font-display text-2xl font-bold">{L('Mes demandes', 'My requests')}</h1>
            {mine.length === 0 && <p className="text-sm text-ink-500">{L('Vous n’avez encore rien demandé.', 'You haven’t asked for anything yet.')}</p>}
            {mine.map(r => <RequestCard key={r.id} r={r} lang={lang} onRate={() => setRateFor(r)} />)}
          </section>
        )}
      </main>

      {/* Panier */}
      {tab === 'order' && cartLines.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] px-4 z-30">
          <button onClick={() => setConfirm({ lines: cartLines })} className="btn-gold w-full max-w-xl mx-auto flex !py-4 shadow-xl">
            <Icon name="cart" size={18} /> {L('Commander', 'Order')} · {fcfa(cartTotal)}
          </button>
        </div>
      )}

      {/* Onglets */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-ink-100 pb-safe">
        <div className="flex max-w-xl mx-auto">
          {tabs.filter(t => t.show).map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} aria-current={tab === t.key ? 'page' : undefined} className={'relative flex-1 flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] min-h-[56px] ' + (tab === t.key ? 'text-ink-950 font-semibold' : 'text-ink-500 font-medium')}>
              <span className={'absolute top-0 h-[3px] w-8 rounded-b-full ' + (tab === t.key ? 'bg-ink-950' : '')} />
              <span className="relative"><Icon name={t.icon} size={22} />{t.badge && <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-700 text-white text-[9px] font-bold flex items-center justify-center">{t.badge}</span>}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {welcome && <WelcomeSheet hotel={hotel} room={room} guide={guide} lang={lang} onLang={setLang} onClose={closeWelcome} />}

      {confirm && (
        <ConfirmSheet lines={confirm.lines} lang={lang} hotel={hotel} slug={slug} token={token} device={device} roomHint={room?.number}
          onClose={() => setConfirm(null)}
          onSent={(id) => { setConfirm(null); setCart({}); setSentId(id); loadMine(); }} />
      )}

      {sentId && <SentSheet id={sentId} device={device} lang={lang} onClose={() => { setSentId(null); setTab('mine'); }} />}

      {rateFor && <RateSheet r={rateFor} device={device} lang={lang} onClose={() => setRateFor(null)} onDone={() => { setRateFor(null); loadMine(); }} />}
    </div>
  );
}

export function GuideView({ guide, lang, hotel, onLang }: { guide: any[]; lang: Lang; hotel: any; onLang?: (l: Lang) => void }) {
  const L = makeL(lang);
  return (
    <section className="mt-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">{L("Livret d'accueil", 'Welcome guide')}</h1>
        {onLang && <FlagSwitch lang={lang} onChange={onLang} light />}
      </div>
      {guide.map((s, i) => (
        <div key={i} className={'panel p-4 ' + (s.key === 'wifi' ? 'border-gold-600 bg-gold-50/50' : '')}>
          <h2 className="font-semibold flex items-center gap-2">{s.key === 'wifi' && <Icon name="wifi" size={16} />}{(lang === 'en' && s.title_en) || s.title}</h2>
          <p className="text-sm text-ink-700 mt-1 whitespace-pre-line">{(lang === 'en' && s.body_en) || s.body}</p>
        </div>
      ))}
      {hotel.phone && <p className="text-sm text-ink-500">{L('Réception', 'Reception')} : {hotel.phone}</p>}
    </section>
  );
}

function WelcomeSheet({ hotel, room, guide, lang, onLang, onClose }: any) {
  const L = makeL(lang);
  return (
    <Sheet open onClose={onClose} title={L('Bienvenue à ', 'Welcome to ') + hotel.name} subtitle={room ? L('Chambre ', 'Room ') + room.number : undefined}
      footer={<button onClick={onClose} className="btn-primary w-full !py-3.5">{L('Commencer', 'Get started')}</button>}>
      <p className="text-sm text-ink-600 mb-4">{L('Depuis cette page, demandez ce dont vous avez besoin, commandez en chambre et suivez la réponse de la réception. Sans application, sans compte.', 'From this page, ask for what you need, order to your room and follow reception’s reply. No app, no account.')}</p>
      <GuideView guide={guide.slice(0, 6)} lang={lang} hotel={hotel} onLang={onLang} />
    </Sheet>
  );
}

function RequestCard({ r, lang, onRate }: { r: any; lang: Lang; onRate: () => void }) {
  const L = makeL(lang);
  const steps = ['envoyee', 'prise_en_charge', 'terminee'];
  const idx = r.status === 'refusee' ? -1 : steps.indexOf(r.status);
  return (
    <div className="panel p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-ink-900">{lang === 'en' && r.lines?.[0]?.name_en ? r.lines[0].name_en + (r.lines.length > 1 ? ' +' + (r.lines.length - 1) : '') : r.title}</p>
          <p className="text-xs text-ink-500">{L('Chambre ', 'Room ')}{r.room_number} · {ago(r.created_at, lang)}{r.kind === 'order' && r.total > 0 && <> · {fcfa(r.total)}</>}</p>
        </div>
        <span className={'badge border ' + STATUS[r.status].tone}>{STATUS[r.status][lang]}</span>
      </div>
      {idx >= 0 && (
        <div className="flex gap-1.5 mt-3">{steps.map((s, i) => <span key={s} className={'h-1.5 flex-1 rounded-full ' + (i <= idx ? 'bg-emerald-600' : 'bg-ink-100')} />)}</div>
      )}
      {r.status === 'refusee' && r.refuse_reason && <p className="mt-3 text-sm text-red-700">{L('Motif', 'Reason')} : {r.refuse_reason}</p>}
      {r.messages?.map((m: any, i: number) => (
        <div key={i} className="mt-3 bg-ink-50 rounded-2xl rounded-tl-md px-3 py-2 text-sm">
          <span className="text-[11px] font-semibold text-ink-500 block">{L('Réception', 'Reception')} · {ago(m.created_at, lang)}</span>{m.body}
        </div>
      ))}
      {r.status === 'terminee' && (r.rating
        ? <p className="mt-3 text-sm text-ink-500 flex items-center gap-1"><Icon name="star" size={14} className="text-gold-600 fill-current" /> {L('Votre note', 'Your rating')} : {r.rating}/5</p>
        : <button onClick={onRate} className="btn-gold w-full mt-3"><Icon name="star" size={16} /> {L('Noter ce service', 'Rate this service')}</button>)}
    </div>
  );
}

const ERRORS: Record<string, [string, string]> = {
  room_mismatch: ['Ce numéro ne correspond pas à la chambre de ce QR code.', 'This number does not match this QR code’s room.'],
  room_unknown: ['Ce numéro de chambre n’existe pas dans cet hôtel.', 'This room number does not exist in this hotel.'],
  room_required: ['Indiquez votre numéro de chambre.', 'Enter your room number.'],
  signature_required: ['Nom, prénom et paraphe sont obligatoires pour cette demande.', 'Full name and signature are required for this request.'],
  hotel_closed: ['Les demandes en ligne sont indisponibles. Contactez la réception.', 'Online requests are unavailable. Please contact reception.'],
  too_many: ['Trop de demandes envoyées. Réessayez dans un moment.', 'Too many requests sent. Please try again later.'],
  item_unavailable: ['Un élément n’est plus disponible.', 'An item is no longer available.'],
  comment_required: ['Écrivez ce que vous souhaitez.', 'Write what you would like.'],
};

function ConfirmSheet({ lines, lang, hotel, slug, token, device, roomHint, onClose, onSent }: any) {
  const L = makeL(lang);
  const [room, setRoom] = useState('');
  const [comment, setComment] = useState('');
  const [signer, setSigner] = useState('');
  const [signature, setSignature] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const total = lines.reduce((a: number, l: any) => a + (l.item.price || 0) * l.qty, 0);
  const needsConsent = lines.some((l: any) => l.item.needs_consent);
  const isFree = lines.some((l: any) => l.item.free);
  const consentText = total > 0
    ? L('J’accepte que ' + fcfa(total) + ' soient ajoutés à ma note de l’hôtel ' + hotel.name + '.', 'I agree that ' + fcfa(total) + ' will be added to my bill at ' + hotel.name + '.')
    : L('Je confirme cette demande auprès de l’hôtel ' + hotel.name + '.', 'I confirm this request to ' + hotel.name + '.');

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!room.trim()) { setError(ERRORS.room_required[lang === 'en' ? 1 : 0]); return; }
    if (isFree && comment.trim().length < 2) { setError(ERRORS.comment_required[lang === 'en' ? 1 : 0]); return; }
    if (needsConsent && (signer.trim().length < 3 || !signature)) { setError(ERRORS.signature_required[lang === 'en' ? 1 : 0]); return; }
    setBusy(true);
    const { data, error: err } = await supabase.rpc('guest_submit', {
      p_slug: slug, p_room_token: token, p_room_number: room.trim(), p_device: device,
      p_lines: lines.map((l: any) => (l.item.free ? { free: l.item.free } : { item_id: l.item.id, qty: l.qty })), p_comment: comment.trim() || null,
      p_signer_name: needsConsent ? signer.trim() : null, p_signature: needsConsent ? signature : null,
      p_consent_text: needsConsent ? consentText : null, p_lang: lang,
    });
    setBusy(false);
    if (err || !data) { setError(err?.message || 'Erreur'); return; }
    if (data.error) { const m = ERRORS[data.error]; setError(m ? m[lang === 'en' ? 1 : 0] : data.error); return; }
    // Prévient le gérant sur son téléphone (sans attendre : la relance automatique prend le relais en cas d'échec).
    fetch('/api/hotel/new-request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request_id: data.id }), keepalive: true }).catch(() => {});
    onSent(data.id);
  }

  return (
    <Sheet open onClose={onClose} title={total > 0 ? L('Confirmer la commande', 'Confirm your order') : L('Confirmer la demande', 'Confirm your request')}
      footer={<button form="confirm-form" type="submit" disabled={busy} className="btn-primary w-full !py-3.5"><Icon name="send" size={16} /> {busy ? '…' : L('Envoyer', 'Send')}</button>}>
      <form id="confirm-form" onSubmit={send} className="space-y-4">
        <ul className="rounded-xl border border-ink-100 divide-y divide-ink-100 text-sm">
          {lines.map((l: any) => (
            <li key={l.item.id} className="flex justify-between gap-3 px-3 py-2.5"><span>{l.qty > 1 && <strong>{l.qty} × </strong>}{itemName(l.item, lang)}</span>{l.item.price != null && <span className="whitespace-nowrap">{fcfa(l.item.price * l.qty)}</span>}</li>
          ))}
          {total > 0 && <li className="flex justify-between px-3 py-2.5 font-semibold"><span>Total</span><span>{fcfa(total)}</span></li>}
        </ul>
        {isFree
          ? <div><label className="field-label">{L('Que souhaitez-vous ? *', 'What would you like? *')}</label><textarea className="input-field" rows={3} value={comment} onChange={e => setComment(e.target.value)} maxLength={500} autoFocus required
              placeholder={lines[0].item.free === 'meal' ? L('Ex : une omelette et du pain, sans piment', 'E.g. an omelette and bread, not spicy') : L('Ex : 2 bouteilles d’eau fraîche et un jus de bissap', 'E.g. 2 bottles of cold water and a bissap juice')} /></div>
          : <div><label className="field-label">{L('Précision (facultatif)', 'Details (optional)')}</label><textarea className="input-field" rows={2} value={comment} onChange={e => setComment(e.target.value)} maxLength={500} placeholder={L('Ex : 2 serviettes de bain', 'E.g. 2 bath towels')} /></div>}
        <div>
          <label className="field-label">{L('Confirmez avec votre numéro de chambre *', 'Confirm with your room number *')}</label>
          <input className="input-field !text-lg font-semibold tracking-wider" value={room} onChange={e => setRoom(e.target.value)} maxLength={20} placeholder={roomHint ? '•••' : '104'} autoComplete="off" required />
        </div>
        {needsConsent && (
          <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-3 space-y-3">
            <p className="text-sm font-semibold text-violet-900 flex items-center gap-2"><Icon name="pen" size={15} /> {L('Accord explicite', 'Explicit consent')}</p>
            <p className="text-sm text-ink-700">{consentText}</p>
            <div><label className="field-label">{L('Prénom et nom *', 'First and last name *')}</label><input className="input-field" value={signer} onChange={e => setSigner(e.target.value)} maxLength={120} autoComplete="name" /></div>
            <SignaturePad onChange={setSignature} clearLabel={L('Effacer', 'Clear')} hint={L('Signez ici avec le doigt', 'Sign here with your finger')} />
            <p className="text-[11px] text-ink-500">{L('Votre signature, l’heure et cette demande sont enregistrées comme preuve de votre accord.', 'Your signature, the time and this request are recorded as proof of your consent.')}</p>
          </div>
        )}
        {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
      </form>
    </Sheet>
  );
}

// Le canal choisi est retenu sur ce téléphone pendant tout le séjour : on ne le redemande pas à chaque demande.
const NOTIFY_KEY = 'outam_guest_notify';
const NOTIFY_TTL = 30 * 864e5;
type NotifyPref = { channel: 'whatsapp' | 'email'; contact: string; at: number };
function loadNotifyPref(): NotifyPref | null {
  try {
    const p = JSON.parse(localStorage.getItem(NOTIFY_KEY) || 'null');
    if (p && (p.channel === 'whatsapp' || p.channel === 'email') && p.contact && Date.now() - p.at < NOTIFY_TTL) return p;
  } catch { /* stockage indisponible */ }
  return null;
}
function saveNotifyPref(p: NotifyPref) { try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(p)); } catch { /* ignore */ } }

function SentSheet({ id, device, lang, onClose }: { id: string; device: string; lang: Lang; onClose: () => void }) {
  const L = makeL(lang);
  const [saved, setSaved] = useState<NotifyPref | null>(null);
  const [editing, setEditing] = useState(false);
  const [channel, setChannel] = useState<'whatsapp' | 'email' | null>(null);
  const [country, setCountry] = useState('SN');
  const [num, setNum] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [push, setPush] = useState<'hidden' | 'ask' | 'on' | 'denied'>('hidden');

  // Notifications navigateur : déjà acceptées → on (ré)abonne sans rien demander ; sinon on propose le bouton.
  useEffect(() => {
    if (!pushSupported()) return;
    if (Notification.permission === 'denied') { setPush('denied'); return; }
    if (Notification.permission === 'granted') { subscribePush(device, false).then(ok => setPush(ok ? 'on' : 'ask')); return; }
    setPush('ask');
  }, [device]);

  async function enablePush() {
    const ok = await subscribePush(device, true);
    setPush(ok ? 'on' : (typeof Notification !== 'undefined' && Notification.permission === 'denied' ? 'denied' : 'ask'));
  }

  // Canal déjà connu sur ce téléphone : on l'applique à cette demande sans rien redemander
  useEffect(() => {
    const p = loadNotifyPref();
    if (!p) { setEditing(true); return; }
    setSaved(p);
    supabase.rpc('guest_set_notify', { p_device: device, p_request_id: id, p_channel: p.channel, p_contact: p.contact })
      .then(({ data }) => { if (!data) { setSaved(null); setEditing(true); } });
  }, [device, id]);

  async function save() {
    if (!editing) { onClose(); return; }
    if (!channel) { setError(L('Choisissez WhatsApp ou email.', 'Choose WhatsApp or email.')); return; }
    const contact = channel === 'whatsapp' ? dialOf(country) + num.replace(/\D/g, '').replace(/^0+/, '') : email.trim().toLowerCase();
    if (channel === 'whatsapp' && !/^\+\d{8,15}$/.test(contact)) { setError(L('Numéro invalide.', 'Invalid number.')); return; }
    if (channel === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) { setError(L('Adresse email invalide.', 'Invalid email address.')); return; }
    setBusy(true);
    const { data } = await supabase.rpc('guest_set_notify', { p_device: device, p_request_id: id, p_channel: channel, p_contact: contact });
    setBusy(false);
    if (!data) { setError(channel === 'whatsapp' ? L('Numéro invalide.', 'Invalid number.') : L('Adresse email invalide.', 'Invalid email address.')); return; }
    saveNotifyPref({ channel, contact, at: Date.now() });
    onClose();
  }

  return (
    <Sheet open onClose={onClose} title={L('Demande envoyée', 'Request sent')}
      footer={<button onClick={save} disabled={busy} className="btn-primary w-full !py-3.5">{editing ? L('Valider', 'Confirm') : L('Compris', 'Got it')}</button>}>
      <div className="space-y-4">
        <div className="flex gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
          <Icon name="clock" size={20} className="text-emerald-700" />
          <p className="text-sm text-emerald-900"><strong>{L('Revenez voir le statut de votre demande dans 10 minutes', 'Come back to check your request in 10 minutes')}</strong>{L(' sur cette page (rescannez le QR code si besoin).', ' on this page (scan the QR code again if needed).')}</p>
        </div>

        {push === 'ask' && (
          <button type="button" onClick={enablePush} className="w-full flex items-center gap-3 p-3 rounded-xl border border-ink-200 text-left hover:bg-ink-50">
            <Icon name="bell" size={20} className="text-ink-700" />
            <span className="flex-1 text-sm"><b className="text-ink-900">{L('Activer les notifications', 'Turn on notifications')}</b><br /><span className="text-ink-500">{L('Soyez prévenu sur ce téléphone dès que l’hôtel répond.', 'Get an alert on this phone as soon as the hotel replies.')}</span></span>
          </button>
        )}
        {push === 'on' && (
          <p className="flex items-center gap-2 text-sm text-emerald-800"><Icon name="bell" size={16} />{L('Notifications activées sur ce téléphone.', 'Notifications are on for this phone.')}</p>
        )}

        {!editing && saved && (
          <div className="flex items-start gap-3 p-3 rounded-xl bg-ink-50">
            <Icon name={saved.channel === 'whatsapp' ? 'message' : 'mail'} size={18} className="text-ink-500 mt-0.5" />
            <p className="text-sm text-ink-700 flex-1">
              {L('Si vous ne voyez pas la réponse de l’hôtel, nous vous l’envoyons par ', 'If you miss the hotel’s reply, we send it to you by ')}
              {saved.channel === 'whatsapp' ? 'WhatsApp' : 'email'} : <b className="break-all">{saved.contact}</b>
            </p>
            <button type="button" onClick={() => { setEditing(true); setChannel(saved.channel); if (saved.channel === 'email') setEmail(saved.contact); }} className="text-sm font-semibold text-ink-900 underline underline-offset-2">{L('Modifier', 'Change')}</button>
          </div>
        )}

        {editing && (
          <>
            <div>
              <p className="text-sm font-semibold text-ink-900">{L('Comment vous prévenir si vous ne voyez pas la réponse ?', 'How should we alert you if you miss the reply?')}</p>
              <p className="text-xs text-ink-500 mt-0.5">{L('Si vous n’avez pas vu la réponse de l’hôtel 30 minutes après, nous vous l’envoyons. Vous ne le choisissez qu’une fois pour votre séjour.', 'If you haven’t seen the hotel’s reply 30 minutes later, we send it to you. You only choose this once for your stay.')}</p>
              <div className="grid grid-cols-2 gap-2 mt-3">
                {([['whatsapp', 'WhatsApp', 'message'], ['email', 'Email', 'mail']] as const).map(([k, label, icon]) => (
                  <button key={k} type="button" onClick={() => { setChannel(k); setError(''); }} className={'chip justify-center gap-2 min-h-[44px] ' + (channel === k ? 'chip-on' : 'chip-off')}><Icon name={icon} size={16} />{label}</button>
                ))}
              </div>
            </div>
            {channel === 'whatsapp' && (
              <div>
                <label className="field-label">{L('Votre numéro WhatsApp, avec l’indicatif', 'Your WhatsApp number, with country code')}</label>
                <PhoneInput country={country} onCountry={setCountry} value={num} onChange={setNum} lang={lang} />
              </div>
            )}
            {channel === 'email' && (
              <div>
                <label className="field-label">{L('Votre adresse email', 'Your email address')}</label>
                <input className="input-field" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nom@exemple.com" autoComplete="email" />
              </div>
            )}
            {error && <p className="text-red-700 text-sm">{error}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}

function RateSheet({ r, device, lang, onClose, onDone }: { r: any; device: string; lang: Lang; onClose: () => void; onDone: () => void }) {
  const L = makeL(lang);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!rating) return;
    setBusy(true);
    await supabase.rpc('guest_rate', { p_device: device, p_request_id: r.id, p_rating: rating, p_comment: comment.trim() || null });
    setBusy(false); onDone();
  }
  return (
    <Sheet open onClose={onClose} title={L('Votre demande est terminée', 'Your request is done')} subtitle={r.title}
      footer={<button onClick={send} disabled={!rating || busy} className="btn-gold w-full !py-3.5">{L('Envoyer ma note', 'Send my rating')}</button>}>
      <p className="text-sm text-ink-600">{L('Comment s’est passé ce service ?', 'How was this service?')}</p>
      <div className="flex justify-center gap-2 my-4">
        {[1, 2, 3, 4, 5].map(i => (
          <button key={i} onClick={() => setRating(i)} className="w-12 h-12 flex items-center justify-center" aria-label={i + '/5'}>
            <Icon name="star" size={36} className={i <= rating ? 'text-gold-600 fill-current' : 'text-ink-200'} strokeWidth={1.5} />
          </button>
        ))}
      </div>
      <textarea className="input-field" rows={2} value={comment} onChange={e => setComment(e.target.value)} maxLength={500} placeholder={L('Un commentaire ? (facultatif)', 'Any comment? (optional)')} />
    </Sheet>
  );
}

