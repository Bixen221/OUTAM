'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAdmin } from '@/lib/admin-context';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { Avatar, EmptyState, PageHeader, StatCard } from '@/components/ui';

export default function AdminDashboard() {
  const { restaurants, dishes, scans, reload } = useAdmin();
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'premium' | 'free'>('all');
  const [busy, setBusy] = useState<any>(null);

  const today = new Date().toISOString().split('T')[0];

  // Compteurs pré-calculés une fois (au lieu de filtrer toute la liste pour chaque restaurant)
  const stats = useMemo(() => {
    const dishCount: Record<string, number> = {};
    const scanCount: Record<string, number> = {};
    const todayCount: Record<string, number> = {};
    dishes.forEach(d => { dishCount[d.restaurant_id] = (dishCount[d.restaurant_id] || 0) + 1; });
    scans.forEach(s => {
      scanCount[s.restaurant_id] = (scanCount[s.restaurant_id] || 0) + 1;
      if (s.scanned_at >= today) todayCount[s.restaurant_id] = (todayCount[s.restaurant_id] || 0) + 1;
    });
    return { dishCount, scanCount, todayCount };
  }, [dishes, scans, today]);

  async function togglePremium(id: any, currentPlan: string) {
    setBusy(id);
    if (currentPlan === 'premium') {
      await supabase.from('restaurants').update({ plan: 'free', premium_expires_at: null }).eq('id', id);
      await reload(); showToast('Abonnement désactivé');
    } else {
      const expires = new Date();
      expires.setFullYear(expires.getFullYear() + 1);
      await supabase.from('restaurants').update({ plan: 'premium', premium_expires_at: expires.toISOString() }).eq('id', id);
      await reload(); showToast('Abonnement activé pour 1 an');
    }
    setBusy(null);
  }

  async function deleteRestaurant(id: any, name: string) {
    if (!confirm('Supprimer "' + name + '" et tous ses plats ?')) return;
    setBusy(id);
    await supabase.from('dishes').delete().eq('restaurant_id', id);
    await supabase.from('categories').delete().eq('restaurant_id', id);
    await supabase.from('menu_scans').delete().eq('restaurant_id', id);
    await supabase.from('restaurants').delete().eq('id', id);
    await reload(); setBusy(null); showToast('Restaurant supprimé');
  }

  const premiumCount = restaurants.filter(r => r.plan === 'premium').length;
  const totalScans = scans.length;
  const scansToday = scans.filter(s => s.scanned_at >= today).length;
  const filtered = restaurants.filter(r =>
    (planFilter === 'all' || (planFilter === 'premium' ? r.plan === 'premium' : r.plan !== 'premium')) &&
    (!search || (r.name + ' ' + r.slug + ' ' + (r.address || '') + ' ' + (r.phone || '')).toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div>
      <PageHeader title="Restaurants" subtitle="Vue d'ensemble de la plateforme Outam" />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
        <StatCard label="Restaurants" value={restaurants.length} icon="store" tone="ink" hint={premiumCount + ' abonné(s)'} />
        <StatCard label="Plats" value={dishes.length.toLocaleString('fr-FR')} icon="utensils" tone="blue" />
        <StatCard label="Scans total" value={totalScans.toLocaleString('fr-FR')} icon="trend" tone="green" />
        <StatCard label="Scans aujourd'hui" value={scansToday} icon="scan" tone="gold" />
        <div className="col-span-2 lg:col-span-1"><StatCard label="Moy. scans / resto" value={restaurants.length ? Math.round(totalScans / restaurants.length) : 0} icon="chart" tone="violet" /></div>
      </div>

      <div className="sticky top-14 lg:top-0 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 py-2 bg-[#FAF9F6]/95 backdrop-blur flex flex-col sm:flex-row gap-2 mb-3">
        <div className="relative flex-1">
          <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
          <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nom, adresse, téléphone…" className="input-field !pl-11 !py-2.5" />
        </div>
        <div className="flex gap-2">
          {([['all', 'Tous', restaurants.length], ['premium', 'Abonnés', premiumCount], ['free', 'Gratuit', restaurants.length - premiumCount]] as const).map(([v, l, n]) => (
            <button key={v} onClick={() => setPlanFilter(v)} className={'chip ' + (planFilter === v ? 'chip-on' : 'chip-off')}>{l} <span className="opacity-60">{n}</span></button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? <EmptyState icon="store" title="Aucun restaurant trouvé" /> : (
        <div className="panel divide-y divide-ink-100 overflow-hidden">
          {filtered.map(r => {
            const isPrem = r.plan === 'premium';
            const rToday = stats.todayCount[r.id] || 0;
            return (
              <div key={r.id} className={'p-4 flex flex-col sm:flex-row sm:items-center gap-3 ' + (busy === r.id ? 'opacity-50' : '')}>
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Avatar src={r.logo_url} name={r.name} color={r.theme_color || '#3300FF'} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-semibold text-ink-900">{r.name}</h3>
                      {isPrem && <span className="badge bg-gold-100 text-gold-700"><Icon name="crown" size={10} /> Abonné</span>}
                    </div>
                    <p className="text-xs text-ink-400 truncate">{r.address || 'Pas d\'adresse'}{r.phone ? ' · ' + r.phone : ''}</p>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="badge bg-ink-100 text-ink-600">{stats.dishCount[r.id] || 0} plats</span>
                      <span className="badge bg-emerald-50 text-emerald-700">{stats.scanCount[r.id] || 0} scans</span>
                      {rToday > 0 && <span className="badge bg-amber-50 text-amber-700">+{rToday} aujourd&apos;hui</span>}
                      <span className="text-[10px] text-ink-300">/{r.slug} · {new Date(r.created_at).toLocaleDateString('fr-FR')}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:flex-shrink-0">
                  <button onClick={() => togglePremium(r.id, r.plan)} disabled={busy === r.id}
                    className={'flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors ' + (isPrem ? 'bg-gold-100 text-gold-700 hover:bg-gold-200' : 'bg-ink-100 text-ink-600 hover:bg-ink-200')}>
                    <Icon name="crown" size={14} /> {isPrem ? 'Retirer l\'abonnement' : 'Activer l\'abonnement'}
                  </button>
                  <Link href={'/menu/' + r.slug} target="_blank" className="btn-icon border border-ink-200" aria-label="Voir le menu"><Icon name="external" size={16} /></Link>
                  <button onClick={() => deleteRestaurant(r.id, r.name)} disabled={busy === r.id} className="btn-icon border border-ink-200 hover:!text-red-600 hover:!bg-red-50 hover:!border-red-200" aria-label="Supprimer"><Icon name="trash" size={16} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
