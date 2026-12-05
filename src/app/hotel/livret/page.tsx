'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { PageHeader } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';
import { DEFAULT_GUIDE } from '@/lib/hotel';

export default function HotelGuide() {
  const { hotel, setHotel, L } = useHotel();
  const [sections, setSections] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const g = Array.isArray(hotel.guide) && hotel.guide.length ? hotel.guide : DEFAULT_GUIDE;
    setSections(g.map((s: any) => ({ ...s })));
  }, [hotel.guide]);

  const set = (i: number, k: string, v: string) => setSections(s => s.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (i: number, d: number) => setSections(s => { const n = [...s]; const j = i + d; if (j < 0 || j >= n.length) return s; [n[i], n[j]] = [n[j], n[i]]; return n; });

  async function save() {
    const guide = sections.map(s => ({ key: s.key || 'custom-' + Math.random().toString(36).slice(2, 8), title: s.title.trim(), title_en: (s.title_en || '').trim(), body: (s.body || '').trim(), body_en: (s.body_en || '').trim() })).filter(s => s.title);
    setBusy(true);
    const { data, error } = await supabase.from('hotels').update({ guide }).eq('id', hotel.id).select().single();
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    setHotel(data); showToast(L('Livret enregistré', 'Guide saved'));
  }

  return (
    <div>
      <PageHeader title={L("Livret d'accueil", 'Welcome guide')}
        subtitle={L('Affiché au client à sa première visite, puis toujours accessible. Une section vide n’apparaît pas.', 'Shown to guests on their first visit, then always available. Empty sections are hidden.')}
        actions={<button onClick={save} disabled={busy} className="btn-primary"><Icon name="check" size={16} /> {L('Enregistrer', 'Save')}</button>} />

      <div className="space-y-3">
        {sections.map((s, i) => (
          <div key={i} className="panel p-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-semibold text-ink-400 flex-1">{L('Section', 'Section')} {i + 1}</span>
              <button onClick={() => move(i, -1)} className="btn-icon" aria-label={L('Monter', 'Move up')} disabled={i === 0}><Icon name="chevronRight" size={16} className="-rotate-90" /></button>
              <button onClick={() => move(i, 1)} className="btn-icon" aria-label={L('Descendre', 'Move down')} disabled={i === sections.length - 1}><Icon name="chevronRight" size={16} className="rotate-90" /></button>
              <button onClick={() => setSections(x => x.filter((_, j) => j !== i))} className="btn-icon hover:!text-red-600" aria-label={L('Supprimer', 'Delete')}><Icon name="trash" size={16} /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="field-label">{L('Titre (français)', 'Title (French)')}</label><input className="input-field" value={s.title} onChange={e => set(i, 'title', e.target.value)} maxLength={60} /></div>
              <div><label className="field-label">{L('Titre (anglais)', 'Title (English)')}</label><input className="input-field" value={s.title_en || ''} onChange={e => set(i, 'title_en', e.target.value)} maxLength={60} /></div>
              <div><label className="field-label">{L('Texte (français)', 'Text (French)')}</label><textarea className="input-field" rows={4} value={s.body || ''} onChange={e => set(i, 'body', e.target.value)} maxLength={2000}
                placeholder={s.key === 'wifi' ? L('Réseau : Hotel-Guest\nMot de passe : …', 'Network: Hotel-Guest\nPassword: …') : ''} /></div>
              <div><label className="field-label">{L('Texte (anglais)', 'Text (English)')}</label><textarea className="input-field" rows={4} value={s.body_en || ''} onChange={e => set(i, 'body_en', e.target.value)} maxLength={2000} /></div>
            </div>
          </div>
        ))}
      </div>
      <button onClick={() => setSections(s => [...s, { key: '', title: '', title_en: '', body: '', body_en: '' }])} className="btn-ghost mt-3"><Icon name="plus" size={16} /> {L('Ajouter une section', 'Add a section')}</button>
    </div>
  );
}
