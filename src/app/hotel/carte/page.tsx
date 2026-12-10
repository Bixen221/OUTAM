'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, Sheet, Toggle } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';
import { DEFAULT_REQUESTS, fcfa, FREE_KINDS, ItemKind, KINDS } from '@/lib/hotel';

type Kind = ItemKind;
const EMPTY = { name: '', name_en: '', description: '', description_en: '', category: '', price: '', needs_consent: false, active: true, image_url: '' };

export default function HotelMenu() {
  const { hotel, setHotel, items, reload, L, lang } = useHotel();
  const [kind, setKind] = useState<Kind>('request');
  const [edit, setEdit] = useState<any>(null);
  const [form, setForm] = useState<any>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);

  async function uploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { showToast(L('Image PNG, JPG ou WebP', 'PNG, JPG or WebP image'), 'error'); return; }
    if (file.size > 2 * 1024 * 1024) { showToast(L('Image trop lourde (2 Mo maximum)', 'Image too large (2 MB max)'), 'error'); return; }
    setImgBusy(true);
    const path = hotel.id + '/items/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + (file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]);
    const { error } = await supabase.storage.from('hotel-logos').upload(path, file, { contentType: file.type });
    setImgBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    setForm((f: any) => ({ ...f, image_url: supabase.storage.from('hotel-logos').getPublicUrl(path).data.publicUrl }));
  }

  const list = items.filter(i => i.kind === kind);
  const info = KINDS.find(k => k.key === kind)!;

  function openNew() {
    // Services payants : accord explicite (signature) coché par défaut
    setForm({ ...EMPTY, needs_consent: kind === 'service' });
    setEdit({});
  }
  function openEdit(it: any) {
    setForm({ ...EMPTY, ...it, image_url: it.image_url || '', price: it.price ?? '', name_en: it.name_en || '', description: it.description || '', description_en: it.description_en || '', category: it.category || '' });
    setEdit(it);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const optional = FREE_KINDS.includes(kind);
    const digits = String(form.price ?? '').replace(/\D/g, '');
    const price = kind === 'request' || (optional && !digits) ? null : parseInt(digits, 10);
    if (kind !== 'request' && !optional && (!price && price !== 0)) { showToast(L('Indiquez un prix en FCFA', 'Enter a price in FCFA'), 'error'); return; }
    const row = {
      hotel_id: hotel.id, kind, name: form.name.trim(), name_en: form.name_en.trim() || null,
      description: form.description.trim() || null, description_en: form.description_en.trim() || null,
      category: form.category.trim() || null, price, needs_consent: !!form.needs_consent, active: !!form.active,
      image_url: kind === 'request' ? null : (form.image_url || null),
    };
    setBusy(true);
    const { error } = edit?.id
      ? await supabase.from('hotel_items').update(row).eq('id', edit.id)
      : await supabase.from('hotel_items').insert({ ...row, sort_order: list.length });
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    showToast(L('Enregistré', 'Saved')); setEdit(null); reload();
  }

  async function remove() {
    if (!edit?.id || !window.confirm(L('Supprimer « ' + edit.name + ' » ?', 'Delete "' + edit.name + '"?'))) return;
    const { error } = await supabase.from('hotel_items').delete().eq('id', edit.id);
    if (error) { showToast(error.message, 'error'); return; }
    setEdit(null); reload();
  }

  async function toggle(it: any) {
    const { error } = await supabase.from('hotel_items').update({ active: !it.active }).eq('id', it.id);
    if (error) showToast(error.message, 'error'); else reload();
  }

  async function toggleFree() {
    const cur: string[] = hotel.free_kinds || [];
    const free_kinds = cur.includes(kind) ? cur.filter(k => k !== kind) : [...cur, kind];
    const { data, error } = await supabase.from('hotels').update({ free_kinds }).eq('id', hotel.id).select().single();
    if (error) { showToast(error.message, 'error'); return; }
    setHotel(data);
  }

  async function addDefaults() {
    setBusy(true);
    const { error } = await supabase.from('hotel_items').insert(DEFAULT_REQUESTS.map((d, i) => ({ ...d, hotel_id: hotel.id, kind: 'request', sort_order: i })));
    setBusy(false);
    if (error) showToast(error.message, 'error'); else reload();
  }

  return (
    <div>
      <PageHeader title={L('Carte et services', 'Menu and services')}
        subtitle={L('Ce que vos clients peuvent demander ou commander depuis leur chambre.', 'What guests can request or order from their room.')}
        actions={<button onClick={openNew} className="btn-primary"><Icon name="plus" size={16} /> {L('Ajouter', 'Add')}</button>} />

      <div className="flex gap-2 mb-2 overflow-x-auto no-scrollbar">
        {KINDS.map(k => (
          <button key={k.key} onClick={() => setKind(k.key)} className={'chip ' + (kind === k.key ? 'chip-on' : 'chip-off')}>
            {k[lang]} <span className={'badge ' + (kind === k.key ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600')}>{items.filter(i => i.kind === k.key).length}</span>
          </button>
        ))}
      </div>
      <p className="text-sm text-ink-500 mb-4">{lang === 'en' ? info.hintEn : info.hintFr}</p>
      {FREE_KINDS.includes(kind) && (
        <label className="panel flex items-start gap-3 p-4 mb-4">
          <Toggle on={(hotel.free_kinds || []).includes(kind)} onChange={toggleFree} label={L('Demande libre', 'Free request')} />
          <span className="text-sm"><strong>{L('Le client peut écrire ce qu’il veut', 'Guests can write what they want')}</strong><br />
            <span className="text-ink-500">{L('Ajoute un bouton « Autre chose ? Écrivez votre demande » sur la page client, même si la liste ci-dessous est vide.', 'Adds a “Something else? Write your request” button on the guest page, even if the list below is empty.')}</span></span>
        </label>
      )}

      {list.length === 0 ? (
        <EmptyState icon={info.icon} title={L('Rien pour le moment', 'Nothing yet')}
          action={kind === 'request'
            ? <button onClick={addDefaults} disabled={busy} className="btn-primary">{L('Ajouter les demandes courantes', 'Add common requests')}</button>
            : <button onClick={openNew} className="btn-primary"><Icon name="plus" size={16} /> {L('Ajouter', 'Add')}</button>} />
      ) : (
        <div className="panel divide-y divide-ink-100">
          {list.map(it => (
            <div key={it.id} className={'flex items-center gap-3 px-4 py-3 ' + (it.active ? '' : 'opacity-60')}>
              {it.image_url && <img src={it.image_url} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0 bg-ink-50" />}
              <button onClick={() => openEdit(it)} className="flex-1 min-w-0 text-left">
                <p className="font-semibold text-ink-900 truncate">{lang === 'en' && it.name_en ? it.name_en : it.name}</p>
                <p className="text-xs text-ink-500 flex flex-wrap gap-x-2">
                  {it.price != null && <span>{fcfa(it.price)}</span>}
                  {it.category && <span>{it.category}</span>}
                  {it.needs_consent && <span className="text-violet-700">{L('Signature requise', 'Signature required')}</span>}
                  {!it.name_en && <span className="text-amber-700">{L('Pas de traduction anglaise', 'No English translation')}</span>}
                </p>
              </button>
              <Toggle on={it.active} onChange={() => toggle(it)} label={L('Disponible', 'Available')} />
              <button onClick={() => openEdit(it)} className="btn-icon" aria-label={L('Modifier', 'Edit')}><Icon name="edit" size={16} /></button>
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? L('Modifier', 'Edit') : L('Ajouter', 'Add') + ' · ' + info[lang]}
        footer={<div className="flex gap-2">
          {edit?.id && <button onClick={remove} className="btn-ghost !text-red-700"><Icon name="trash" size={16} /></button>}
          <button form="item-form" type="submit" disabled={busy} className="btn-primary flex-1">{L('Enregistrer', 'Save')}</button>
        </div>}>
        <form id="item-form" onSubmit={save} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="field-label">{L('Nom (français) *', 'Name (French) *')}</label><input className="input-field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={80} required /></div>
            <div><label className="field-label">{L('Nom (anglais)', 'Name (English)')}</label><input className="input-field" value={form.name_en} onChange={e => setForm({ ...form, name_en: e.target.value })} maxLength={80} /></div>
          </div>
          {kind !== 'request' && (
            <div className="flex items-center gap-3">
              {form.image_url
                ? <img src={form.image_url} alt="" className="w-20 h-20 rounded-xl object-cover bg-ink-50" />
                : <span className="w-20 h-20 rounded-xl bg-ink-50 border border-dashed border-ink-200 flex items-center justify-center text-ink-500"><Icon name="image" size={24} /></span>}
              <div className="flex flex-wrap gap-2">
                <label className={'btn-ghost cursor-pointer ' + (imgBusy ? 'opacity-50 pointer-events-none' : '')}>
                  <Icon name="upload" size={16} /> {imgBusy ? '…' : form.image_url ? L('Changer la photo', 'Change photo') : L('Ajouter une photo', 'Add a photo')}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={uploadImage} />
                </label>
                {form.image_url && <button type="button" onClick={() => setForm({ ...form, image_url: '' })} className="btn-ghost !text-red-700">{L('Retirer', 'Remove')}</button>}
              </div>
            </div>
          )}
          {kind !== 'request' && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="field-label">{FREE_KINDS.includes(kind) ? L('Prix (FCFA, facultatif)', 'Price (FCFA, optional)') : L('Prix (FCFA) *', 'Price (FCFA) *')}</label><input className="input-field" inputMode="numeric" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} placeholder="5000" required={!FREE_KINDS.includes(kind)} /></div>
              <div><label className="field-label">{L('Catégorie', 'Category')}</label><input className="input-field" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} maxLength={60} placeholder={kind === 'meal' ? L('Petit-déjeuner', 'Breakfast') : kind === 'drink' ? L('Jus locaux', 'Local juices') : kind === 'food' ? L('Plats', 'Dishes') : L('Transferts', 'Transfers')} /></div>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="field-label">{L('Description (français)', 'Description (French)')}</label><textarea className="input-field" rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} maxLength={300} /></div>
            <div><label className="field-label">{L('Description (anglais)', 'Description (English)')}</label><textarea className="input-field" rows={2} value={form.description_en} onChange={e => setForm({ ...form, description_en: e.target.value })} maxLength={300} /></div>
          </div>
          <label className="flex items-start gap-3 p-3 rounded-xl border border-ink-100">
            <Toggle on={form.needs_consent} onChange={() => setForm({ ...form, needs_consent: !form.needs_consent })} label={L('Accord explicite', 'Explicit consent')} />
            <span className="text-sm"><strong>{L('Accord explicite requis', 'Explicit consent required')}</strong><br />
              <span className="text-ink-500">{L('Le client confirme avec son nom, son prénom et un paraphe avant l’envoi.', 'The guest confirms with their full name and a signature before sending.')}</span></span>
          </label>
          <label className="flex items-center gap-3 p-3 rounded-xl border border-ink-100">
            <Toggle on={form.active} onChange={() => setForm({ ...form, active: !form.active })} label={L('Disponible', 'Available')} />
            <span className="text-sm font-medium">{L('Disponible pour les clients', 'Available to guests')}</span>
          </label>
        </form>
      </Sheet>
    </div>
  );
}
