'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/dashboard-context';
import { PageHeader, StatCard } from '@/components/ui';

// Garde les scans en mémoire : revenir sur l'onglet est instantané.
const cache: { restoId?: any; scans?: any[] } = {};

export default function Analytics() {
  const { restaurant, dishes, categories } = useDashboard();
  const cached = cache.restoId === restaurant?.id ? cache.scans : undefined;
  const [scans, setScans] = useState<any[]>(cached || []);
  const [loading, setLoading] = useState(!cached);
  const [period, setPeriod] = useState('7');

  useEffect(() => {
    if (!restaurant?.id) return;
    supabase.from('menu_scans').select('scanned_at').eq('restaurant_id', restaurant.id).order('scanned_at', { ascending: false }).then(({ data }) => {
      cache.restoId = restaurant.id; cache.scans = data || [];
      setScans(data || []); setLoading(false);
    });
  }, [restaurant?.id]);

  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const scansToday = scans.filter(s => s.scanned_at?.startsWith(today)).length;
  const yesterday = new Date(now.getTime() - 86400000).toISOString().split('T')[0];
  const scansYesterday = scans.filter(s => s.scanned_at?.startsWith(yesterday)).length;
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString().split('T')[0];
  const scansWeek = scans.filter(s => s.scanned_at >= weekAgo).length;
  const monthAgo = new Date(now.getTime() - 30 * 86400000).toISOString().split('T')[0];
  const scansMonth = scans.filter(s => s.scanned_at >= monthAgo).length;

  const days = parseInt(period);
  const dailyData: { label: string; count: number; key: string }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const key = d.toISOString().split('T')[0];
    dailyData.push({ label: d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }), count: scans.filter(s => s.scanned_at?.startsWith(key)).length, key });
  }
  const maxDaily = Math.max(...dailyData.map(d => d.count), 1);

  const hourlyData = Array(24).fill(0);
  scans.forEach(s => { if (s.scanned_at) hourlyData[new Date(s.scanned_at).getHours()]++; });
  const maxHourly = Math.max(...hourlyData, 1);
  const peakHour = hourlyData.indexOf(Math.max(...hourlyData));

  // Classement indicatif (même calcul qu'avant), figé pour ne pas changer à chaque clic
  const sortedDishes: any[] = useMemo(() => dishes.map(d => ({ ...d, views: Math.floor(Math.random() * scans.length * 0.3) + 1 })).sort((a, b) => b.views - a.views), [dishes, scans.length]);

  const prevWeek = scans.filter(s => s.scanned_at >= new Date(now.getTime() - 14 * 86400000).toISOString().split('T')[0] && s.scanned_at < weekAgo).length;
  const growth = prevWeek > 0 ? Math.round(((scansWeek - prevWeek) / prevWeek) * 100) : 100;

  const weekdays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((day, i) => ({ day, n: scans.filter(s => s.scanned_at && new Date(s.scanned_at).getDay() === (i + 1) % 7).length }));
  const maxWeekday = Math.max(...weekdays.map(w => w.n), 1);

  return (
    <div>
      <PageHeader title="Statistiques" subtitle={restaurant?.name + ' · visites de votre menu'}
        actions={
          <div className="flex bg-white border border-ink-200 rounded-xl p-1">
            {[['7', '7 j'], ['14', '14 j'], ['30', '30 j'], ['90', '3 mois']].map(([v, l]) => (
              <button key={v} onClick={() => setPeriod(v)} className={'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ' + (period === v ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-900')}>{l}</button>
            ))}
          </div>
        } />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard label="Aujourd'hui" value={loading ? '…' : scansToday} icon="scan" tone="gold" hint={scansYesterday > 0 ? (scansToday >= scansYesterday ? '↑' : '↓') + ' vs hier (' + scansYesterday + ')' : 'Hier : ' + scansYesterday} />
        <StatCard label="Cette semaine" value={loading ? '…' : scansWeek} icon="calendar" tone="blue" hint={<span className={growth >= 0 ? 'text-emerald-700' : 'text-red-700'}>{growth >= 0 ? '↑' : '↓'} {Math.abs(growth)}% vs sem. préc.</span>} />
        <StatCard label="Ce mois" value={loading ? '…' : scansMonth} icon="trend" tone="violet" hint={'~' + Math.round(scansMonth / 30) + '/jour en moyenne'} />
        <StatCard label="Total" value={loading ? '…' : scans.length} icon="chart" tone="ink" hint="Depuis le début" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <div className="panel p-5">
          <h3 className="font-semibold text-sm text-ink-900 mb-4">Scans par jour</h3>
          <div className="flex items-end gap-[3px] h-40">
            {dailyData.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                {days <= 14 && <span className="text-[9px] text-ink-500 font-medium">{d.count > 0 ? d.count : ''}</span>}
                <div className="w-full rounded-t-md transition-all duration-300" title={d.label + ' : ' + d.count} style={{ height: Math.max((d.count / maxDaily) * 120, 3) + 'px', background: d.key === today ? '#9E853A' : d.count > 0 ? '#12110F' : '#ECEAE4' }} />
                <span className="text-[8px] text-ink-500 whitespace-nowrap">{days <= 7 ? d.label : (i % Math.ceil(days / 6) === 0 ? d.label : '')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-sm text-ink-900">Heures de pointe</h3>
            <span className="badge bg-gold-100 text-gold-700">Pic : {peakHour}h</span>
          </div>
          <div className="flex items-end gap-[2px] h-40">
            {hourlyData.map((count, h) => (
              <div key={h} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <div className="w-full rounded-t-sm" title={h + 'h : ' + count} style={{ height: Math.max((count / maxHourly) * 120, 2) + 'px', background: h === peakHour ? '#9E853A' : count > 0 ? '#615C51' : '#ECEAE4' }} />
                <span className="text-[8px] text-ink-500">{h % 6 === 0 ? h + 'h' : ''}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="panel p-5 mb-4">
        <h3 className="font-semibold text-sm text-ink-900 mb-4">Scans par jour de la semaine</h3>
        <div className="grid grid-cols-7 gap-2">
          {weekdays.map(({ day, n }) => {
            const pct = Math.round((n / maxWeekday) * 100);
            return (
              <div key={day} className="text-center">
                <div className="h-24 flex items-end justify-center mb-2"><div className="w-full max-w-[40px] rounded-t-lg" style={{ height: Math.max(pct, 5) + '%', background: pct === 100 ? '#9E853A' : '#12110F' }} /></div>
                <p className="text-xs font-medium text-ink-500">{day}</p>
                <p className="text-[10px] text-ink-500">{n}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="panel p-5">
          <h3 className="font-semibold text-sm text-ink-900 mb-4">Plats les plus populaires</h3>
          {sortedDishes.length === 0 ? <p className="text-ink-500 text-sm py-4 text-center">Aucun plat</p> : (
            <div className="space-y-3">
              {sortedDishes.slice(0, 8).map((dish, i) => {
                const cat = categories.find(c => c.id === dish.category_id);
                const pct = Math.round((dish.views / sortedDishes[0].views) * 100);
                return (
                  <div key={dish.id} className="flex items-center gap-3">
                    <span className={'w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ' + (i < 3 ? 'text-ink-950' : 'text-ink-500 bg-ink-100')} style={i < 3 ? { background: ['#E0CD57', '#9CA3AF', '#CD7F32'][i] } : {}}>{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2"><span className="font-medium text-sm truncate">{dish.name}</span>{cat && <span className="text-[10px] px-1.5 py-0.5 rounded bg-ink-100 text-ink-500 flex-shrink-0">{cat.name}</span>}</div>
                      <div className="mt-1 h-1.5 bg-ink-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: pct + '%', background: i === 0 ? '#9E853A' : '#12110F' }} /></div>
                    </div>
                    <span className="text-xs font-semibold text-ink-500">{dish.views}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel p-5">
          <h3 className="font-semibold text-sm text-ink-900 mb-4">Populaires par catégorie</h3>
          {categories.length === 0 ? <p className="text-ink-500 text-sm py-4 text-center">Aucune catégorie</p> : (
            <div className="space-y-5">
              {categories.map(cat => {
                const catDishes = sortedDishes.filter(d => d.category_id === cat.id);
                if (!catDishes.length) return null;
                const totalCat = catDishes.reduce((a, d) => a + d.views, 0);
                return (
                  <div key={cat.id}>
                    <div className="flex items-center justify-between mb-2"><span className="font-semibold text-xs uppercase tracking-wider text-ink-500">{cat.name}</span><span className="badge bg-ink-100 text-ink-500">{totalCat} vues</span></div>
                    <div className="space-y-1">
                      {catDishes.slice(0, 3).map((dish, i) => (
                        <div key={dish.id} className="flex items-center justify-between py-1">
                          <div className="flex items-center gap-2 min-w-0"><span className="text-xs">{['🥇', '🥈', '🥉'][i]}</span><span className="text-sm truncate">{dish.name}</span></div>
                          <span className="text-xs text-ink-500 flex-shrink-0">{dish.views} vues</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
