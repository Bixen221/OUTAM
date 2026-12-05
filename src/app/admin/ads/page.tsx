'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, PageSkeleton, Sheet, StatCard } from '@/components/ui';

const EMPTY_FORM = { title: '', description: '', advertiser_name: '', advertiser_type: 'local', link_url: '', monthly_price: '', priority: '0', expires_at: '', slide_seconds: '2' };
const TYPE_LABELS: Record<string, string> = { local: 'Commerce local', national: 'Marque nationale', premium: 'Premium', restaurant: 'Restaurant Outam' };

// Données gardées en mémoire entre deux visites de l'onglet
const cache: { ads?: any[]; adImages?: any[]; impressions?: any[] } = {};

export default function AdminAds() {
  const [loading, setLoading] = useState(!cache.ads);
  const [ads, setAds] = useState<any[]>(cache.ads || []);
  const [adImages, setAdImages] = useState<any[]>(cache.adImages || []);
  const [impressions, setImpressions] = useState<any[]>(cache.impressions || []);
  const [showForm, setShowForm] = useState(false);
  const [editAd, setEditAd] = useState<any>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    const [a, imgs, imp] = await Promise.all([
      supabase.from('ads').select('*').order('priority', { ascending: false }),
      supabase.from('ad_images').select('*').order('sort_order'),
      supabase.from('ad_impressions').select('ad_id'),
    ]);
    cache.ads = a.data || []; cache.adImages = imgs.data || []; cache.impressions = imp.data || [];
    setAds(cache.ads); setAdImages(cache.adImages); setImpressions(cache.impressions);
    setLoading(false);
  }

  async function uploadAdImage(file: File) {
    const ext = file.name.split('.').pop();
    const name = 'ad_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6) + '.' + ext;
    const { error } = await supabase.storage.from('dish-images').upload(name, file, { contentType: file.type });
    if (error) return '';
    const { data } = supabase.storage.from('dish-images').getPublicUrl(name);
    return data.publicUrl;
  }

  async function saveAd() {
    if (!form.title.trim() || !form.advertiser_name.trim()) { showToast('Remplissez le titre et le nom', 'error'); return; }
    setSaving(true);
    const data = {
      title: form.title.trim(), description: form.description.trim(),
      advertiser_name: form.advertiser_name.trim(), advertiser_type: form.advertiser_type,
      link_url: form.link_url.trim(), monthly_price: parseInt(form.monthly_price) || 0,
      priority: parseInt(form.priority) || 0,
      expires_at: form.expires_at || null,
    };
    // Délai de défilement des images (secondes) : 1 à 30, 2 par défaut
    const slide = Math.min(30, Math.max(1, parseFloat(form.slide_seconds) || 2));
    const full = { ...data, slide_seconds: slide };
    let adId;
    const wasEdit = !!editAd;
    let missingColumn = false;
    if (editAd) {
      const { error } = await supabase.from('ads').update(full).eq('id', editAd.id);
      if (error && /slide_seconds/.test(error.message || '')) { missingColumn = true; await supabase.from('ads').update(data).eq('id', editAd.id); }
      adId = editAd.id;
    } else {
      let res = await supabase.from('ads').insert(full).select().single();
      if (res.error && /slide_seconds/.test(res.error.message || '')) { missingColumn = true; res = await supabase.from('ads').insert(data).select().single(); }
      adId = res.data?.id;
    }
    if (missingColumn) showToast('Délai non enregistré : migration Supabase à appliquer', 'error');
    if (adId && imageFiles.length > 0) {
      const existingCount = adImages.filter(i => i.ad_id === adId).length;
      for (let i = 0; i < imageFiles.length; i++) {
        const url = await uploadAdImage(imageFiles[i]);
        if (url) await supabase.from('ad_images').insert({ ad_id: adId, image_url: url, sort_order: existingCount + i });
      }
    }
    setForm({ ...EMPTY_FORM });
    setImageFiles([]); setShowForm(false); setEditAd(null); setSaving(false);
    await loadData(); showToast(wasEdit ? 'Publicité modifiée' : 'Publicité ajoutée');
  }

  async function toggleAd(id: any, active: boolean) {
    await supabase.from('ads').update({ is_active: !active }).eq('id', id);
    await loadData(); showToast(active ? 'Publicité désactivée' : 'Publicité activée');
  }

  async function deleteAd(id: any) {
    if (!confirm('Supprimer cette publicité ?')) return;
    await supabase.from('ad_images').delete().eq('ad_id', id);
    await supabase.from('ad_impressions').delete().eq('ad_id', id);
    await supabase.from('ads').delete().eq('id', id);
    await loadData(); showToast('Publicité supprimée');
  }

  async function deleteAdImage(imgId: any) {
    await supabase.from('ad_images').delete().eq('id', imgId);
    await loadData(); showToast('Image supprimée');
  }

  function openNew() { setEditAd(null); setForm({ ...EMPTY_FORM }); setImageFiles([]); setShowForm(true); }
  function openEdit(ad: any) {
    setEditAd(ad);
    setForm({ title: ad.title, description: ad.description || '', advertiser_name: ad.advertiser_name, advertiser_type: ad.advertiser_type || 'local', link_url: ad.link_url || '', monthly_price: ad.monthly_price?.toString() || '', priority: ad.priority?.toString() || '0', expires_at: ad.expires_at || '', slide_seconds: ad.slide_seconds ? String(ad.slide_seconds) : '2' });
    setImageFiles([]); setShowForm(true);
  }
  function closeForm() { setShowForm(false); setEditAd(null); }

  function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    const hasVideo = files.some(f => f.type.startsWith('video'));
    if (hasVideo && files.length > 1) { showToast('1 seule vidéo par publicité', 'error'); return; }
    if (!hasVideo && files.length > 3) { showToast('3 images maximum', 'error'); return; }
    if (files.some(f => f.size > 5 * 1024 * 1024)) { showToast('Fichier trop lourd (5 Mo max)', 'error'); return; }
    setImageFiles(files);
  }

  if (loading) return <PageSkeleton />;

  const totalImpressions = impressions.length;
  const totalRevenue = ads.reduce((s, a) => s + (a.monthly_price || 0), 0);
  const impByAd: Record<string, number> = {};
  impressions.forEach(i => { impByAd[i.ad_id] = (impByAd[i.ad_id] || 0) + 1; });

  return (
    <div>
      <PageHeader title="Publicités" subtitle="Gérez les annonces affichées sur les menus"
        actions={<button onClick={openNew} className="btn-primary"><Icon name="plus" size={16} /> Publicité</button>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard label="Publicités" value={ads.length} icon="megaphone" tone="ink" />
        <StatCard label="Actives" value={ads.filter(a => a.is_active).length} icon="check" tone="green" />
        <StatCard label="Impressions" value={totalImpressions.toLocaleString('fr-FR')} icon="eye" tone="gold" />
        <StatCard label="Revenu mensuel" value={totalRevenue.toLocaleString('fr-FR') + ' F'} icon="trend" tone="violet" />
      </div>

      {ads.length === 0 ? (
        <EmptyState icon="megaphone" title="Aucune publicité" text="Créez une première annonce : elle s'affichera dans le carrousel des menus." action={<button onClick={openNew} className="btn-primary"><Icon name="plus" size={16} /> Créer une publicité</button>} />
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {ads.map(ad => {
            const imgs = adImages.filter(i => i.ad_id === ad.id);
            const expired = ad.expires_at && new Date(ad.expires_at) < new Date();
            const live = ad.is_active && !expired;
            const first = imgs[0]?.image_url || '';
            const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(first);
            return (
              <div key={ad.id} className={'panel overflow-hidden flex flex-col ' + (!live ? 'opacity-70' : '')}>
                <div className="relative aspect-[2/1] bg-ink-50">
                  {first ? (isVideo ? <video src={first} className="w-full h-full object-cover" muted playsInline /> : <img src={first} alt="" className="w-full h-full object-cover" />)
                    : <div className="w-full h-full flex items-center justify-center text-ink-300"><Icon name="megaphone" size={32} /></div>}
                  <div className="absolute top-2 left-2 flex gap-1.5">
                    <span className={'badge ' + (live ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white')}>{live ? 'Active' : expired ? 'Expirée' : 'Inactive'}</span>
                    {imgs.length > 1 && <span className="badge bg-ink-950/70 text-white">{imgs.length} images</span>}
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><h3 className="font-semibold text-ink-900">{ad.title}</h3><p className="text-xs text-ink-500">{ad.advertiser_name} · {TYPE_LABELS[ad.advertiser_type] || ad.advertiser_type}</p></div>
                    <span className="badge bg-ink-100 text-ink-600 flex-shrink-0">P{ad.priority || 0}{imgs.length > 1 ? ' · ' + (ad.slide_seconds || 2) + ' s' : ''}</span>
                  </div>
                  {ad.description && <p className="text-xs text-ink-400 mt-1.5 line-clamp-2">{ad.description}</p>}
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-ink-400 flex-wrap">
                    <span className="flex items-center gap-1"><Icon name="eye" size={12} /> {impByAd[ad.id] || 0} impressions</span>
                    <span>{ad.monthly_price?.toLocaleString() || 0} F/mois</span>
                    {ad.expires_at && <span>Expire le {new Date(ad.expires_at).toLocaleDateString('fr-FR')}</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-auto pt-3">
                    <button onClick={() => toggleAd(ad.id, ad.is_active)} className={'flex-1 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ' + (ad.is_active ? 'bg-ink-100 text-ink-600 hover:bg-ink-200' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100')}>{ad.is_active ? 'Désactiver' : 'Activer'}</button>
                    <button onClick={() => openEdit(ad)} className="btn-icon border border-ink-200" aria-label="Modifier"><Icon name="edit" size={15} /></button>
                    <button onClick={() => deleteAd(ad.id)} className="btn-icon border border-ink-200 hover:!text-red-600 hover:!bg-red-50 hover:!border-red-200" aria-label="Supprimer"><Icon name="trash" size={15} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Sheet wide open={showForm} onClose={closeForm} title={editAd ? 'Modifier la publicité' : 'Nouvelle publicité'}
        footer={<div className="flex gap-2"><button onClick={closeForm} className="btn-ghost flex-1">Annuler</button><button onClick={saveAd} disabled={saving} className="btn-primary flex-[2]">{saving ? 'Enregistrement…' : editAd ? 'Enregistrer' : 'Ajouter'}</button></div>}>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="field-label">Titre *</label><input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="ex : Nouvelle boisson Flag" className="input-field" /></div>
          <div><label className="field-label">Annonceur *</label><input type="text" value={form.advertiser_name} onChange={e => setForm({ ...form, advertiser_name: e.target.value })} placeholder="ex : Brasseries du Sénégal" className="input-field" /></div>
          <div><label className="field-label">Type</label><select value={form.advertiser_type} onChange={e => setForm({ ...form, advertiser_type: e.target.value })} className="input-field">{Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div><label className="field-label">Prix mensuel (FCFA)</label><input type="number" inputMode="numeric" min="0" value={form.monthly_price} onChange={e => setForm({ ...form, monthly_price: e.target.value })} placeholder="10000" className="input-field" /></div>
          <div><label className="field-label">Lien (URL)</label><input type="url" value={form.link_url} onChange={e => setForm({ ...form, link_url: e.target.value })} placeholder="https://…" className="input-field" /></div>
          <div><label className="field-label">Expire le</label><input type="date" value={form.expires_at} onChange={e => setForm({ ...form, expires_at: e.target.value })} className="input-field" /></div>
          <div className="sm:col-span-2"><label className="field-label">Description</label><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Description de la publicité…" className="input-field" rows={2} /></div>
          <div>
            <label className="field-label">Délai entre les images (secondes)</label>
            <div className="flex items-center gap-3">
              <input type="range" min="1" max="10" step="0.5" value={form.slide_seconds} onChange={e => setForm({ ...form, slide_seconds: e.target.value })} className="flex-1 accent-ink-900" />
              <input type="number" inputMode="decimal" min="1" max="30" step="0.5" value={form.slide_seconds} onChange={e => setForm({ ...form, slide_seconds: e.target.value })} className="input-field !w-20 text-center" />
            </div>
            <p className="text-[11px] text-ink-400 mt-1">Utilisé quand la pub a plusieurs images. 2 s par défaut.</p>
          </div>
          <div><label className="field-label">Priorité (0-10)</label><input type="number" inputMode="numeric" min="0" max="10" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })} className="input-field" /></div>
          <div>
            <label className="field-label">Images (3 max) ou vidéo courte</label>
            <input type="file" accept="image/*,video/mp4" multiple onChange={onFiles} className="input-field !py-2.5" />
            <p className="text-[11px] text-ink-400 mt-1">Images : 1200×600 px (ratio 2:1), JPG/PNG, 2 Mo max · Vidéo : MP4, 10 s max, 5 Mo max</p>
            {imageFiles.length > 0 && <p className="text-[11px] text-emerald-700 mt-1">{imageFiles.length} fichier(s) prêt(s) à envoyer</p>}
          </div>
        </div>
        {editAd && adImages.filter(i => i.ad_id === editAd.id).length > 0 && (
          <div className="mt-4">
            <p className="field-label">Images actuelles</p>
            <div className="flex gap-2 flex-wrap">
              {adImages.filter(i => i.ad_id === editAd.id).map(img => (
                <div key={img.id} className="relative">
                  <img src={img.image_url} alt="" className="w-24 h-12 rounded-lg object-cover border border-ink-100" />
                  <button onClick={() => deleteAdImage(img.id)} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow" aria-label="Supprimer l'image"><Icon name="x" size={13} strokeWidth={3} /></button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
