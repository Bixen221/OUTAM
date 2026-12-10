'use client';
import { useMemo, useState } from 'react';
import { useAdmin } from '@/lib/admin-context';
import { Avatar, PageHeader, StatCard } from '@/components/ui';

export default function AdminAnalytics() {
  const { restaurants, dishes, scans } = useAdmin();
  const [period, setPeriod] = useState('7');

  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const scansToday = scans.filter(s => s.scanned_at >= today).length;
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

  const restoScans = useMemo(() => {
    const total: Record<string, number> = {}, tod: Record<string, number> = {}, dc: Record<string, number> = {};
    scans.forEach(s => { total[s.restaurant_id] = (total[s.restaurant_id] || 0) + 1; if (s.scanned_at >= today) tod[s.restaurant_id] = (tod[s.restaurant_id] || 0) + 1; });
    dishes.forEach(d => { dc[d.restaurant_id] = (dc[d.restaurant_id] || 0) + 1; });
    return restaurants.map(r => ({ ...r, totalScans: total[r.id] || 0, todayScans: tod[r.id] || 0, dishCount: dc[r.id] || 0 })).sort((a, b) => b.totalScans - a.totalScans);
  }, [restaurants, dishes, scans, today]);

  return (
    <div>
      <PageHeader title="Analytics globales" subtitle="Statistiques de toute la plateforme Outam"
        actions={
          <div className="flex bg-white border border-ink-200 rounded-xl p-1">
            {[['7', '7 j'], ['14', '14 j'], ['30', '30 j'], ['90', '3 mois']].map(([v, l]) => (
              <button key={v} onClick={() => setPeriod(v)} className={'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ' + (period === v ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-900')}>{l}</button>
            ))}
          </div>
        } />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
        <StatCard label="Restaurants" value={restaurants.length} icon="store" tone="ink" />
        <StatCard label="Aujourd'hui" value={scansToday} icon="scan" tone="gold" />
        <StatCard label="Semaine" value={scansWeek} icon="calendar" tone="blue" />
        <StatCard label="Mois" value={scansMonth} icon="trend" tone="violet" />
        <div className="col-span-2 lg:col-span-1"><StatCard label="Total" value={scans.length.toLocaleString('fr-FR')} icon="chart" tone="green" /></div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <div className="panel p-5">
          <h3 className="font-semibold text-sm text-ink-900 mb-4">Scans par jour (toute la plateforme)</h3>
          <div className="flex items-end gap-[3px] h-40">
            {dailyData.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                {days <= 14 && <span className="text-[9px] text-ink-500 font-medium">{d.count > 0 ? d.count : ''}</span>}
                <div className="w-full rounded-t-md" title={d.label + ' : ' + d.count} style={{ height: Math.max((d.count / maxDaily) * 120, 3) + 'px', background: d.key === today ? '#9E853A' : d.count > 0 ? '#12110F' : '#ECEAE4' }} />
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

      <div className="panel p-5">
        <h3 className="font-semibold text-sm text-ink-900 mb-4">Classement des restaurants par scans</h3>
        <div className="space-y-3">
          {restoScans.map((r, i) => {
            const pct = restoScans[0]?.totalScans > 0 ? Math.round((r.totalScans / restoScans[0].totalScans) * 100) : 0;
            return (
              <div key={r.id} className="flex items-center gap-3">
                <span className={'w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ' + (i < 3 ? 'text-ink-950' : 'text-ink-500 bg-ink-100')} style={i < 3 ? { background: ['#E0CD57', '#9CA3AF', '#CD7F32'][i] } : {}}>{i + 1}</span>
                <Avatar src={r.logo_url} name={r.name} color={r.theme_color || '#3300FF'} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="font-medium text-sm truncate">{r.name}</span><span className="text-[10px] px-1.5 py-0.5 rounded bg-ink-100 text-ink-500 flex-shrink-0">{r.dishCount} plats</span></div>
                  <div className="mt-1 h-1.5 bg-ink-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: pct + '%', background: i === 0 ? '#9E853A' : '#12110F' }} /></div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-sm font-semibold">{r.totalScans}</span>
                  {r.todayScans > 0 && <span className="text-[10px] text-amber-700 block">+{r.todayScans} auj.</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
