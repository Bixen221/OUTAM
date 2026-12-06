'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, PageSkeleton } from '@/components/ui';

// Demandes envoyées depuis le formulaire « OUTAM Hôtels » de la page d'accueil.
const STATUSES = [
  { id: 'nouveau', label: 'Nouveau', cls: 'bg-gold-100 text-gold-700' },
  { id: 'contacte', label: 'Contacté', cls: 'bg-blue-50 text-blue-700' },
  { id: 'interesse', label: 'Intéressé', cls: 'bg-emerald-50 text-emerald-700' },
  { id: 'pas_interesse', label: 'Pas intéressé', cls: 'bg-ink-100 text-ink-500' },
];
const statusOf = (id: string) => STATUSES.find(s => s.id === id) || STATUSES[0];

const cache: { leads?: any[]; hotels?: any[] } = {};

function Leads() {
  const [leads, setLeads] = useState<any[]>(cache.leads || []);
  const [loading, setLoading] = useState(!cache.leads);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('tous');

  useEffect(() => { load(); }, []);

  async function load() {
    const { data, error } = await supabase.from('hotel_leads').select('*').is('deleted_at', null).order('created_at', { ascending: false });
    if (error) setError(error.message);
    cache.leads = data || []; setLeads(cache.leads); setLoading(false);
  }

  async function update(id: string, patch: any, msg: string) {
    const { error } = await supabase.from('hotel_leads').update(patch).eq('id', id);
    if (error) { showToast(error.message, 'error'); return; }
    await load(); showToast(msg);
  }

  if (loading) return <PageSkeleton />;

  const shown = filter === 'tous' ? leads : leads.filter(l => l.status === filter);
  const count = (id: string) => leads.filter(l => l.status === id).length;

  return (
    <div>
      <p className="text-sm text-ink-500 mb-4">{leads.length + ' demande' + (leads.length > 1 ? 's' : '') + ' depuis la page d’accueil'}</p>

      {error && <div className="panel p-4 mb-4 text-sm text-red-700">Lecture impossible : {error}. La migration hotel_leads a-t-elle été lancée dans Supabase&nbsp;?</div>}

      <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4 -mx-1 px-1">
        <button onClick={() => setFilter('tous')} className={'chip ' + (filter === 'tous' ? 'chip-on' : 'chip-off')}>Toutes ({leads.length})</button>
        {STATUSES.map(s => (
          <button key={s.id} onClick={() => setFilter(s.id)} className={'chip ' + (filter === s.id ? 'chip-on' : 'chip-off')}>{s.label} ({count(s.id)})</button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="bed" title="Aucune demande" text="Les hôtels qui remplissent le formulaire de la page d’accueil apparaîtront ici." />
      ) : (
        <div className="space-y-3">
          {shown.map(l => {
            const st = statusOf(l.status);
            return (
              <div key={l.id} className="panel p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 truncate">{l.hotel_name}</p>
                    <p className="text-sm text-ink-500 mt-0.5">{l.city} · {l.rooms} chambre{l.rooms > 1 ? 's' : ''}</p>
                  </div>
                  <span className={'badge ' + st.cls}>{st.label}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-sm">
                  <span className="text-ink-700">{l.contact_name}</span>
                  <a href={'tel:' + l.phone.replace(/\s/g, '')} className="inline-flex items-center gap-1.5 font-medium text-ink-900 underline underline-offset-2"><Icon name="phone" size={14} />{l.phone}</a>
                  <span className="text-ink-400">{new Date(l.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-ink-100">
                  <label className="sr-only" htmlFor={'st-' + l.id}>Statut</label>
                  <select id={'st-' + l.id} value={l.status} onChange={e => update(l.id, { status: e.target.value }, 'Statut mis à jour')}
                    className="border border-ink-200 rounded-xl px-3 py-2 text-sm bg-white">
                    {STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  <button onClick={() => { const n = prompt('Note sur cet hôtel', l.note || ''); if (n !== null) update(l.id, { note: n.trim() || null }, 'Note enregistrée'); }} className="btn-ghost !py-2"><Icon name="edit" size={15} />Note</button>
                  <button onClick={() => { if (confirm('Archiver cette demande ?')) update(l.id, { deleted_at: new Date().toISOString() }, 'Demande archivée'); }} className="btn-ghost !py-2 ml-auto"><Icon name="trash" size={15} />Archiver</button>
                </div>
                {l.note && <p className="text-sm text-ink-600 bg-ink-50 rounded-xl px-3 py-2 mt-3">{l.note}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const PLANS = [
  { id: 'essentiel', label: 'Essentiel', price: '25 000 F / an', max: 15 },
  { id: 'standard', label: 'Standard', price: '60 000 F / an', max: 40 },
  { id: 'grand', label: 'Grand hôtel', price: 'sur devis', max: Infinity },
];
const fmtDate = (d: string | null) => d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
const future = (d: string | null) => !!d && new Date(d) > new Date();

/** État d'un hôtel client : abonné, essai, expiré ou suspendu. */
function stateOf(h: any) {
  if (h.suspended) return { id: 'suspendu', label: 'Suspendu', cls: 'bg-red-50 text-red-700' };
  if (future(h.subscription_expires_at)) return { id: 'abonne', label: 'Abonné', cls: 'bg-emerald-50 text-emerald-700' };
  if (future(h.trial_ends_at)) return { id: 'essai', label: 'Essai', cls: 'bg-gold-100 text-gold-700' };
  return { id: 'expire', label: 'Expiré', cls: 'bg-ink-100 text-ink-500' };
}

function Clients() {
  const [hotels, setHotels] = useState<any[]>(cache.hotels || []);
  const [loading, setLoading] = useState(!cache.hotels);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('tous');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    const { data, error } = await supabase.rpc('admin_hotels');
    if (error) setError(error.message);
    cache.hotels = data || []; setHotels(cache.hotels); setLoading(false);
  }

  async function update(h: any, patch: any, msg: string) {
    setBusy(h.id);
    const { error } = await supabase.from('hotels').update(patch).eq('id', h.id);
    setBusy(null);
    if (error) { showToast(error.message, 'error'); return; }
    await load(); showToast(msg);
  }

  // Un an d'abonnement, ajouté à la fin de l'abonnement en cours s'il y en a un
  function activate(h: any) {
    const from = future(h.subscription_expires_at) ? new Date(h.subscription_expires_at) : new Date();
    from.setFullYear(from.getFullYear() + 1);
    if (!confirm(`Activer 1 an d'abonnement ${PLANS.find(p => p.id === h.plan)?.label} pour « ${h.name} » jusqu'au ${fmtDate(from.toISOString())} ?`)) return;
    update(h, { subscription_expires_at: from.toISOString(), suspended: false }, 'Abonnement activé');
  }
  function extendTrial(h: any) {
    const from = future(h.trial_ends_at) ? new Date(h.trial_ends_at) : new Date();
    from.setDate(from.getDate() + 15);
    update(h, { trial_ends_at: from.toISOString() }, 'Essai prolongé de 15 jours');
  }

  if (loading) return <PageSkeleton />;

  const counts: Record<string, number> = {};
  hotels.forEach(h => { const s = stateOf(h).id; counts[s] = (counts[s] || 0) + 1; });
  const shown = filter === 'tous' ? hotels : hotels.filter(h => stateOf(h).id === filter);
  const FILTERS = [['essai', 'Essai'], ['abonne', 'Abonnés'], ['expire', 'Expirés'], ['suspendu', 'Suspendus']];

  return (
    <div>
      {error && <div className="panel p-4 mb-4 text-sm text-red-700">Lecture impossible : {error}. La migration 20261207_hotels_admin.sql a-t-elle été lancée dans Supabase&nbsp;?</div>}

      <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4 -mx-1 px-1">
        <button onClick={() => setFilter('tous')} className={'chip ' + (filter === 'tous' ? 'chip-on' : 'chip-off')}>Tous ({hotels.length})</button>
        {FILTERS.map(([id, label]) => <button key={id} onClick={() => setFilter(id)} className={'chip ' + (filter === id ? 'chip-on' : 'chip-off')}>{label} ({counts[id] || 0})</button>)}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="bed" title="Aucun hôtel" text="Les hôtels inscrits sur /hotel/inscription apparaîtront ici." />
      ) : (
        <div className="space-y-3">
          {shown.map(h => {
            const st = stateOf(h);
            const plan = PLANS.find(p => p.id === h.plan) || PLANS[0];
            const tooSmall = h.rooms > plan.max;
            return (
              <div key={h.id} className="panel p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 truncate">{h.name}</p>
                    <p className="text-sm text-ink-500 mt-0.5">{[h.city, h.rooms + ' chambre' + (h.rooms > 1 ? 's' : '')].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className={'badge ' + st.cls}>{st.label}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-sm">
                  {h.owner_email && <a href={'mailto:' + h.owner_email} className="inline-flex items-center gap-1.5 text-ink-700 underline underline-offset-2"><Icon name="mail" size={14} />{h.owner_email}</a>}
                  {h.phone && <a href={'tel:' + h.phone.replace(/\s/g, '')} className="inline-flex items-center gap-1.5 font-medium text-ink-900 underline underline-offset-2"><Icon name="phone" size={14} />{h.phone}</a>}
                  <a href={'/h/' + h.slug} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-ink-500 underline underline-offset-2"><Icon name="external" size={14} />Page client</a>
                </div>
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm">
                  <div><dt className="text-xs text-ink-400">Inscrit le</dt><dd className="font-medium">{fmtDate(h.created_at)}</dd></div>
                  <div><dt className="text-xs text-ink-400">Fin de l’essai</dt><dd className="font-medium">{fmtDate(h.trial_ends_at)}</dd></div>
                  <div><dt className="text-xs text-ink-400">Abonné jusqu’au</dt><dd className="font-medium">{fmtDate(h.subscription_expires_at)}</dd></div>
                  <div><dt className="text-xs text-ink-400">Demandes (30 j)</dt><dd className="font-medium">{h.requests_30d}{h.last_request_at ? <span className="text-ink-400 font-normal"> · dernière le {fmtDate(h.last_request_at)}</span> : null}</dd></div>
                </dl>
                {tooSmall && <p className="text-sm text-amber-800 bg-amber-50 rounded-xl px-3 py-2 mt-3">{h.rooms} chambres : la formule {plan.label} va jusqu’à {plan.max}. Passez-le à la formule supérieure.</p>}
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-ink-100">
                  <label className="sr-only" htmlFor={'plan-' + h.id}>Formule</label>
                  <select id={'plan-' + h.id} value={h.plan} disabled={busy === h.id} onChange={e => update(h, { plan: e.target.value }, 'Formule mise à jour')}
                    className="border border-ink-200 rounded-xl px-3 py-2 text-sm bg-white">
                    {PLANS.map(p => <option key={p.id} value={p.id}>{p.label} · {p.price}</option>)}
                  </select>
                  <button disabled={busy === h.id} onClick={() => activate(h)} className="btn-primary !py-2"><Icon name="check" size={15} />Activer 1 an</button>
                  <button disabled={busy === h.id} onClick={() => extendTrial(h)} className="btn-ghost !py-2"><Icon name="clock" size={15} />+15 jours d’essai</button>
                  <button disabled={busy === h.id} onClick={() => { if (h.suspended || confirm(`Suspendre « ${h.name} » ? Ses clients ne pourront plus envoyer de demandes.`)) update(h, { suspended: !h.suspended }, h.suspended ? 'Hôtel réactivé' : 'Hôtel suspendu'); }}
                    className="btn-ghost !py-2 ml-auto">{h.suspended ? 'Réactiver' : 'Suspendre'}</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminHotels() {
  const [tab, setTab] = useState<'clients' | 'prospects'>('clients');
  return (
    <div>
      <PageHeader title="Hôtels" subtitle="Hôtels clients d’OUTAM Hôtel et prospects de la page d’accueil" />
      <div className="flex gap-1 p-1 bg-ink-100 rounded-xl w-fit mb-5">
        {([['clients', 'Hôtels clients'], ['prospects', 'Prospects']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={'px-4 py-2 rounded-lg text-sm font-semibold ' + (tab === id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500')}>{label}</button>
        ))}
      </div>
      {tab === 'clients' ? <Clients /> : <Leads />}
    </div>
  );
}
