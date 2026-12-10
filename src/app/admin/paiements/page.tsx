'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAdmin } from '@/lib/admin-context';
import { EmptyState, PageHeader, PageSkeleton } from '@/components/ui';

// Paiements d'abonnement reçus via Bictorys (table payments, lisible par les admins OUTAM).
const STATUS: Record<string, { label: string; cls: string }> = {
  succes: { label: 'Payé', cls: 'bg-emerald-50 text-emerald-700' },
  initie: { label: 'Non terminé', cls: 'bg-gold-100 text-gold-700' },
  echoue: { label: 'Échoué', cls: 'bg-red-50 text-red-700' },
  expire: { label: 'Expiré', cls: 'bg-ink-100 text-ink-500' },
};
const PLAN: Record<string, string> = { abonnement: 'Abonnement', essentiel: 'Essentiel', standard: 'Standard' };

// Le moyen de paiement vient du webhook Bictorys ; son nom de champ n'est pas documenté.
function meansOf(ev: any): string {
  if (!ev || typeof ev !== 'object') return '';
  const d = { ...(ev.data || {}), ...ev };
  const v = d.paymentMeans || d.payment_means || d.paymentMethod || d.payment_method || d.paymentType || d.payment_type || d.provider || d.channel || '';
  const s = String(v).toLowerCase();
  if (s.includes('wave')) return 'Wave';
  if (s.includes('orange') || s.includes('om')) return 'Orange Money';
  if (s.includes('card') || s.includes('carte') || s.includes('visa') || s.includes('master')) return 'Carte';
  return v ? String(v) : '';
}

const fmt = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function AdminPayments() {
  const { restaurants } = useAdmin();
  const [rows, setRows] = useState<any[] | null>(null);
  const [hotels, setHotels] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'payes' | 'tous'>('payes');
  const [showTest, setShowTest] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data, error }, { data: h }] = await Promise.all([
        supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.rpc('admin_hotels'),
      ]);
      if (error) setError(error.message);
      setRows(data || []); setHotels(h || []);
    })();
  }, []);

  const nameOf = useMemo(() => {
    const m = new Map<string, any>();
    restaurants.forEach(r => m.set('restaurant:' + r.id, r));
    hotels.forEach(h => m.set('hotel:' + h.id, h));
    return (p: any) => m.get(p.kind + ':' + p.target_id);
  }, [restaurants, hotels]);

  if (!rows) return <PageSkeleton />;

  const base = rows.filter(p => showTest || p.mode === 'live');
  const shown = filter === 'payes' ? base.filter(p => p.status === 'succes') : base;
  const paid = base.filter(p => p.status === 'succes');
  const total = paid.reduce((s, p) => s + p.amount, 0);
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const totalMonth = paid.filter(p => new Date(p.paid_at || p.created_at) >= month).reduce((s, p) => s + p.amount, 0);
  const hasTest = rows.some(p => p.mode === 'test');

  return (
    <div>
      <PageHeader title="Paiements" subtitle="Abonnements payés en ligne (Wave, Orange Money, carte)" />

      {error && <div className="panel p-4 mb-4 text-sm text-red-700">Lecture impossible : {error}. Le SQL 20261214_payments.sql a-t-il été lancé&nbsp;?</div>}

      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="panel p-4"><p className="text-xs text-ink-500">Ce mois-ci</p><p className="text-lg font-bold">{totalMonth.toLocaleString('fr-FR')} F</p></div>
        <div className="panel p-4"><p className="text-xs text-ink-500">Total encaissé</p><p className="text-lg font-bold">{total.toLocaleString('fr-FR')} F</p></div>
        <div className="panel p-4"><p className="text-xs text-ink-500">Clients payés</p><p className="text-lg font-bold">{paid.length}</p></div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button onClick={() => setFilter('payes')} className={'chip ' + (filter === 'payes' ? 'chip-on' : 'chip-off')}>Payés ({paid.length})</button>
        <button onClick={() => setFilter('tous')} className={'chip ' + (filter === 'tous' ? 'chip-on' : 'chip-off')}>Toutes les tentatives ({base.length})</button>
        {hasTest && (
          <label className="ml-auto flex items-center gap-2 text-xs text-ink-500">
            <input type="checkbox" checked={showTest} onChange={e => setShowTest(e.target.checked)} /> Afficher les paiements de test
          </label>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="crown" title="Aucun paiement" text="Les abonnements payés en ligne par les restaurants et les hôtels apparaîtront ici." />
      ) : (
        <div className="space-y-2">
          {shown.map(p => {
            const t = nameOf(p);
            const st = STATUS[p.status] || STATUS.initie;
            const means = meansOf(p.last_event);
            return (
              <div key={p.id} className="panel p-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">
                    {t?.name || 'Client supprimé'}
                    {p.mode === 'test' && <span className="badge bg-ink-100 text-ink-500 ml-2 !text-[10px]">TEST</span>}
                  </p>
                  <p className="text-xs text-ink-500">
                    {p.kind === 'restaurant' ? 'Restaurant' : 'Hôtel'} · {PLAN[p.plan] || p.plan}
                    {t?.city ? ' · ' + t.city : ''}{t?.phone ? ' · ' + t.phone : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{p.amount.toLocaleString('fr-FR')} F</p>
                  <p className="text-xs text-ink-500">{means ? means + ' · ' : ''}{fmt(p.paid_at || p.created_at)}</p>
                </div>
                <div className="w-full sm:w-auto flex items-center gap-2 sm:flex-col sm:items-end">
                  <span className={'badge ' + st.cls}>{st.label}</span>
                  {p.period_end && <span className="text-[11px] text-ink-500">jusqu’au {new Date(p.period_end).toLocaleDateString('fr-FR')}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
