'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/dashboard-context';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, Sheet, Toggle } from '@/components/ui';
import Link from 'next/link';
import { QR_KITS_OFFERED, SUBSCRIPTION_PRICE_LABEL, subscribeLink } from '@/lib/plans';

const EMPTY_FORM = { name: '', price: '', description: '', category_id: '', image: null as File | null, promo_price: '', promo_expires_at: '' };

export default function MenuPage() {
  const { restaurant, categories, dishes, trashedCats, trashedDishes, reload, isPremium, maxDishes, maxCategories } = useDashboard();

  const [saving, setSaving] = useState(false);
  const [filterCat, setFilterCat] = useState<any>(null);
  const [searchDish, setSearchDish] = useState('');

  // Catégories
  const [showCats, setShowCats] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editCatId, setEditCatId] = useState<any>(null);
  const [editCatName, setEditCatName] = useState('');

  // Plat (ajout / modification)
  const [showDish, setShowDish] = useState(false);
  const [editDish, setEditDish] = useState<any>(null);
  const [dishForm, setDishForm] = useState({ ...EMPTY_FORM });
  const [imagePreview, setImagePreview] = useState('');

  // Catalogue
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogData, setCatalogData] = useState<any[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Record<string, boolean>>({});
  const [catalogPrices, setCatalogPrices] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);

  // Corbeille
  const [showTrash, setShowTrash] = useState(false);

  // Raccourci depuis l'accueil : /dashboard/menu?nouveau=1
  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('nouveau') === '1') {
      window.history.replaceState(null, '', '/dashboard/menu');
      if (categories.length > 0) openNewDish(); else setShowCats(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Catégories ---------- */
  async function addCategory() {
    if (!newCatName.trim() || !restaurant) return;
    if (!isPremium && categories.length >= maxCategories) { showToast("Le menu complet est inclus dans l'abonnement Outam", 'error'); return; }
    setSaving(true);
    await supabase.from('categories').insert({ restaurant_id: restaurant.id, name: newCatName.trim(), sort_order: categories.length });
    setNewCatName(''); setSaving(false); await reload(); showToast('Catégorie ajoutée');
  }
  async function renameCategory() {
    if (!editCatName.trim() || !editCatId) return;
    setSaving(true);
    await supabase.from('categories').update({ name: editCatName.trim() }).eq('id', editCatId);
    setEditCatId(null); setEditCatName(''); setSaving(false); await reload(); showToast('Catégorie renommée');
  }
  async function deleteCategory(id: any) {
    if (!confirm('Supprimer cette catégorie et tous ses plats ?')) return;
    const now = new Date().toISOString();
    await supabase.from('dishes').update({ deleted_at: now }).eq('category_id', id).is('deleted_at', null);
    await supabase.from('categories').update({ deleted_at: now }).eq('id', id);
    if (filterCat === id) setFilterCat(null);
    await reload(); showToast('Catégorie mise à la corbeille');
  }

  /* ---------- Images ---------- */
  async function compressImage(file: File, maxWidth = 1200, quality = 0.8): Promise<File> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          if (w > maxWidth) { h = (maxWidth / w) * h; w = maxWidth; }
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => resolve(new File([blob as Blob], file.name, { type: 'image/jpeg' })), 'image/jpeg', quality);
        };
        img.src = e.target!.result as string;
      };
      reader.readAsDataURL(file);
    });
  }
  async function uploadImage(file: File) {
    const ext = file.name.split('.').pop();
    const name = Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    const { error } = await supabase.storage.from('dish-images').upload(name, file, { contentType: file.type });
    if (error) { console.error(error); return ''; }
    const { data } = supabase.storage.from('dish-images').getPublicUrl(name);
    return data.publicUrl;
  }

  /* ---------- Plats ---------- */
  function openNewDish() {
    if (!isPremium && dishes.length >= maxDishes) { showToast("Le menu complet est inclus dans l'abonnement Outam", 'error'); return; }
    setEditDish(null);
    setDishForm({ ...EMPTY_FORM, category_id: (filterCat || categories[0]?.id)?.toString() || '' });
    setImagePreview('');
    setShowDish(true);
  }
  function openEditDish(dish: any) {
    setEditDish(dish);
    setDishForm({ name: dish.name, price: dish.price.toString(), description: dish.description || '', category_id: dish.category_id.toString(), image: null, promo_price: dish.promo_price?.toString() || '', promo_expires_at: dish.promo_expires_at ? dish.promo_expires_at.split('T')[0] : '' });
    setImagePreview(dish.image_url || '');
    setShowDish(true);
  }
  function closeDish() { setShowDish(false); setEditDish(null); }

  async function saveDish() {
    if (!editDish && !isPremium && dishes.length >= maxDishes) { showToast("Le menu complet est inclus dans l'abonnement Outam", 'error'); return; }
    if (!dishForm.name.trim() || !dishForm.price || !dishForm.category_id) { showToast('Remplissez le nom, le prix et la catégorie', 'error'); return; }
    setSaving(true);
    let imageUrl = editDish?.image_url || '';
    if (dishForm.image) { const compressed = await compressImage(dishForm.image); imageUrl = await uploadImage(compressed); }
    const data = {
      name: dishForm.name.trim(), price: parseInt(dishForm.price), description: dishForm.description.trim(),
      category_id: parseInt(dishForm.category_id), restaurant_id: restaurant.id, image_url: imageUrl,
      promo_price: dishForm.promo_price ? parseInt(dishForm.promo_price) : null,
      promo_expires_at: dishForm.promo_expires_at || null,
    };
    const wasEdit = !!editDish;
    if (editDish) { await supabase.from('dishes').update(data).eq('id', editDish.id); }
    else { await supabase.from('dishes').insert({ ...data, sort_order: dishes.length }); }
    setDishForm({ ...EMPTY_FORM });
    closeDish(); setSaving(false); await reload(); showToast(wasEdit ? 'Plat modifié' : 'Plat ajouté');
  }
  async function toggleDish(id: any, available: boolean) { await supabase.from('dishes').update({ is_available: !available }).eq('id', id); await reload(); showToast(available ? 'Plat marqué épuisé' : 'Plat remis disponible'); }
  async function deleteDish(id: any) { if (!confirm('Supprimer ce plat ?')) return; await supabase.from('dishes').update({ deleted_at: new Date().toISOString() }).eq('id', id); await reload(); showToast('Plat mis à la corbeille'); }
  async function removePromo(id: any) { await supabase.from('dishes').update({ promo_price: null, promo_expires_at: null }).eq('id', id); await reload(); showToast('Promotion retirée'); }

  /* ---------- Catalogue ---------- */
  async function openCatalog() {
    setShowCatalog(true);
    if (catalogData.length) return;
    setCatalogLoading(true);
    const [{ data: cats }, { data: dsh }] = await Promise.all([
      supabase.from('catalog_categories').select('*').is('deleted_at', null).order('sort_order'),
      supabase.from('catalog_dishes').select('*').is('deleted_at', null).order('sort_order'),
    ]);
    setCatalogData((cats || []).map((c: any) => ({
      category: c.name, emoji: c.emoji,
      dishes: (dsh || []).filter((d: any) => d.category_id === c.id).map((d: any) => ({ name: d.name, desc: d.description, image_url: d.image_url || '' })),
    })));
    setCatalogLoading(false);
  }
  function prefillFromCatalog(catName: string, dish: any) {
    const cat = categories.find(cc => cc.name === catName);
    setDishForm({ ...EMPTY_FORM, name: dish.name, description: dish.desc || '', category_id: cat ? cat.id.toString() : categories[0]?.id?.toString() || '' });
    setImagePreview(dish.image_url || '');
    setEditDish(null);
    setShowCatalog(false);
    setShowDish(true);
    showToast('Modifiez le plat et ajoutez votre prix', 'info');
  }
  function toggleCatalogItem(catName: string, dishName: string) {
    const key = catName + '::' + dishName;
    setSelectedItems(prev => { const n = { ...prev }; if (n[key]) delete n[key]; else n[key] = true; return n; });
  }
  function setCatalogPrice(catName: string, dishName: string, price: string) {
    setCatalogPrices(prev => ({ ...prev, [catName + '::' + dishName]: price }));
  }
  function selectAllInCategory(catName: string, list: any[]) {
    const updates: Record<string, boolean> = {};
    list.forEach(d => { updates[catName + '::' + d.name] = true; });
    setSelectedItems(prev => ({ ...prev, ...updates }));
  }
  function deselectAllInCategory(catName: string, list: any[]) {
    setSelectedItems(prev => { const n = { ...prev }; list.forEach(d => { delete n[catName + '::' + d.name]; }); return n; });
  }
  async function importFromCatalog() {
    if (!restaurant) return;
    const selected = Object.keys(selectedItems);
    if (selected.length === 0) { showToast('Sélectionnez au moins un plat', 'error'); return; }
    setImporting(true);
    const catMap: Record<string, any> = {};
    for (const key of selected) {
      const [catName] = key.split('::');
      if (!catMap[catName]) {
        const existing = categories.find(c => c.name === catName);
        if (existing) { catMap[catName] = existing.id; }
        else {
          const { data } = await supabase.from('categories').insert({ restaurant_id: restaurant.id, name: catName, sort_order: categories.length + Object.keys(catMap).length }).select().single();
          if (data) catMap[catName] = data.id;
        }
      }
    }
    let count = 0;
    for (const key of selected) {
      const [catName, dishName] = key.split('::');
      const catId = catMap[catName];
      if (!catId) continue;
      const catInfo = catalogData.find(c => c.category === catName);
      const dishInfo = catInfo?.dishes.find((d: any) => d.name === dishName);
      if (!dishInfo) continue;
      const price = Math.max(0, parseInt(catalogPrices[key]) || 0);
      const existing = dishes.find(d => d.name === dishName && d.category_id === catId);
      if (existing) continue;
      await supabase.from('dishes').insert({
        restaurant_id: restaurant.id, category_id: catId, name: dishInfo.name,
        description: dishInfo.desc, price: price, image_url: dishInfo.image_url || '', sort_order: dishes.length + count,
      });
      count++;
    }
    setShowCatalog(false); setSelectedItems({}); setCatalogPrices({}); setImporting(false);
    await reload();
    showToast(count + ' plat' + (count > 1 ? 's' : '') + ' importé' + (count > 1 ? 's' : ''));
  }

  /* ---------- Corbeille ---------- */
  async function restoreCategory(id: any) {
    await supabase.from('categories').update({ deleted_at: null }).eq('id', id);
    await supabase.from('dishes').update({ deleted_at: null }).eq('category_id', id);
    await reload(); showToast('Catégorie restaurée');
  }
  async function restoreDish(id: any) { await supabase.from('dishes').update({ deleted_at: null }).eq('id', id); await reload(); showToast('Plat restauré'); }
  async function permanentDeleteCategory(id: any) {
    if (!confirm('Supprimer définitivement cette catégorie et ses plats ?')) return;
    await supabase.from('dishes').delete().eq('category_id', id);
    await supabase.from('categories').delete().eq('id', id);
    await reload(); showToast('Catégorie supprimée définitivement');
  }
  async function permanentDeleteDish(id: any) {
    if (!confirm('Supprimer définitivement ce plat ?')) return;
    await supabase.from('dishes').delete().eq('id', id);
    await reload(); showToast('Plat supprimé définitivement');
  }
  async function emptyTrash() {
    if (!confirm('Vider la corbeille ? Cette action est irréversible.')) return;
    for (const c of trashedCats) { await supabase.from('dishes').delete().eq('category_id', c.id); await supabase.from('categories').delete().eq('id', c.id); }
    for (const d of trashedDishes) { await supabase.from('dishes').delete().eq('id', d.id); }
    await reload(); showToast('Corbeille vidée');
  }

  function isPromoActive(dish: any) { return dish.promo_price && (!dish.promo_expires_at || new Date(dish.promo_expires_at) > new Date()); }

  const trashCount = trashedCats.length + trashedDishes.length;
  const filteredDishes = dishes.filter(d => {
    if (filterCat && d.category_id !== filterCat) return false;
    if (searchDish && !d.name.toLowerCase().includes(searchDish.toLowerCase())) return false;
    return true;
  });
  const selectedCount = Object.keys(selectedItems).length;

  return (
    <div>
      <PageHeader
        title="Mon menu"
        subtitle={<>{dishes.length + ' plat' + (dishes.length > 1 ? 's' : '') + ' · ' + categories.length + ' catégorie' + (categories.length > 1 ? 's' : '')}{!isPremium && <span className="hidden sm:inline">{' · plan gratuit'}</span>}</>}
        actions={<>
          <button onClick={() => setShowTrash(true)} className="btn-ghost relative" aria-label="Corbeille">
            <Icon name="trash" size={16} /> <span className="hidden sm:inline">Corbeille</span>
            {trashCount > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">{trashCount}</span>}
          </button>
          {(isPremium || categories.length > 0) && <button onClick={() => setShowCats(true)} className="btn-ghost"><Icon name="folder" size={16} /> Catégories</button>}
          {categories.length > 0 && <button onClick={openCatalog} className="btn-ghost"><Icon name="book" size={16} /> Importer</button>}
          {categories.length > 0 && <button onClick={openNewDish} className="btn-primary hidden lg:inline-flex"><Icon name="plus" size={16} /> Plat</button>}
        </>}
      />

      {!isPremium && (
        <div className="rounded-2xl p-5 mb-5 bg-ink-950 text-white relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gold-400/10" />
          <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1"><Icon name="crown" size={18} className="text-gold-400" /><h2 className="font-bold text-gold-400">Le menu complet est inclus dans l&apos;abonnement</h2></div>
              <p className="text-sm text-white/60 leading-relaxed">Le plan gratuit affiche uniquement vos plats du jour. Avec l&apos;abonnement : plats et catégories illimités, et {QR_KITS_OFFERED} kits QR code offerts.</p>
              <Link href="/dashboard/specials" className="inline-flex items-center gap-1 text-sm text-gold-300 font-semibold mt-2 underline">Gérer mes plats du jour</Link>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              <p className="font-display font-bold text-gold-400 text-lg">{SUBSCRIPTION_PRICE_LABEL}<span className="text-xs text-white/40 font-sans font-normal"> / an</span></p>
              <a href={subscribeLink(restaurant)} target="_blank" rel="noreferrer" className="btn-gold">Souscrire</a>
            </div>
          </div>
        </div>
      )}

      {categories.length === 0 ? (
        !isPremium ? null : <EmptyState icon="folder" title="Commencez par créer une catégorie" text="Par exemple : Entrées, Plats, Boissons, Desserts. Vous pourrez ensuite y ajouter vos plats."
          action={<button onClick={() => setShowCats(true)} className="btn-primary"><Icon name="plus" size={16} /> Créer une catégorie</button>} />
      ) : (
        <>
          {/* Recherche + filtres */}
          <div className="sticky top-14 lg:top-0 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 py-2 bg-[#FAF9F6]/95 backdrop-blur space-y-2.5 mb-3">
            <div className="relative">
              <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
              <input type="search" value={searchDish} onChange={e => setSearchDish(e.target.value)} placeholder="Rechercher un plat…" className="input-field !pl-11 !py-2.5" />
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
              <button onClick={() => setFilterCat(null)} className={'chip ' + (!filterCat ? 'chip-on' : 'chip-off')}>Tout <span className="opacity-60">{dishes.length}</span></button>
              {categories.map(cat => (
                <button key={cat.id} onClick={() => setFilterCat(cat.id)} className={'chip ' + (filterCat === cat.id ? 'chip-on' : 'chip-off')}>
                  {cat.name} <span className="opacity-60">{dishes.filter(d => d.category_id === cat.id).length}</span>
                </button>
              ))}
            </div>
          </div>

          {dishes.length === 0 ? (
            <EmptyState icon="utensils" title="Aucun plat pour l'instant" text="Ajoutez vos plats un par un, ou importez-les depuis notre catalogue de plats sénégalais."
              action={<div className="flex gap-2 flex-wrap justify-center"><button onClick={openNewDish} className="btn-primary"><Icon name="plus" size={16} /> Ajouter un plat</button><button onClick={openCatalog} className="btn-ghost"><Icon name="book" size={16} /> Importer</button></div>} />
          ) : filteredDishes.length === 0 ? (
            <EmptyState icon="search" title="Aucun plat trouvé" text="Essayez un autre mot ou une autre catégorie." />
          ) : (
            <div className="space-y-6">
              {categories.map(cat => {
                const cd = filteredDishes.filter(d => d.category_id === cat.id);
                if (!cd.length) return null;
                return (
                  <section key={cat.id}>
                    <h3 className="text-xs font-semibold text-ink-400 uppercase tracking-wider mb-2 px-1">{cat.name}</h3>
                    <div className="panel divide-y divide-ink-100 overflow-hidden">
                      {cd.map(dish => {
                        const pa = isPromoActive(dish);
                        return (
                          <div key={dish.id} className={'flex items-center gap-3 p-3 sm:p-3.5 ' + (!dish.is_available ? 'bg-red-50/40' : '')}>
                            <div role="button" tabIndex={0} onClick={() => openEditDish(dish)} onKeyDown={e => { if (e.key === 'Enter') openEditDish(dish); }} className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer">
                              {dish.image_url
                                ? <img src={dish.image_url} alt="" className={'w-14 h-14 rounded-xl object-cover flex-shrink-0 ' + (!dish.is_available ? 'grayscale opacity-60' : '')} />
                                : <div className="w-14 h-14 rounded-xl bg-ink-50 text-ink-300 flex items-center justify-center flex-shrink-0"><Icon name="utensils" size={20} /></div>}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={'font-semibold text-[15px] text-ink-900 ' + (!dish.is_available ? 'line-through text-ink-400' : '')}>{dish.name}</span>
                                  {!dish.is_available && <span className="badge bg-red-100 text-red-600">Épuisé</span>}
                                  {pa && <span className="badge bg-amber-100 text-amber-700">Promo</span>}
                                </div>
                                {dish.description && <p className="text-xs text-ink-400 truncate mt-0.5">{dish.description}</p>}
                                <div className="flex items-center gap-x-1.5 gap-y-0.5 mt-1 flex-wrap">
                                  {pa ? <><span className="text-xs text-ink-300 line-through whitespace-nowrap">{dish.price.toLocaleString()} F</span><span className="font-bold text-amber-600 text-sm whitespace-nowrap">{dish.promo_price.toLocaleString()} F</span></>
                                    : <span className="font-bold text-ink-900 text-sm whitespace-nowrap">{dish.price.toLocaleString()} F</span>}
                                </div>
                                {pa && (
                                  <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                                    {dish.promo_expires_at && <span className="text-amber-600">jusqu&apos;au {new Date(dish.promo_expires_at).toLocaleDateString('fr-FR')}</span>}
                                    <button onClick={e => { e.stopPropagation(); removePromo(dish.id); }} className="font-semibold text-amber-700 underline underline-offset-2">Retirer</button>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                              <div className="flex items-center gap-2">
                                <span className={'text-[11px] font-medium hidden sm:inline ' + (dish.is_available ? 'text-emerald-600' : 'text-red-500')}>{dish.is_available ? 'Disponible' : 'Épuisé'}</span>
                                <Toggle on={!!dish.is_available} onChange={() => toggleDish(dish.id, dish.is_available)} label={dish.is_available ? 'Marquer épuisé' : 'Remettre disponible'} />
                              </div>
                              <div className="flex items-center gap-0.5">
                                <button onClick={() => openEditDish(dish)} className="btn-icon !w-8 !h-8" aria-label="Modifier"><Icon name="edit" size={15} /></button>
                                <button onClick={() => deleteDish(dish.id)} className="btn-icon !w-8 !h-8 hover:!text-red-600 hover:!bg-red-50" aria-label="Supprimer"><Icon name="trash" size={15} /></button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Bouton flottant mobile */}
      {categories.length > 0 && (
        <button onClick={openNewDish} className="lg:hidden fixed right-4 z-30 w-14 h-14 rounded-2xl bg-ink-900 text-white shadow-xl shadow-ink-900/25 flex items-center justify-center active:scale-95 transition-transform" style={{ bottom: 'calc(84px + env(safe-area-inset-bottom))' }} aria-label="Ajouter un plat">
          <Icon name="plus" size={24} />
        </button>
      )}

      {/* ---------- Fenêtre : catégories ---------- */}
      <Sheet open={showCats} onClose={() => { setShowCats(false); setEditCatId(null); }} title="Catégories" subtitle={!isPremium ? categories.length + ' catégorie(s) · abonnement requis pour en ajouter' : categories.length + ' catégorie(s)'}>
        <form onSubmit={e => { e.preventDefault(); addCategory(); }} className="flex gap-2 mb-4">
          <input type="text" value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="ex : Entrées, Plats, Boissons…" className="input-field flex-1" />
          <button type="submit" disabled={saving || !newCatName.trim()} className="btn-primary flex-shrink-0"><Icon name="plus" size={16} /> Ajouter</button>
        </form>
        {categories.length === 0 ? <p className="text-center text-sm text-ink-400 py-6">Aucune catégorie.</p> : (
          <div className="space-y-2">
            {categories.map(cat => (
              <div key={cat.id} className="flex items-center gap-2 p-2.5 pl-3.5 rounded-xl border border-ink-100">
                {editCatId === cat.id ? (
                  <form onSubmit={e => { e.preventDefault(); renameCategory(); }} className="flex gap-2 flex-1">
                    <input autoFocus type="text" value={editCatName} onChange={e => setEditCatName(e.target.value)} className="input-field !py-2 flex-1" />
                    <button type="submit" disabled={saving} className="btn-primary !py-2 !px-3"><Icon name="check" size={16} /></button>
                    <button type="button" onClick={() => setEditCatId(null)} className="btn-ghost !py-2 !px-3"><Icon name="x" size={16} /></button>
                  </form>
                ) : (
                  <>
                    <span className="flex-1 font-medium text-ink-800">{cat.name}</span>
                    <span className="text-xs text-ink-400">{dishes.filter(d => d.category_id === cat.id).length} plats</span>
                    <button onClick={() => { setEditCatId(cat.id); setEditCatName(cat.name); }} className="btn-icon !w-8 !h-8" aria-label="Renommer"><Icon name="edit" size={15} /></button>
                    <button onClick={() => deleteCategory(cat.id)} className="btn-icon !w-8 !h-8 hover:!text-red-600 hover:!bg-red-50" aria-label="Supprimer"><Icon name="trash" size={15} /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </Sheet>

      {/* ---------- Fenêtre : plat ---------- */}
      <Sheet open={showDish} onClose={closeDish} title={editDish ? 'Modifier le plat' : 'Nouveau plat'}
        footer={<div className="flex gap-2"><button onClick={closeDish} className="btn-ghost flex-1">Annuler</button><button onClick={saveDish} disabled={saving} className="btn-primary flex-[2]">{saving ? 'Enregistrement…' : editDish ? 'Enregistrer' : 'Ajouter le plat'}</button></div>}>
        <div className="space-y-4">
          <label className="flex items-center gap-4 p-3 rounded-2xl border-2 border-dashed border-ink-200 cursor-pointer hover:border-ink-400 transition-colors">
            {imagePreview ? <img src={imagePreview} alt="" className="w-20 h-20 rounded-xl object-cover" /> : <div className="w-20 h-20 rounded-xl bg-ink-50 text-ink-300 flex items-center justify-center"><Icon name="image" size={26} /></div>}
            <div className="text-sm"><p className="font-semibold text-ink-800">{imagePreview ? 'Changer la photo' : 'Ajouter une photo'}</p><p className="text-xs text-ink-400 mt-0.5">Elle est compressée automatiquement.</p></div>
            <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0] || null; setDishForm({ ...dishForm, image: f }); if (f) setImagePreview(URL.createObjectURL(f)); }} />
          </label>
          <div><label className="field-label">Nom du plat *</label><input type="text" value={dishForm.name} onChange={e => setDishForm({ ...dishForm, name: e.target.value })} placeholder="ex : Thiéboudienne" className="input-field" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="field-label">Prix (FCFA) *</label><input type="number" inputMode="numeric" min="0" value={dishForm.price} onChange={e => setDishForm({ ...dishForm, price: e.target.value })} placeholder="3500" className="input-field" /></div>
            <div><label className="field-label">Catégorie *</label><select value={dishForm.category_id} onChange={e => setDishForm({ ...dishForm, category_id: e.target.value })} className="input-field">{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          </div>
          <div><label className="field-label">Description</label><textarea value={dishForm.description} onChange={e => setDishForm({ ...dishForm, description: e.target.value })} placeholder="Décrivez le plat…" className="input-field" rows={2} /></div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <p className="text-sm font-semibold text-amber-800 mb-3 flex items-center gap-1.5"><Icon name="tag" size={15} /> Promotion <span className="font-normal text-amber-600">(facultatif)</span></p>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="field-label !text-amber-700">Prix promo</label><input type="number" inputMode="numeric" min="0" value={dishForm.promo_price} onChange={e => setDishForm({ ...dishForm, promo_price: e.target.value })} placeholder="ex : 2500" className="input-field" /></div>
              <div><label className="field-label !text-amber-700">Expire le</label><input type="date" value={dishForm.promo_expires_at} onChange={e => setDishForm({ ...dishForm, promo_expires_at: e.target.value })} className="input-field" /></div>
            </div>
          </div>
        </div>
      </Sheet>

      {/* ---------- Fenêtre : catalogue ---------- */}
      <Sheet wide open={showCatalog} onClose={() => setShowCatalog(false)} title="Catalogue de plats" subtitle="Cochez les plats que vous proposez et fixez vos prix"
        footer={<div className="flex items-center justify-between gap-3"><span className="text-sm text-ink-500">{selectedCount} sélectionné{selectedCount > 1 ? 's' : ''}</span><button onClick={importFromCatalog} disabled={importing || selectedCount === 0} className="btn-primary">{importing ? 'Import en cours…' : 'Importer les plats'}</button></div>}>
        {catalogLoading ? <div className="space-y-2">{[1, 2, 3, 4].map(i => <div key={i} className="skeleton h-14" />)}</div> : catalogData.length === 0 ? <p className="text-center text-sm text-ink-400 py-8">Le catalogue est vide.</p> : catalogData.map(cat => {
          const allSelected = cat.dishes.length > 0 && cat.dishes.every((d: any) => selectedItems[cat.category + '::' + d.name]);
          return (
            <div key={cat.category} className="mb-6 last:mb-0">
              <div className="flex items-center justify-between mb-2">
                <p className="font-semibold text-ink-900"><span className="mr-1.5">{cat.emoji}</span>{cat.category}</p>
                <button onClick={() => allSelected ? deselectAllInCategory(cat.category, cat.dishes) : selectAllInCategory(cat.category, cat.dishes)} className="text-xs font-semibold text-gold-600">{allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}</button>
              </div>
              <div className="space-y-1.5">
                {cat.dishes.map((dish: any) => {
                  const key = cat.category + '::' + dish.name;
                  const sel = selectedItems[key];
                  return (
                    <div key={dish.name} onClick={() => toggleCatalogItem(cat.category, dish.name)} className={'flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-colors ' + (sel ? 'bg-gold-50 border-gold-300' : 'bg-white border-ink-100 hover:border-ink-300')}>
                      <span className={'w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 ' + (sel ? 'bg-ink-900 text-white' : 'border-2 border-ink-200')}>{sel && <Icon name="check" size={13} strokeWidth={3} />}</span>
                      {dish.image_url ? <img src={dish.image_url} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" /> : null}
                      <div className="flex-1 min-w-0"><p className="text-sm font-medium text-ink-900">{dish.name}</p>{dish.desc && <p className="text-[11px] text-ink-400 truncate">{dish.desc}</p>}</div>
                      <div onClick={e => e.stopPropagation()} className="flex-shrink-0">
                        {sel ? (
                          <div className="flex items-center gap-1"><input type="number" inputMode="numeric" min="0" placeholder="Prix" value={catalogPrices[key] || ''} onChange={e => setCatalogPrice(cat.category, dish.name, e.target.value)} className="w-20 px-2 py-1.5 rounded-lg border border-ink-200 text-base sm:text-sm text-right outline-none focus:border-ink-900" /><span className="text-xs text-ink-400">F</span></div>
                        ) : (
                          <button onClick={() => prefillFromCatalog(cat.category, dish)} className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-ink-50 text-ink-600 hover:bg-ink-100">Personnaliser</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </Sheet>

      {/* ---------- Fenêtre : corbeille ---------- */}
      <Sheet open={showTrash} onClose={() => setShowTrash(false)} title="Corbeille" subtitle={trashCount + ' élément(s)'}
        footer={trashCount > 0 ? <button onClick={emptyTrash} className="btn-ghost w-full !text-red-600 !border-red-200 hover:!bg-red-50"><Icon name="trash" size={16} /> Vider la corbeille</button> : undefined}>
        {trashCount === 0 ? <p className="text-center text-ink-400 py-10 text-sm">La corbeille est vide</p> : (
          <div className="space-y-2">
            {trashedCats.map(cat => (
              <div key={'tc-' + cat.id} className="flex items-center gap-3 p-3 rounded-xl border border-ink-100">
                <span className="w-10 h-10 rounded-xl bg-ink-50 text-ink-400 flex items-center justify-center"><Icon name="folder" size={18} /></span>
                <div className="flex-1 min-w-0"><p className="font-semibold text-sm text-ink-700">{cat.name}</p><p className="text-xs text-ink-400">Catégorie · supprimée le {new Date(cat.deleted_at).toLocaleDateString('fr-FR')}</p></div>
                <button onClick={() => restoreCategory(cat.id)} className="btn-icon !w-8 !h-8 !text-emerald-600 hover:!bg-emerald-50" aria-label="Restaurer"><Icon name="restore" size={16} /></button>
                <button onClick={() => permanentDeleteCategory(cat.id)} className="btn-icon !w-8 !h-8 hover:!text-red-600 hover:!bg-red-50" aria-label="Supprimer définitivement"><Icon name="trash" size={16} /></button>
              </div>
            ))}
            {trashedDishes.map(dish => {
              const cat = [...categories, ...trashedCats].find(c => c.id === dish.category_id);
              return (
                <div key={'td-' + dish.id} className="flex items-center gap-3 p-3 rounded-xl border border-ink-100">
                  {dish.image_url ? <img src={dish.image_url} alt="" className="w-10 h-10 rounded-xl object-cover opacity-70" /> : <span className="w-10 h-10 rounded-xl bg-ink-50 text-ink-400 flex items-center justify-center"><Icon name="utensils" size={18} /></span>}
                  <div className="flex-1 min-w-0"><p className="font-semibold text-sm text-ink-700 truncate">{dish.name}</p><p className="text-xs text-ink-400 truncate">{cat?.name || 'Sans catégorie'} · {dish.price?.toLocaleString()} F · le {new Date(dish.deleted_at).toLocaleDateString('fr-FR')}</p></div>
                  <button onClick={() => restoreDish(dish.id)} className="btn-icon !w-8 !h-8 !text-emerald-600 hover:!bg-emerald-50" aria-label="Restaurer"><Icon name="restore" size={16} /></button>
                  <button onClick={() => permanentDeleteDish(dish.id)} className="btn-icon !w-8 !h-8 hover:!text-red-600 hover:!bg-red-50" aria-label="Supprimer définitivement"><Icon name="trash" size={16} /></button>
                </div>
              );
            })}
          </div>
        )}
      </Sheet>
    </div>
  );
}
