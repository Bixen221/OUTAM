'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, PageSkeleton, Sheet } from '@/components/ui';

// Données gardées en mémoire entre deux visites de l'onglet
const cache: { categories?: any[]; dishes?: any[]; trashedCats?: any[]; trashedDishes?: any[] } = {};

export default function AdminCatalog() {
  const [loading, setLoading] = useState(!cache.categories);
  const [categories, setCategories] = useState<any[]>(cache.categories || []);
  const [dishes, setDishes] = useState<any[]>(cache.dishes || []);
  const [trashedCats, setTrashedCats] = useState<any[]>(cache.trashedCats || []);
  const [trashedDishes, setTrashedDishes] = useState<any[]>(cache.trashedDishes || []);
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCat, setNewCat] = useState({ name: '', emoji: '' });
  const [editCat, setEditCat] = useState<any>(null);
  const [showAddDish, setShowAddDish] = useState(false);
  const [dishForm, setDishForm] = useState({ name: '', description: '', category_id: '', image: null as File | null });
  const [editDish, setEditDish] = useState<any>(null);
  const [editDishImage, setEditDishImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [openCat, setOpenCat] = useState<any>(null);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    const [cats, d, tCats, tDishes] = await Promise.all([
      supabase.from('catalog_categories').select('*').is('deleted_at', null).order('sort_order'),
      supabase.from('catalog_dishes').select('*').is('deleted_at', null).order('sort_order'),
      supabase.from('catalog_categories').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
      supabase.from('catalog_dishes').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
    ]);
    cache.categories = cats.data || []; cache.dishes = d.data || []; cache.trashedCats = tCats.data || []; cache.trashedDishes = tDishes.data || [];
    setCategories(cache.categories); setDishes(cache.dishes); setTrashedCats(cache.trashedCats); setTrashedDishes(cache.trashedDishes);
    setLoading(false);
  }

  async function addCategory() {
    if (!newCat.name.trim()) return;
    setSaving(true);
    await supabase.from('catalog_categories').insert({ name: newCat.name.trim(), emoji: newCat.emoji || '🍽️', sort_order: categories.length });
    setNewCat({ name: '', emoji: '' }); setShowAddCat(false); setSaving(false); await loadData(); showToast('Catégorie ajoutée');
  }
  async function updateCategory() {
    if (!editCat || !editCat.name.trim()) return;
    setSaving(true);
    await supabase.from('catalog_categories').update({ name: editCat.name, emoji: editCat.emoji }).eq('id', editCat.id);
    setEditCat(null); setSaving(false); await loadData(); showToast('Catégorie modifiée');
  }
  async function deleteCategory(id: any) {
    if (!confirm('Supprimer cette catégorie et ses plats ? Vous pourrez les restaurer depuis la corbeille.')) return;
    const now = new Date().toISOString();
    await supabase.from('catalog_dishes').update({ deleted_at: now }).eq('category_id', id).is('deleted_at', null);
    await supabase.from('catalog_categories').update({ deleted_at: now }).eq('id', id);
    await loadData(); showToast('Catégorie mise à la corbeille');
  }
  async function restoreCategory(id: any) {
    await supabase.from('catalog_categories').update({ deleted_at: null }).eq('id', id);
    await supabase.from('catalog_dishes').update({ deleted_at: null }).eq('category_id', id);
    await loadData(); showToast('Catégorie restaurée');
  }
  async function permanentDeleteCategory(id: any) {
    if (!confirm('Supprimer définitivement ? Cette action est irréversible.')) return;
    await supabase.from('catalog_dishes').delete().eq('category_id', id);
    await supabase.from('catalog_categories').delete().eq('id', id);
    await loadData(); showToast('Catégorie supprimée définitivement');
  }

  async function uploadCatalogImage(file: File) {
    const ext = file.name.split('.').pop();
    const name = 'catalog_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6) + '.' + ext;
    const { error } = await supabase.storage.from('dish-images').upload(name, file, { contentType: file.type });
    if (error) return '';
    const { data } = supabase.storage.from('dish-images').getPublicUrl(name);
    return data.publicUrl;
  }

  async function addDish() {
    if (!dishForm.name.trim() || !dishForm.category_id) { showToast('Remplissez le nom et la catégorie', 'error'); return; }
    setSaving(true);
    const catDishes = dishes.filter(d => d.category_id === parseInt(dishForm.category_id));
    let imgUrl = '';
    if (dishForm.image) { imgUrl = await uploadCatalogImage(dishForm.image); }
    await supabase.from('catalog_dishes').insert({ name: dishForm.name.trim(), description: dishForm.description.trim(), category_id: parseInt(dishForm.category_id), sort_order: catDishes.length, image_url: imgUrl });
    setDishForm({ name: '', description: '', category_id: '', image: null }); setShowAddDish(false); setSaving(false); await loadData(); showToast('Plat ajouté au catalogue');
  }
  async function updateDish() {
    if (!editDish || !editDish.name.trim()) return;
    setSaving(true);
    let editImgUrl = editDish.image_url || '';
    if (editDishImage) { editImgUrl = await uploadCatalogImage(editDishImage); }
    await supabase.from('catalog_dishes').update({ name: editDish.name, description: editDish.description, category_id: editDish.category_id, image_url: editImgUrl }).eq('id', editDish.id);
    setEditDish(null); setEditDishImage(null); setSaving(false); await loadData(); showToast('Plat modifié');
  }
  async function deleteDish(id: any) {
    await supabase.from('catalog_dishes').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    await loadData(); showToast('Plat mis à la corbeille');
  }
  async function restoreDish(id: any) {
    await supabase.from('catalog_dishes').update({ deleted_at: null }).eq('id', id);
    await loadData(); showToast('Plat restauré');
  }
  async function permanentDeleteDish(id: any) {
    if (!confirm('Supprimer définitivement ?')) return;
    await supabase.from('catalog_dishes').delete().eq('id', id);
    await loadData(); showToast('Plat supprimé définitivement');
  }
  async function emptyTrash() {
    if (!confirm('Vider la corbeille ? Cette action est irréversible.')) return;
    for (const c of trashedCats) { await supabase.from('catalog_dishes').delete().eq('category_id', c.id); await supabase.from('catalog_categories').delete().eq('id', c.id); }
    for (const d of trashedDishes) { await supabase.from('catalog_dishes').delete().eq('id', d.id); }
    await loadData(); showToast('Corbeille vidée');
  }

  if (loading) return <PageSkeleton />;
  const trashCount = trashedCats.length + trashedDishes.length;

  return (
    <div>
      <PageHeader title="Catalogue de plats" subtitle={'Les plats que les restaurants peuvent importer · ' + dishes.length + ' plats dans ' + categories.length + ' catégories'}
        actions={<>
          <button onClick={() => setShowTrash(true)} className="btn-ghost relative"><Icon name="trash" size={16} /> <span className="hidden sm:inline">Corbeille</span>{trashCount > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">{trashCount}</span>}</button>
          <button onClick={() => setShowAddCat(true)} className="btn-ghost"><Icon name="folder" size={16} /> Catégorie</button>
          <button onClick={() => { setDishForm({ name: '', description: '', category_id: categories[0]?.id?.toString() || '', image: null }); setShowAddDish(true); }} className="btn-primary"><Icon name="plus" size={16} /> Plat</button>
        </>} />

      {categories.length === 0 ? <EmptyState icon="book" title="Aucune catégorie dans le catalogue" action={<button onClick={() => setShowAddCat(true)} className="btn-primary"><Icon name="plus" size={16} /> Créer une catégorie</button>} /> : (
        <div className="space-y-3">
          {categories.map(cat => {
            const catDishes = dishes.filter(d => d.category_id === cat.id);
            const open = openCat === null || openCat === cat.id;
            return (
              <section key={cat.id} className="panel overflow-hidden">
                <div className="flex items-center gap-3 p-4">
                  <button onClick={() => setOpenCat(openCat === cat.id ? null : cat.id)} className="flex items-center gap-2.5 flex-1 min-w-0 text-left">
                    <span className="text-2xl">{cat.emoji}</span>
                    <span className="font-semibold text-ink-900 truncate">{cat.name}</span>
                    <span className="badge bg-ink-100 text-ink-500">{catDishes.length}</span>
                  </button>
                  <button onClick={() => setEditCat({ ...cat })} className="btn-icon !w-8 !h-8" aria-label="Modifier la catégorie"><Icon name="edit" size={15} /></button>
                  <button onClick={() => deleteCategory(cat.id)} className="btn-icon !w-8 !h-8 hover:!text-red-700 hover:!bg-red-50" aria-label="Supprimer la catégorie"><Icon name="trash" size={15} /></button>
                </div>
                {open && (
                  <div className="border-t border-ink-100 divide-y divide-ink-100">
                    {catDishes.length === 0 && <p className="text-sm text-ink-500 py-4 text-center">Aucun plat dans cette catégorie</p>}
                    {catDishes.map(dish => (
                      <div key={dish.id} className="flex items-center gap-3 px-4 py-3">
                        {dish.image_url ? <img src={dish.image_url} alt="" className="w-11 h-11 rounded-lg object-cover flex-shrink-0" /> : <span className="w-11 h-11 rounded-lg bg-ink-50 text-ink-500 flex items-center justify-center flex-shrink-0"><Icon name="utensils" size={18} /></span>}
                        <div className="flex-1 min-w-0"><p className="font-medium text-sm text-ink-900">{dish.name}</p>{dish.description && <p className="text-xs text-ink-500 truncate">{dish.description}</p>}</div>
                        <button onClick={() => { setEditDish({ ...dish }); setEditDishImage(null); }} className="btn-icon !w-8 !h-8" aria-label="Modifier"><Icon name="edit" size={15} /></button>
                        <button onClick={() => deleteDish(dish.id)} className="btn-icon !w-8 !h-8 hover:!text-red-700 hover:!bg-red-50" aria-label="Supprimer"><Icon name="trash" size={15} /></button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Nouvelle catégorie */}
      <Sheet open={showAddCat} onClose={() => setShowAddCat(false)} title="Nouvelle catégorie"
        footer={<div className="flex gap-2"><button onClick={() => setShowAddCat(false)} className="btn-ghost flex-1">Annuler</button><button onClick={addCategory} disabled={saving} className="btn-primary flex-[2]">{saving ? '…' : 'Ajouter'}</button></div>}>
        <div className="flex gap-2">
          <div className="w-20"><label className="field-label">Emoji</label><input type="text" value={newCat.emoji} onChange={e => setNewCat({ ...newCat, emoji: e.target.value })} placeholder="🍽️" className="input-field text-center" /></div>
          <div className="flex-1"><label className="field-label">Nom</label><input type="text" value={newCat.name} onChange={e => setNewCat({ ...newCat, name: e.target.value })} placeholder="Nom de la catégorie" className="input-field" onKeyDown={e => e.key === 'Enter' && addCategory()} /></div>
        </div>
      </Sheet>

      {/* Modifier catégorie */}
      <Sheet open={!!editCat} onClose={() => setEditCat(null)} title="Modifier la catégorie"
        footer={<div className="flex gap-2"><button onClick={() => setEditCat(null)} className="btn-ghost flex-1">Annuler</button><button onClick={updateCategory} disabled={saving} className="btn-primary flex-[2]">{saving ? '…' : 'Enregistrer'}</button></div>}>
        {editCat && (
          <div className="flex gap-2">
            <div className="w-20"><label className="field-label">Emoji</label><input type="text" value={editCat.emoji || ''} onChange={e => setEditCat({ ...editCat, emoji: e.target.value })} className="input-field text-center" /></div>
            <div className="flex-1"><label className="field-label">Nom</label><input type="text" value={editCat.name} onChange={e => setEditCat({ ...editCat, name: e.target.value })} className="input-field" onKeyDown={e => e.key === 'Enter' && updateCategory()} /></div>
          </div>
        )}
      </Sheet>

      {/* Nouveau plat */}
      <Sheet open={showAddDish} onClose={() => setShowAddDish(false)} title="Nouveau plat au catalogue"
        footer={<div className="flex gap-2"><button onClick={() => setShowAddDish(false)} className="btn-ghost flex-1">Annuler</button><button onClick={addDish} disabled={saving} className="btn-primary flex-[2]">{saving ? '…' : 'Ajouter'}</button></div>}>
        <div className="space-y-4">
          <div><label className="field-label">Nom *</label><input type="text" value={dishForm.name} onChange={e => setDishForm({ ...dishForm, name: e.target.value })} placeholder="ex : Thiéboudienne" className="input-field" /></div>
          <div><label className="field-label">Catégorie *</label><select value={dishForm.category_id} onChange={e => setDishForm({ ...dishForm, category_id: e.target.value })} className="input-field"><option value="">Choisir…</option>{categories.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select></div>
          <div><label className="field-label">Photo</label><input type="file" accept="image/*" onChange={e => setDishForm({ ...dishForm, image: e.target.files?.[0] || null })} className="input-field !py-2.5" /></div>
          <div><label className="field-label">Description</label><textarea value={dishForm.description} onChange={e => setDishForm({ ...dishForm, description: e.target.value })} placeholder="Description du plat…" className="input-field" rows={2} /></div>
        </div>
      </Sheet>

      {/* Modifier plat */}
      <Sheet open={!!editDish} onClose={() => setEditDish(null)} title="Modifier le plat"
        footer={<div className="flex gap-2"><button onClick={() => setEditDish(null)} className="btn-ghost flex-1">Annuler</button><button onClick={updateDish} disabled={saving} className="btn-primary flex-[2]">{saving ? '…' : 'Enregistrer'}</button></div>}>
        {editDish && (
          <div className="space-y-4">
            <div><label className="field-label">Nom *</label><input type="text" value={editDish.name} onChange={e => setEditDish({ ...editDish, name: e.target.value })} className="input-field" /></div>
            <div><label className="field-label">Catégorie *</label><select value={editDish.category_id} onChange={e => setEditDish({ ...editDish, category_id: parseInt(e.target.value) })} className="input-field">{categories.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select></div>
            <div>
              <label className="field-label">Photo</label>
              <div className="flex items-center gap-3">
                {editDish.image_url && <img src={editDish.image_url} alt="" className="w-12 h-12 rounded-lg object-cover" />}
                <input type="file" accept="image/*" onChange={e => setEditDishImage(e.target.files?.[0] || null)} className="input-field !py-2.5 flex-1" />
              </div>
            </div>
            <div><label className="field-label">Description</label><textarea value={editDish.description || ''} onChange={e => setEditDish({ ...editDish, description: e.target.value })} className="input-field" rows={2} /></div>
          </div>
        )}
      </Sheet>

      {/* Corbeille */}
      <Sheet open={showTrash} onClose={() => setShowTrash(false)} title="Corbeille" subtitle={trashCount + ' élément(s) supprimé(s)'}
        footer={trashCount > 0 ? <button onClick={emptyTrash} className="btn-ghost w-full !text-red-700 !border-red-200 hover:!bg-red-50"><Icon name="trash" size={16} /> Vider la corbeille</button> : undefined}>
        {trashCount === 0 ? <p className="text-center text-ink-500 py-10 text-sm">La corbeille est vide</p> : (
          <div className="space-y-2">
            {trashedCats.map(cat => (
              <div key={'cat-' + cat.id} className="flex items-center gap-3 p-3 rounded-xl border border-ink-100">
                <span className="text-xl w-10 text-center">{cat.emoji}</span>
                <div className="flex-1 min-w-0"><p className="font-semibold text-sm text-ink-700">{cat.name}</p><p className="text-xs text-ink-500">Catégorie · supprimée le {new Date(cat.deleted_at).toLocaleDateString('fr-FR')}</p></div>
                <button onClick={() => restoreCategory(cat.id)} className="btn-icon !w-8 !h-8 !text-emerald-700 hover:!bg-emerald-50" aria-label="Restaurer"><Icon name="restore" size={16} /></button>
                <button onClick={() => permanentDeleteCategory(cat.id)} className="btn-icon !w-8 !h-8 hover:!text-red-700 hover:!bg-red-50" aria-label="Supprimer définitivement"><Icon name="trash" size={16} /></button>
              </div>
            ))}
            {trashedDishes.map(dish => {
              const cat = [...categories, ...trashedCats].find(c => c.id === dish.category_id);
              return (
                <div key={'dish-' + dish.id} className="flex items-center gap-3 p-3 rounded-xl border border-ink-100">
                  <div className="flex-1 min-w-0"><p className="font-semibold text-sm text-ink-700">{dish.name}</p><p className="text-xs text-ink-500">{cat ? cat.name : 'Catégorie inconnue'} · supprimé le {new Date(dish.deleted_at).toLocaleDateString('fr-FR')}</p></div>
                  <button onClick={() => restoreDish(dish.id)} className="btn-icon !w-8 !h-8 !text-emerald-700 hover:!bg-emerald-50" aria-label="Restaurer"><Icon name="restore" size={16} /></button>
                  <button onClick={() => permanentDeleteDish(dish.id)} className="btn-icon !w-8 !h-8 hover:!text-red-700 hover:!bg-red-50" aria-label="Supprimer définitivement"><Icon name="trash" size={16} /></button>
                </div>
              );
            })}
          </div>
        )}
      </Sheet>
    </div>
  );
}
