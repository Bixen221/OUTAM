'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAdmin } from '@/lib/admin-context';
import { showToast } from '@/lib/toast';
import { SUPPORT_STATUS, fcfa, supportCount } from '@/lib/supports';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, PageSkeleton, Sheet, Toggle } from '@/components/ui';

// Commandes de supports QR des restaurants + catalogue des modèles (nom, photo, prix, actif).
const STATUS_ORDER = ['nouvelle', 'confirmee', 'en_preparation', 'livree', 'annulee'];
const fmt = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const EMPTY_MODEL = { id: '', name: '', description: '', price: '', image_url: '', active: true, provisional: false, sort: 0 };

export default function AdminSupports() {
  const { restaurants } = useAdmin();
  const [tab, setTab] = useState<'commandes' | 'modeles'>('commandes');
  const [orders, setOrders] = useState<any[] | null>(null);
  const [models, setModels] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<string>('a_traiter');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [edit, setEdit] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const [o, m] = await Promise.all([
      supabase.from('support_orders').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('support_models').select('*').order('sort').order('created_at'),
    ]);
    if (o.error || m.error) setError((o.error || m.error)!.message);
    setOrders(o.data || []); setModels(m.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const restoOf = useMemo(() => {
    const map = new Map<string, any>();
    restaurants.forEach(r => map.set(String(r.id), r));
    return (id: string) => map.get(String(id));
  }, [restaurants]);

  if (!orders) return <PageSkeleton />;

  const counts: Record<string, number> = { a_traiter: 0, tous: orders.length };
  orders.forEach(o => {
    counts[o.status] = (counts[o.status] || 0) + 1;
    if (['nouvelle', 'confirmee', 'en_preparation'].includes(o.status)) counts.a_traiter++;
  });
  const shown = orders.filter(o =>
    filter === 'tous' ? true : filter === 'a_traiter' ? ['nouvelle', 'confirmee', 'en_preparation'].includes(o.status) : o.status === filter);
  const toDeliver = orders.filter(o => ['confirmee', 'en_preparation'].includes(o.status)).reduce((s, o) => s + o.total, 0);
  const delivered = orders.filter(o => o.status === 'livree').reduce((s, o) => s + o.total, 0);

  async function setStatus(o: any, status: string) {
    const { error } = await supabase.from('support_orders').update({ status, updated_at: new Date().toISOString() }).eq('id', o.id);
    if (error) { showToast('Modification impossible : ' + error.message, 'error'); return; }
    setOrders(list => (list || []).map(x => x.id === o.id ? { ...x, status } : x));
    showToast('Statut : ' + SUPPORT_STATUS[status].label);
  }
  async function saveNote(o: any) {
    const admin_note = (notes[o.id] ?? o.admin_note ?? '').trim();
    const { error } = await supabase.from('support_orders').update({ admin_note, updated_at: new Date().toISOString() }).eq('id', o.id);
    if (error) { showToast('Enregistrement impossible : ' + error.message, 'error'); return; }
    setOrders(list => (list || []).map(x => x.id === o.id ? { ...x, admin_note } : x));
    setNotes(n => { const c = { ...n }; delete c[o.id]; return c; });
    showToast('Message enregistré, visible par le restaurant');
  }

  async function upload(file: File) {
    setUploading(true);
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const name = 'support_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6) + '.' + ext;
    const { error } = await supabase.storage.from('dish-images').upload(name, file, { contentType: file.type });
    setUploading(false);
    if (error) { showToast('Photo non envoyée : ' + error.message, 'error'); return; }
    setEdit((e: any) => ({ ...e, image_url: supabase.storage.from('dish-images').getPublicUrl(name).data.publicUrl }));
  }
  async function saveModel() {
    const price = Math.round(Number(String(edit.price).replace(/\s/g, '')));
    if (!edit.name.trim() || !Number.isFinite(price) || price < 0) { showToast('Indiquez un nom et un prix valides', 'error'); return; }
    setSaving(true);
    const row = {
      name: edit.name.trim(), description: edit.description.trim(), price, image_url: edit.image_url || null,
      active: edit.active, provisional: edit.provisional, sort: Number(edit.sort) || 0,
    };
    const { error } = edit.id
      ? await supabase.from('support_models').update(row).eq('id', edit.id)
      : await supabase.from('support_models').insert({ ...row, sort: models.length + 1 });
    setSaving(false);
    if (error) { showToast('Enregistrement impossible : ' + error.message, 'error'); return; }
    setEdit(null); showToast(edit.id ? 'Support modifié' : 'Support ajouté'); load();
  }
  async function toggleActive(m: any) {
    const { error } = await supabase.from('support_models').update({ active: !m.active }).eq('id', m.id);
    if (error) { showToast(error.message, 'error'); return; }
    setModels(list => list.map(x => x.id === m.id ? { ...x, active: !m.active } : x));
  }
  async function removeModel(m: any) {
    if (!confirm('Supprimer « ' + m.name + ' » ? Les commandes déjà passées gardent leur détail.')) return;
    const { error } = await supabase.from('support_models').delete().eq('id', m.id);
    if (error) { showToast(error.message, 'error'); return; }
    setEdit(null); showToast('Support supprimé'); load();
  }

  return (
    <div>
      <PageHeader
        title="Supports QR"
        subtitle="Commandes des restaurants et catalogue des supports"
        actions={tab === 'modeles' && <button type="button" onClick={() => setEdit({ ...EMPTY_MODEL })} className="btn-primary"><Icon name="plus" size={16} /> Nouveau support</button>}
      />

      {error && <div className="panel p-4 mb-4 text-sm text-red-700">Lecture impossible : {error}. Le SQL 20261217_supports_qr.sql a-t-il été lancé&nbsp;?</div>}

      <div className="flex gap-2 mb-5" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'commandes'} onClick={() => setTab('commandes')} className={'chip ' + (tab === 'commandes' ? 'chip-on' : 'chip-off')}>
          Commandes{counts.nouvelle ? <span className="badge bg-gold-400 text-ink-950 !py-0">{counts.nouvelle} nouvelle{counts.nouvelle > 1 ? 's' : ''}</span> : null}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'modeles'} onClick={() => setTab('modeles')} className={'chip ' + (tab === 'modeles' ? 'chip-on' : 'chip-off')}>
          Catalogue ({models.length})
        </button>
      </div>

      {tab === 'commandes' ? (
        <>
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="panel p-4"><p className="text-xs text-ink-500">À traiter</p><p className="text-lg font-bold">{counts.a_traiter}</p></div>
            <div className="panel p-4"><p className="text-xs text-ink-500">À livrer</p><p className="text-lg font-bold">{fcfa(toDeliver)}</p></div>
            <div className="panel p-4"><p className="text-xs text-ink-500">Livré</p><p className="text-lg font-bold">{fcfa(delivered)}</p></div>
          </div>

          <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar -mx-4 px-4">
            {[['a_traiter', 'À traiter'], ...STATUS_ORDER.map(s => [s, SUPPORT_STATUS[s].label]), ['tous', 'Toutes']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setFilter(k)} className={'chip ' + (filter === k ? 'chip-on' : 'chip-off')}>{l} ({counts[k] || 0})</button>
            ))}
          </div>

          {shown.length === 0 ? (
            <EmptyState icon="qr" title="Aucune commande ici" text="Les commandes de supports passées par les restaurants depuis leur tableau de bord apparaissent ici." />
          ) : (
            <div className="space-y-3">
              {shown.map(o => {
                const r = restoOf(o.restaurant_id);
                const st = SUPPORT_STATUS[o.status] || SUPPORT_STATUS.nouvelle;
                const note = notes[o.id] ?? o.admin_note ?? '';
                const tel = String(o.phone || '').replace(/[^\d+]/g, '');
                return (
                  <div key={o.id} className="panel p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink-900">{r?.name || 'Restaurant supprimé'}{r?.city ? <span className="text-ink-500 font-normal"> · {r.city}</span> : null}</p>
                        <p className="text-xs text-ink-500">{fmt(o.created_at)}</p>
                      </div>
                      <div className="text-right">
                        <span className={'badge ' + st.cls}>{st.label}</span>
                        <p className="font-bold text-ink-900 mt-1">{fcfa(o.total)}</p>
                      </div>
                    </div>

                    <ul className="mt-3 rounded-xl bg-ink-50 border border-ink-100 p-3 space-y-1">
                      {(o.items || []).map((it: any, i: number) => (
                        <li key={i} className="flex justify-between gap-3 text-sm"><span>{it.qty} x {it.name}</span><span className="tabular-nums text-ink-600">{fcfa(it.qty * it.price)}</span></li>
                      ))}
                      <li className="text-xs text-ink-500 pt-1">{supportCount(o.items)} support{supportCount(o.items) > 1 ? 's' : ''}</li>
                    </ul>

                    <div className="mt-3 grid sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
                      <p className="flex items-center gap-2"><Icon name="user" size={15} className="text-ink-500" /> {o.contact_name}</p>
                      <p className="flex items-center gap-2"><Icon name="phone" size={15} className="text-ink-500" /> <a href={'tel:' + tel} className="underline">{o.phone}</a></p>
                      <p className="flex items-start gap-2 sm:col-span-2"><Icon name="mapPin" size={15} className="text-ink-500 mt-0.5" /> {o.address}</p>
                      {o.note && <p className="flex items-start gap-2 sm:col-span-2"><Icon name="message" size={15} className="text-ink-500 mt-0.5" /> {o.note}</p>}
                    </div>

                    <div className="mt-4">
                      <p className="field-label">Statut</p>
                      <div className="flex flex-wrap gap-2">
                        {STATUS_ORDER.map(s => (
                          <button key={s} type="button" onClick={() => o.status !== s && setStatus(o, s)} aria-pressed={o.status === s}
                            className={'chip ' + (o.status === s ? 'chip-on' : 'chip-off')}>{SUPPORT_STATUS[s].label}</button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3">
                      <label className="field-label" htmlFor={'note-' + o.id}>Message au restaurant <span className="text-ink-500 font-normal">(visible dans son tableau de bord)</span></label>
                      <div className="flex gap-2">
                        <input id={'note-' + o.id} className="input-field !py-2.5" value={note} onChange={e => setNotes(n => ({ ...n, [o.id]: e.target.value }))} placeholder="ex : livraison jeudi matin" />
                        {note !== (o.admin_note || '') && <button type="button" onClick={() => saveNote(o)} className="btn-primary !py-2.5">Enregistrer</button>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {models.some(m => m.provisional) && (
            <div className="panel p-4 mb-4 text-sm text-ink-700 flex gap-3"><Icon name="tag" size={18} className="text-gold-700 mt-0.5" />
              Les supports marqués « Prix provisoire » affichent « Prix indicatif » aux restaurants. Corrigez le prix puis décochez « Prix provisoire ».</div>
          )}
          {models.length === 0 ? (
            <EmptyState icon="qr" title="Aucun support" text="Ajoutez vos supports : nom, photo et prix." action={<button type="button" onClick={() => setEdit({ ...EMPTY_MODEL })} className="btn-primary"><Icon name="plus" size={16} /> Nouveau support</button>} />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {models.map(m => (
                <div key={m.id} className={'panel overflow-hidden flex flex-col ' + (m.active ? '' : 'opacity-70')}>
                  <div className="aspect-[4/3] bg-ink-100 flex items-center justify-center">
                    {m.image_url ? <img src={m.image_url} alt="" className="w-full h-full object-cover" /> : <span className="text-xs text-ink-500 flex flex-col items-center gap-1"><Icon name="image" size={28} /> Pas de photo : aperçu du QR du restaurant</span>}
                  </div>
                  <div className="p-4 flex-1 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-ink-900">{m.name}</p>
                      <p className="font-bold text-ink-900 whitespace-nowrap">{fcfa(m.price)}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.provisional && <span className="badge bg-gold-100 text-gold-700">Prix provisoire</span>}
                      {!m.active && <span className="badge bg-ink-100 text-ink-600">Masqué</span>}
                    </div>
                    <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm text-ink-700"><Toggle on={m.active} onChange={() => toggleActive(m)} label={'Visible par les restaurants : ' + m.name} /> Visible</span>
                      <button type="button" onClick={() => setEdit({ ...m, price: String(m.price), image_url: m.image_url || '' })} className="btn-ghost !py-2"><Icon name="edit" size={15} /> Modifier</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Modifier le support' : 'Nouveau support'}
        footer={edit && (
          <div className="flex gap-2">
            {edit.id && <button type="button" onClick={() => removeModel(edit)} className="btn-ghost !text-red-700" aria-label="Supprimer ce support"><Icon name="trash" size={16} /></button>}
            <button type="button" onClick={saveModel} disabled={saving || uploading} className="btn-primary flex-1">{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
        )}
      >
        {edit && (
          <div className="space-y-4">
            <div>
              <p className="field-label">Photo</p>
              <label className="block cursor-pointer">
                <div className="aspect-[4/3] rounded-xl border-2 border-dashed border-ink-200 bg-ink-50 overflow-hidden flex items-center justify-center hover:border-ink-900">
                  {edit.image_url ? <img src={edit.image_url} alt="" className="w-full h-full object-cover" /> : <span className="text-sm text-ink-600 flex flex-col items-center gap-1"><Icon name="upload" size={22} /> {uploading ? 'Envoi…' : 'Choisir une photo'}</span>}
                </div>
                <input type="file" accept="image/*" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
              </label>
              {edit.image_url && <button type="button" onClick={() => setEdit({ ...edit, image_url: '' })} className="text-xs text-ink-600 underline mt-1">Retirer la photo</button>}
            </div>
            <div>
              <label className="field-label" htmlFor="m-name">Nom</label>
              <input id="m-name" className="input-field" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} placeholder="ex : Chevalet de table" />
            </div>
            <div>
              <label className="field-label" htmlFor="m-desc">Description</label>
              <textarea id="m-desc" rows={3} className="input-field resize-none" value={edit.description} onChange={e => setEdit({ ...edit, description: e.target.value })} placeholder="Matière, format, usage" />
            </div>
            <div>
              <label className="field-label" htmlFor="m-price">Prix à la pièce (FCFA)</label>
              <input id="m-price" className="input-field" inputMode="numeric" value={edit.price} onChange={e => setEdit({ ...edit, price: e.target.value.replace(/[^\d]/g, '') })} placeholder="ex : 2500" />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-ink-100 p-3">
              <div><p className="text-sm font-medium">Visible par les restaurants</p><p className="text-xs text-ink-500">Décochez pour le masquer sans le supprimer.</p></div>
              <Toggle on={edit.active} onChange={() => setEdit({ ...edit, active: !edit.active })} label="Visible par les restaurants" />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-ink-100 p-3">
              <div><p className="text-sm font-medium">Prix provisoire</p><p className="text-xs text-ink-500">Affiche « Prix indicatif » aux restaurants.</p></div>
              <Toggle on={edit.provisional} onChange={() => setEdit({ ...edit, provisional: !edit.provisional })} label="Prix provisoire" />
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
