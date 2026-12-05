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

const cache: { leads?: any[] } = {};

export default function AdminHotels() {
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
      <PageHeader title="Hôtels intéressés" subtitle={leads.length + ' demande' + (leads.length > 1 ? 's' : '') + ' depuis la page d’accueil'} />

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
