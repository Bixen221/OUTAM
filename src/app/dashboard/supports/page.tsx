'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/dashboard-context';
import { showToast } from '@/lib/toast';
import { QR_KITS_OFFERED, isSubscribed } from '@/lib/plans';
import { SUPPORT_STATUS, SUPPORT_STEPS, fcfa, itemsSummary, supportCount } from '@/lib/supports';
import Icon from '@/components/Icon';
import { FullPhoneInput } from '@/components/PhoneInput';
import { EmptyState, PageHeader, Sheet } from '@/components/ui';

const MAX_QTY = 500;
const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export default function SupportsPage() {
  const { restaurant, qrUrl } = useDashboard();
  const [models, setModels] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [step, setStep] = useState<'closed' | 'form' | 'done'>('closed');
  const [form, setForm] = useState({ contact_name: '', phone: '', address: '', note: '' });
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [cancelId, setCancelId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [m, o] = await Promise.all([
      supabase.from('support_models').select('*').eq('active', true).order('sort').order('created_at'),
      supabase.from('support_orders').select('*').order('created_at', { ascending: false }).limit(50),
    ]);
    if (m.error) setLoadError(true);
    setModels(m.data || []);
    setOrders(o.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  // Coordonnées préremplies depuis le profil du restaurant
  useEffect(() => {
    if (!restaurant) return;
    setForm(f => ({
      ...f,
      contact_name: f.contact_name || restaurant.name || '',
      phone: f.phone || restaurant.phone || '',
      address: f.address || [restaurant.address, restaurant.city].filter(Boolean).join(', '),
    }));
  }, [restaurant]);

  const lines = useMemo(() => (models || []).filter(m => cart[m.id] > 0).map(m => ({ ...m, qty: cart[m.id] })), [models, cart]);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);

  const setQty = (id: string, q: number) => setCart(c => ({ ...c, [id]: Math.max(0, Math.min(MAX_QTY, Math.round(q) || 0)) }));

  async function send() {
    setFormError('');
    if (!form.contact_name.trim() || !form.address.trim() || form.phone.replace(/\D/g, '').length < 7) {
      setFormError('Indiquez un nom, un numéro de téléphone et une adresse de livraison.');
      return;
    }
    setSending(true);
    const { data, error } = await supabase.rpc('place_support_order', {
      p_items: lines.map(l => ({ model_id: l.id, qty: l.qty })),
      p_contact_name: form.contact_name, p_phone: form.phone, p_address: form.address, p_note: form.note,
    });
    setSending(false);
    if (error || !data?.ok) {
      const code = data?.error;
      setFormError(code === 'model_unavailable'
        ? 'Un des supports choisis n’est plus disponible. Fermez cette fenêtre et vérifiez votre sélection.'
        : 'La commande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.');
      if (code === 'model_unavailable') load();
      return;
    }
    // Prévenir OUTAM par email (sans bloquer le restaurant si l'envoi échoue)
    const { data: s } = await supabase.auth.getSession();
    fetch('/api/supports/notify', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (s.session?.access_token || '') },
      body: JSON.stringify({ id: data.id }),
    }).catch(() => {});
    setCart({});
    setForm(f => ({ ...f, note: '' }));
    setStep('done');
    load();
  }

  async function cancel(id: string) {
    const { data, error } = await supabase.rpc('cancel_support_order', { p_id: id });
    setCancelId(null);
    if (error || !data?.ok) { showToast('Cette commande ne peut plus être annulée. Contactez OUTAM.', 'error'); load(); return; }
    showToast('Commande annulée');
    load();
  }

  const subscribed = isSubscribed(restaurant);

  return (
    <div className={count > 0 ? 'pb-24 lg:pb-20' : ''}>
      <PageHeader
        title="Commander des supports"
        subtitle="Votre QR code imprimé sur un support solide, livré à votre restaurant."
      />

      {/* Comment ça marche */}
      <ol className="grid sm:grid-cols-3 gap-2 mb-5">
        {[
          { t: 'Choisissez', d: 'Les supports et la quantité.' },
          { t: 'Indiquez où livrer', d: 'Vos coordonnées sont déjà remplies.' },
          { t: 'OUTAM vous appelle', d: 'Pour confirmer. Rien à payer maintenant.' },
        ].map((s, i) => (
          <li key={s.t} className="panel p-3.5 flex items-start gap-3">
            <span className="w-7 h-7 rounded-full bg-ink-950 text-gold-400 text-sm font-bold flex items-center justify-center flex-shrink-0" aria-hidden>{i + 1}</span>
            <div><p className="text-sm font-semibold text-ink-900">{s.t}</p><p className="text-xs text-ink-500 mt-0.5">{s.d}</p></div>
          </li>
        ))}
      </ol>

      <div className="rounded-2xl bg-ink-950 text-white p-4 mb-6 flex items-start gap-3">
        <Icon name="qr" size={20} className="text-gold-400 mt-0.5" />
        <p className="text-sm text-white/80 leading-relaxed">
          {subscribed
            ? <>Votre abonnement inclut <strong className="text-gold-400">{QR_KITS_OFFERED} autocollants QR offerts</strong>, remis par OUTAM. Commandez ici si vous en voulez plus ou d&apos;autres supports.</>
            : <>Avec l&apos;abonnement sans pub, <strong className="text-gold-400">{QR_KITS_OFFERED} autocollants QR sont offerts</strong>. Vous pouvez aussi commander des supports dès maintenant.</>}
        </p>
      </div>

      {/* Catalogue */}
      <h2 className="font-display font-bold text-lg text-ink-900 mb-3">Nos supports</h2>
      {models === null ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[1, 2, 3].map(i => <div key={i} className="skeleton h-80" />)}</div>
      ) : loadError ? (
        <EmptyState icon="qr" title="Commande bientôt disponible" text="La commande de supports n'est pas encore ouverte. Contactez OUTAM sur WhatsApp en attendant." />
      ) : models.length === 0 ? (
        <EmptyState icon="qr" title="Aucun support pour le moment" text="OUTAM ajoute bientôt ses supports. Revenez plus tard." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {models.map(m => {
            const q = cart[m.id] || 0;
            return (
              <div key={m.id} className={'panel overflow-hidden flex flex-col transition-all ' + (q > 0 ? 'ring-2 ring-ink-900' : '')}>
                <div className="relative aspect-[4/3] bg-ink-100 flex items-center justify-center overflow-hidden">
                  {m.image_url ? (
                    <>
                      <img src={m.image_url} alt={m.name} className="w-full h-full object-cover" />
                      <span className="absolute bottom-2 left-2 badge bg-white text-ink-700">Exemple, imprimé avec votre QR code</span>
                    </>
                  ) : qrUrl ? (
                    <>
                      <img src={qrUrl} alt={'Aperçu de votre QR code sur : ' + m.name} className="h-[88%] w-auto object-contain drop-shadow-lg" />
                      <span className="absolute bottom-2 left-2 badge bg-white text-ink-700">Avec votre QR code</span>
                    </>
                  ) : <Icon name="qr" size={40} className="text-ink-400" />}
                  {q > 0 && <span className="absolute top-2 right-2 badge bg-ink-950 text-white !text-xs !px-2.5 !py-1"><Icon name="check" size={12} /> {q} choisi{q > 1 ? 's' : ''}</span>}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="font-semibold text-ink-900">{m.name}</p>
                  {m.description && <p className="text-sm text-ink-500 mt-1 leading-relaxed flex-1">{m.description}</p>}
                  <div className="flex items-baseline gap-2 mt-3">
                    <p className="font-display font-bold text-xl text-ink-900">{fcfa(m.price)}</p>
                    <span className="text-xs text-ink-500">la pièce</span>
                    {m.provisional && <span className="badge bg-ink-100 text-ink-600 ml-auto">Prix indicatif</span>}
                  </div>
                  <div className="mt-3">
                    {q === 0 ? (
                      <button type="button" onClick={() => setQty(m.id, 1)} className="btn-primary w-full"><Icon name="plus" size={16} /> Ajouter</button>
                    ) : (
                      <div className="flex items-center gap-2" role="group" aria-label={'Quantité de ' + m.name}>
                        <button type="button" onClick={() => setQty(m.id, q - 1)} className="w-12 h-12 rounded-xl border border-ink-200 bg-white flex items-center justify-center text-ink-900 hover:border-ink-900 active:scale-95" aria-label={q === 1 ? 'Retirer ' + m.name : 'Un de moins'}>
                          <Icon name={q === 1 ? 'trash' : 'minus'} size={18} />
                        </button>
                        <input
                          type="number" inputMode="numeric" min={0} max={MAX_QTY} value={q}
                          onChange={e => setQty(m.id, Number(e.target.value))}
                          className="input-field !py-2.5 text-center font-bold text-lg flex-1 min-w-0 tabular-nums"
                          aria-label={'Quantité de ' + m.name}
                        />
                        <button type="button" onClick={() => setQty(m.id, q + 1)} className="w-12 h-12 rounded-xl bg-ink-900 text-white flex items-center justify-center hover:bg-ink-700 active:scale-95" aria-label="Un de plus">
                          <Icon name="plus" size={18} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mes commandes */}
      {orders.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display font-bold text-lg text-ink-900 mb-3">Mes commandes</h2>
          <div className="space-y-3">
            {orders.map(o => {
              const st = SUPPORT_STATUS[o.status] || SUPPORT_STATUS.nouvelle;
              const idx = SUPPORT_STEPS.indexOf(o.status);
              return (
                <div key={o.id} className="panel p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink-900">{itemsSummary(o.items)}</p>
                      <p className="text-xs text-ink-500 mt-0.5">Commandée le {fmtDate(o.created_at)} · {supportCount(o.items)} support{supportCount(o.items) > 1 ? 's' : ''} · {fcfa(o.total)}</p>
                    </div>
                    <span className={'badge ' + st.cls}>{st.label}</span>
                  </div>
                  {o.status !== 'annulee' && (
                    <ol className="flex items-center gap-1.5 mt-3" aria-label="Avancement de la commande">
                      {SUPPORT_STEPS.map((s, i) => (
                        <li key={s} className="flex-1">
                          <div className={'h-1.5 rounded-full ' + (i <= idx ? 'bg-ink-900' : 'bg-ink-100')} />
                          <p className={'text-[10px] mt-1 ' + (i <= idx ? 'text-ink-900 font-semibold' : 'text-ink-500')}>{SUPPORT_STATUS[s].label}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                  <p className="text-sm text-ink-600 mt-3">{st.help}</p>
                  {o.admin_note && (
                    <div className="mt-3 rounded-xl bg-ink-50 border border-ink-100 p-3">
                      <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide">Message d&apos;OUTAM</p>
                      <p className="text-sm text-ink-800 mt-0.5 whitespace-pre-line">{o.admin_note}</p>
                    </div>
                  )}
                  {o.status === 'nouvelle' && (
                    cancelId === o.id ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-sm text-ink-700">Annuler cette commande ?</span>
                        <button type="button" onClick={() => cancel(o.id)} className="btn-danger !py-2">Oui, annuler</button>
                        <button type="button" onClick={() => setCancelId(null)} className="btn-ghost !py-2">Non, la garder</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setCancelId(o.id)} className="mt-3 text-sm text-ink-600 underline hover:text-red-700">Annuler la commande</button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Barre récapitulative */}
      {count > 0 && (
        <div className="fixed inset-x-0 z-30 px-3 bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-6 lg:left-64">
          <div className="max-w-xl mx-auto rounded-2xl bg-ink-950 text-white shadow-2xl p-3 pl-4 flex items-center gap-3 animate-fade-up">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-white/70">{count} support{count > 1 ? 's' : ''}</p>
              <p className="font-display font-bold text-lg leading-tight text-gold-400">{fcfa(total)}</p>
            </div>
            <button type="button" onClick={() => { setFormError(''); setStep('form'); }} className="btn-gold">Commander</button>
          </div>
        </div>
      )}

      {/* Livraison et confirmation */}
      <Sheet
        open={step !== 'closed'}
        onClose={() => setStep('closed')}
        title={step === 'done' ? 'Commande envoyée' : 'Où livrer vos supports ?'}
        subtitle={step === 'done' ? undefined : 'Vérifiez vos coordonnées, OUTAM vous appelle pour confirmer.'}
        footer={step === 'done' ? (
          <button type="button" onClick={() => setStep('closed')} className="btn-primary w-full">Fermer</button>
        ) : (
          <div className="space-y-2">
            {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
            <button type="button" onClick={send} disabled={sending || count === 0} className="btn-gold w-full !py-3.5 !text-base">
              {sending ? 'Envoi…' : 'Envoyer la commande · ' + fcfa(total)}
            </button>
          </div>
        )}
      >
        {step === 'done' ? (
          <div className="text-center py-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-3"><Icon name="check" size={28} /></div>
            <p className="font-semibold text-ink-900">Merci, votre commande est bien reçue.</p>
            <p className="text-sm text-ink-600 mt-2 max-w-sm mx-auto">OUTAM vous appelle au <strong>{form.phone}</strong> pour confirmer la livraison et le paiement. Suivez l&apos;avancement dans « Mes commandes ».</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-ink-50 border border-ink-100 p-3.5">
              <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide mb-2">Votre commande</p>
              <ul className="space-y-1.5">
                {lines.map(l => (
                  <li key={l.id} className="flex justify-between gap-3 text-sm">
                    <span className="text-ink-800">{l.qty} x {l.name}</span>
                    <span className="font-semibold text-ink-900 tabular-nums">{fcfa(l.qty * l.price)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex justify-between gap-3 mt-2 pt-2 border-t border-ink-200">
                <span className="font-semibold text-ink-900">Total</span>
                <span className="font-display font-bold text-ink-900 tabular-nums">{fcfa(total)}</span>
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="sp-name">Nom du contact</label>
              <input id="sp-name" className="input-field" value={form.contact_name} onChange={e => setForm({ ...form, contact_name: e.target.value })} autoComplete="name" />
            </div>
            <div>
              <p className="field-label">Téléphone</p>
              <FullPhoneInput key={restaurant?.id || 'p'} value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v }))} />
            </div>
            <div>
              <label className="field-label" htmlFor="sp-addr">Adresse de livraison</label>
              <textarea id="sp-addr" rows={2} className="input-field resize-none" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="ex : Rue 10, Médina, Dakar" />
            </div>
            <div>
              <label className="field-label" htmlFor="sp-note">Précision <span className="text-ink-500 font-normal">(facultatif)</span></label>
              <input id="sp-note" className="input-field" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="ex : livrer après 15 h, demander Awa" maxLength={500} />
            </div>
            <p className="text-xs text-ink-500 flex gap-2"><Icon name="phone" size={14} className="mt-0.5" /> Rien à payer maintenant. Le délai de livraison et le mode de paiement sont confirmés par téléphone.</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}
