'use client';
import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, StatCard } from '@/components/ui';
import { useHotel } from '@/lib/hotel-context';
import { ago, fcfa, minutesBetween } from '@/lib/hotel';

const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const fmtMin = (m: number | null, en: boolean) => m == null ? '–' : m < 60 ? Math.round(m) + ' min' : (m / 60).toFixed(1).replace('.', en ? '.' : ',') + ' h';

export default function HotelStats() {
  const { requests, L, lang } = useHotel();
  const [days, setDays] = useState(30);
  const en = lang === 'en';

  const s = useMemo(() => {
    const since = Date.now() - days * 864e5;
    const rs = requests.filter(r => new Date(r.created_at).getTime() >= since);
    const group = (key: (r: any) => string) => {
      const m = new Map<string, number>(); rs.forEach(r => m.set(key(r), (m.get(key(r)) || 0) + 1));
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    };
    const rated = rs.filter(r => r.rating);
    return {
      total: rs.length,
      refused: rs.filter(r => r.status === 'refusee').length,
      take: avg(rs.map(r => minutesBetween(r.created_at, r.taken_at))),
      done: avg(rs.map(r => minutesBetween(r.created_at, r.done_at))),
      sales: rs.filter(r => r.kind === 'order' && r.status !== 'refusee').reduce((a, r) => a + (r.total || 0), 0),
      orders: rs.filter(r => r.kind === 'order' && r.status !== 'refusee').length,
      rating: avg(rated.map(r => r.rating)),
      ratedCount: rated.length,
      byType: group(r => r.title.replace(/ \+\d+$/, '')),
      byRoom: group(r => r.room_number),
      reviews: rated.sort((a, b) => (b.rated_at || '').localeCompare(a.rated_at || '')).slice(0, 30),
    };
  }, [requests, days]);

  const Bars = ({ rows, prefix = '' }: { rows: [string, number][]; prefix?: string }) => {
    const max = Math.max(1, ...rows.map(r => r[1]));
    return (
      <ul className="space-y-2">
        {rows.map(([k, n]) => (
          <li key={k} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
            <span className="truncate text-ink-700">{prefix}{k}</span>
            <span className="h-2.5 rounded-full bg-ink-100 overflow-hidden"><span className="block h-full bg-gold-400 rounded-full" style={{ width: (n / max) * 100 + '%' }} /></span>
            <span className="text-right font-semibold tabular-nums">{n}</span>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div>
      <PageHeader title={L('Statistiques et avis', 'Stats and reviews')}
        actions={<div className="flex gap-2">{[7, 30, 90].map(d => <button key={d} onClick={() => setDays(d)} className={'chip ' + (days === d ? 'chip-on' : 'chip-off')}>{d} {L('jours', 'days')}</button>)}</div>} />

      {s.total === 0 ? <EmptyState icon="chart" title={L('Pas encore de données sur cette période', 'No data for this period yet')} /> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <StatCard label={L('Demandes', 'Requests')} value={s.total} icon="message" hint={s.refused ? s.refused + ' ' + L('refusée(s)', 'declined') : undefined} />
            <StatCard label={L('Prise en charge moyenne', 'Average response')} value={fmtMin(s.take, en)} icon="clock" tone="blue" hint={L('Terminée en', 'Done in') + ' ' + fmtMin(s.done, en)} />
            <StatCard label={L('Commandes', 'Orders')} value={fcfa(s.sales)} icon="cart" tone="gold" hint={s.orders + ' ' + L('commande(s)', 'order(s)')} />
            <StatCard label={L('Note moyenne', 'Average rating')} value={s.rating ? s.rating.toFixed(1).replace('.', en ? '.' : ',') + ' / 5' : '–'} icon="star" tone="green" hint={s.ratedCount + ' ' + L('avis', 'reviews')} />
          </div>
          <div className="grid lg:grid-cols-2 gap-4 mb-5">
            <div className="panel p-5"><h2 className="font-semibold mb-4">{L('Par type de demande', 'By request type')}</h2><Bars rows={s.byType} /></div>
            <div className="panel p-5"><h2 className="font-semibold mb-4">{L('Par chambre', 'By room')}</h2><Bars rows={s.byRoom} prefix={L('Chambre ', 'Room ')} /></div>
          </div>
          <div className="panel p-5">
            <h2 className="font-semibold mb-4">{L('Derniers avis', 'Latest reviews')}</h2>
            {s.reviews.length === 0 ? <p className="text-sm text-ink-400">{L('Aucun avis sur cette période.', 'No reviews for this period.')}</p> : (
              <ul className="divide-y divide-ink-100">
                {s.reviews.map(r => (
                  <li key={r.id} className="py-3 flex gap-3">
                    <span className="flex gap-0.5 text-gold-500 flex-shrink-0 pt-0.5">{[1, 2, 3, 4, 5].map(i => <Icon key={i} name="star" size={14} className={i <= r.rating ? 'fill-current' : 'text-ink-200'} />)}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink-900">{r.title} · {L('chambre', 'room')} {r.room_number}</p>
                      {r.rating_comment && <p className="text-sm text-ink-600">« {r.rating_comment} »</p>}
                      <p className="text-xs text-ink-400">{ago(r.rated_at, lang)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
