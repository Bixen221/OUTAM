'use client';
import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/dashboard-context';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { PageHeader } from '@/components/ui';
import { SUBSCRIPTION_PRICE_LABEL, subscribeLink } from '@/lib/plans';

export default function SpecialsPage() {
  const { restaurant, categories, dishes, dailySpecials, reload, isPremium, maxSpecials } = useDashboard();
  const [specialForm, setSpecialForm] = useState({ name: '', description: '', price: '' });
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const today = new Date().toISOString().split('T')[0];
  const atLimit = !isPremium && dailySpecials.length >= maxSpecials;

  async function addFromDish(dish: any) {
    if (dailySpecials.some(s => s.name === dish.name)) return;
    if (atLimit) { showToast('Limite de ' + maxSpecials + ' plats du jour en gratuit. Passez à l\'abonnement pour en ajouter plus !', 'error'); return; }
    setBusy('d' + dish.id);
    await supabase.from('daily_specials').insert({ restaurant_id: restaurant.id, name: dish.name, description: dish.description || '', price: dish.price, image_url: dish.image_url || '', valid_date: today });
    await reload(); setBusy(null); showToast(dish.name + ' ajouté au menu du jour');
  }

  async function addCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!specialForm.name.trim() || !specialForm.price) { showToast('Remplissez le nom et le prix', 'error'); return; }
    if (parseInt(specialForm.price) < 0) { showToast('Le prix ne peut pas être négatif', 'error'); return; }
    if (atLimit) { showToast('Limite de ' + maxSpecials + ' plats du jour en gratuit. Passez à l\'abonnement pour en ajouter plus !', 'error'); return; }
    setBusy('custom');
    await supabase.from('daily_specials').insert({ restaurant_id: restaurant.id, name: specialForm.name.trim(), description: specialForm.description.trim(), price: Math.max(0, parseInt(specialForm.price)), image_url: '', valid_date: today });
    setSpecialForm({ name: '', description: '', price: '' });
    await reload(); setBusy(null); showToast('Plat spécial ajouté');
  }

  async function deleteSpecial(id: any) {
    setBusy('s' + id);
    await supabase.from('daily_specials').delete().eq('id', id);
    await reload(); setBusy(null); showToast('Plat du jour supprimé');
  }

  const dateLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="space-y-6">
      <PageHeader title="Plats du jour" subtitle={<span className="capitalize">{dateLabel}</span>} actions={!isPremium ? <span className={'badge ' + (atLimit ? 'bg-red-100 text-red-600' : 'bg-ink-100 text-ink-600')}>{dailySpecials.length}/{maxSpecials} en plan gratuit</span> : undefined} />

      {/* Plats du jour actuels */}
      <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200">
        <div className="flex items-center gap-2 mb-3"><span className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center"><Icon name="flame" size={16} /></span><h2 className="font-semibold text-ink-900">Au menu aujourd&apos;hui</h2></div>
        {dailySpecials.length === 0 ? (
          <p className="text-sm text-amber-800/70 py-4 text-center">Aucun plat du jour. Choisissez-en un ci-dessous : il apparaîtra en haut de votre menu.</p>
        ) : (
          <div className="space-y-2">
            {dailySpecials.map(sp => (
              <div key={sp.id} className="flex items-center gap-3 bg-white rounded-xl p-2.5 border border-amber-100">
                {sp.image_url ? <img src={sp.image_url} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" /> : <span className="w-12 h-12 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center flex-shrink-0"><Icon name="flame" size={20} /></span>}
                <div className="flex-1 min-w-0"><p className="font-semibold text-sm text-ink-900 truncate">{sp.name}</p>{sp.description && <p className="text-xs text-ink-400 truncate">{sp.description}</p>}</div>
                <span className="font-bold text-amber-600 text-sm flex-shrink-0">{sp.price.toLocaleString()} F</span>
                <button onClick={() => deleteSpecial(sp.id)} disabled={busy === 's' + sp.id} className="btn-icon !w-8 !h-8 hover:!text-red-600 hover:!bg-red-50" aria-label="Retirer"><Icon name="x" size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Choisir dans le menu */}
      <div>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="font-semibold text-ink-900">Choisir dans votre menu</h2>
          {dishes.length > 6 && (
            <div className="relative w-44 sm:w-60">
              <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
              <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…" className="input-field !py-2 !pl-9" />
            </div>
          )}
        </div>
        {dishes.length === 0 ? (
          <div className="panel p-5 text-sm text-ink-500 text-center">{isPremium
            ? <>Votre menu est vide. <Link href="/dashboard/menu" className="font-semibold text-ink-900 underline">Ajoutez des plats</Link> ou créez un plat spécial ci-dessous.</>
            : <>En plan gratuit, créez vos {maxSpecials} plats du jour ci-dessous. Le menu complet est inclus dans <a href={subscribeLink(restaurant)} target="_blank" rel="noreferrer" className="font-semibold text-ink-900 underline">l&apos;abonnement à {SUBSCRIPTION_PRICE_LABEL} / an</a>.</>}</div>
        ) : (
          <div className="space-y-4">
            {categories.map(cat => {
              const catDishes = dishes.filter(d => d.category_id === cat.id && (!search || d.name.toLowerCase().includes(search.toLowerCase())));
              if (!catDishes.length) return null;
              return (
                <div key={cat.id}>
                  <p className="text-xs font-semibold text-ink-400 uppercase tracking-wider mb-2 px-1">{cat.name}</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {catDishes.map(dish => {
                      const already = dailySpecials.some(s => s.name === dish.name);
                      return (
                        <button key={dish.id} onClick={() => addFromDish(dish)} disabled={already || busy === 'd' + dish.id}
                          className={'flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ' + (already ? 'bg-emerald-50 border-emerald-200 cursor-default' : 'bg-white border-ink-100 hover:border-amber-300 active:scale-[0.99]')}>
                          {dish.image_url ? <img src={dish.image_url} alt="" className="w-11 h-11 rounded-lg object-cover flex-shrink-0" /> : <span className="w-11 h-11 rounded-lg bg-ink-50 text-ink-300 flex items-center justify-center flex-shrink-0"><Icon name="utensils" size={18} /></span>}
                          <div className="flex-1 min-w-0"><p className="font-medium text-sm text-ink-900 truncate">{dish.name}</p><p className="text-xs text-ink-400">{dish.price?.toLocaleString() || 0} F</p></div>
                          {already
                            ? <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1 flex-shrink-0"><Icon name="check" size={14} strokeWidth={3} /> Ajouté</span>
                            : <span className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center flex-shrink-0"><Icon name="plus" size={16} /></span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Plat spécial hors menu */}
      <form onSubmit={addCustom} className="panel p-4 sm:p-5">
        <h2 className="font-semibold text-ink-900">Créer un plat spécial</h2>
        <p className="text-sm text-ink-400 mb-3">Pour un plat qui n&apos;est pas dans votre menu habituel.</p>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <input type="text" value={specialForm.name} onChange={e => setSpecialForm({ ...specialForm, name: e.target.value })} placeholder="Nom du plat" className="input-field col-span-2" />
          <input type="number" inputMode="numeric" min="0" value={specialForm.price} onChange={e => setSpecialForm({ ...specialForm, price: e.target.value })} placeholder="Prix (F)" className="input-field" />
        </div>
        <input type="text" value={specialForm.description} onChange={e => setSpecialForm({ ...specialForm, description: e.target.value })} placeholder="Description (facultatif)" className="input-field mb-3" />
        <button type="submit" disabled={busy === 'custom'} className="btn-primary w-full sm:w-auto bg-amber-600 hover:bg-amber-700"><Icon name="plus" size={16} /> {busy === 'custom' ? 'Ajout…' : 'Ajouter au menu du jour'}</button>
      </form>
    </div>
  );
}
