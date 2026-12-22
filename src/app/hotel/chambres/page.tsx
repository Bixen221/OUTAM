'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, Sheet, Toggle } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';
import { drawRoomPoster, posterFeatures } from '@/lib/hotel-qr';

type View = 'list' | 'grid';
const VIEW_KEY = 'outam_hotel_rooms_view';

function roomUrl(slug: string, token?: string) {
  return window.location.origin + '/h/' + slug + (token ? '/' + token : '');
}

export default function HotelRooms() {
  const { hotel, rooms, items, reload, L } = useHotel();
  const [adding, setAdding] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ title: string; url: string; img: string } | null>(null);
  const [view, setView] = useState<View>('list');
  const [hotelQr, setHotelQr] = useState('');
  const [q, setQ] = useState('');
  const needle = q.trim().toUpperCase();
  const shown = needle ? rooms.filter(r => String(r.number).toUpperCase().includes(needle) || String(r.label || '').toUpperCase().includes(needle)) : rooms;

  const features = posterFeatures(hotel, items);
  const featuresKey = features.map(f => f.icon).join();

  function poster(r?: any, scale?: number) {
    return drawRoomPoster({ hotelName: hotel.name, room: r?.number, url: roomUrl(hotel.slug, r?.qr_token), features }, scale);
  }

  useEffect(() => {
    let on = true;
    poster(undefined, 0.5).then(c => { if (on) setHotelQr(c.toDataURL('image/png')); }).catch(() => {});
    return () => { on = false; };
  }, [hotel.slug, hotel.name, featuresKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Liste par défaut ; le choix du gérant est gardé sur l'appareil.
  useEffect(() => { try { if (localStorage.getItem(VIEW_KEY) === 'grid') setView('grid'); } catch { /* stockage indisponible */ } }, []);
  function changeView(v: View) { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* ignore */ } }

  async function addRooms(e: React.FormEvent) {
    e.preventDefault();
    const a = from.trim(), b = to.trim();
    let numbers: string[] = [];
    if (b && /^\d+$/.test(a) && /^\d+$/.test(b)) {
      const s = parseInt(a, 10), t = parseInt(b, 10);
      if (t < s || t - s > 300) { showToast(L('Plage invalide (300 chambres maximum)', 'Invalid range (300 rooms max)'), 'error'); return; }
      for (let n = s; n <= t; n++) numbers.push(String(n));
    } else if (a) numbers = [a];
    const existing = new Set(rooms.map(r => r.number.toUpperCase()));
    const rows = numbers.filter(n => !existing.has(n.toUpperCase())).map(number => ({ hotel_id: hotel.id, number }));
    if (!rows.length) { showToast(L('Ces chambres existent déjà', 'These rooms already exist'), 'info'); return; }
    setBusy(true);
    const { error } = await supabase.from('hotel_rooms').insert(rows);
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    showToast(rows.length + ' ' + L('chambre(s) ajoutée(s)', 'room(s) added'));
    setFrom(''); setTo(''); setAdding(false); reload();
  }

  async function toggle(r: any) {
    const { error } = await supabase.from('hotel_rooms').update({ active: !r.active }).eq('id', r.id);
    if (error) showToast(error.message, 'error'); else reload();
  }

  async function remove(r: any) {
    if (!window.confirm(L('Supprimer la chambre ' + r.number + ' ? Son QR code ne fonctionnera plus.', 'Delete room ' + r.number + '? Its QR code will stop working.'))) return;
    const { error } = await supabase.from('hotel_rooms').delete().eq('id', r.id);
    if (error) showToast(error.message, 'error'); else reload();
  }

  async function show(r?: any) {
    try {
      const canvas = await poster(r);
      setPreview({ title: r ? L('Chambre ', 'Room ') + r.number : L("QR code unique de l'hôtel", 'Hotel-wide QR code'), url: roomUrl(hotel.slug, r?.qr_token), img: canvas.toDataURL('image/png') });
    } catch (e: any) { showToast(e?.message || 'QR', 'error'); }
  }

  async function downloadPdf() {
    const list = rooms.filter(r => r.active);
    if (!list.length) return;
    setBusy(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      // 4 affiches par page A4, avec un filet gris pour guider la découpe
      const cards = [undefined, ...list];
      const cw = 95, ch = 133.9, gap = 5, mx = (210 - cw * 2 - gap) / 2, my = (297 - ch * 2 - gap) / 2;
      for (let i = 0; i < cards.length; i++) {
        if (i > 0 && i % 4 === 0) doc.addPage();
        const k = i % 4, x = mx + (k % 2) * (cw + gap), y = my + Math.floor(k / 2) * (ch + gap);
        const canvas = await poster(cards[i], 1.2);
        doc.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', x, y, cw, ch);
        doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(x, y, cw, ch);
      }
      doc.save('qr-codes-' + hotel.slug + '.pdf');
    } catch (e: any) { showToast(e?.message || 'PDF', 'error'); }
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        title={L('Chambres et QR codes', 'Rooms and QR codes')}
        subtitle={L('Un QR code par chambre, plus un QR code unique pour la réception, le restaurant ou la piscine.', 'One QR code per room, plus a single hotel-wide QR code for reception, the restaurant or the pool.')}
        actions={<>
          <button onClick={downloadPdf} disabled={busy || !rooms.some(r => r.active)} className="btn-ghost"><Icon name="download" size={16} /> {L('Tous les QR (PDF)', 'All QR codes (PDF)')}</button>
          <button onClick={() => setAdding(true)} className="btn-primary"><Icon name="plus" size={16} /> {L('Ajouter', 'Add')}</button>
        </>}
      />

      <div className="panel p-4 mb-5 flex items-center gap-4">
        {hotelQr ? <img src={hotelQr} alt="" className="w-20 h-auto rounded-lg border border-ink-200" /> : <div className="skeleton w-20 h-28" />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink-900">{L("QR code unique de l'hôtel", 'Hotel-wide QR code')}</p>
          <p className="text-sm text-ink-500">{L('Le client y saisit son numéro de chambre, qui doit exister et être active.', 'Guests type their room number, which must exist and be active.')}</p>
        </div>
        <button onClick={() => show()} className="btn-ghost"><Icon name="qr" size={16} /> {L('Voir', 'View')}</button>
      </div>

      {rooms.length === 0 ? (
        <EmptyState icon="bed" title={L('Aucune chambre', 'No rooms yet')} text={L('Ajoutez vos chambres une par une ou par plage (101 à 120).', 'Add rooms one by one or as a range (101 to 120).')}
          action={<button onClick={() => setAdding(true)} className="btn-primary"><Icon name="plus" size={16} /> {L('Ajouter des chambres', 'Add rooms')}</button>} />
      ) : (
        <>
        <div className="flex items-center gap-3 mb-3">
          <div className="relative flex-1 sm:max-w-xs">
            <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
            <input className="input-field !pl-9" value={q} onChange={e => setQ(e.target.value)} placeholder={L('Trouver une chambre (ex : 104)', 'Find a room (e.g. 104)')} aria-label={L('Rechercher une chambre', 'Search a room')} inputMode="search" />
          </div>
          {/* Sur téléphone, les deux affichages sont identiques : une chambre par ligne */}
          <div className="hidden sm:flex ml-auto p-1 rounded-xl bg-ink-100" role="group" aria-label={L('Affichage', 'View')}>
            {([['list', L('Liste', 'List')], ['grid', L('Grille', 'Grid')]] as [View, string][]).map(([v, label]) => (
              <button key={v} onClick={() => changeView(v)} aria-pressed={view === v}
                className={'inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ' + (view === v ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900')}>
                <Icon name={v} size={16} /> {label}
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 && <p className="text-sm text-ink-500 mb-3">{L('Aucune chambre ne correspond à « ', 'No room matches "') + q + L(' ».', '".')}</p>}
        {shown.length > 0 && (
        <div className={view === 'list' ? 'panel divide-y divide-ink-100 overflow-hidden' : 'grid gap-2 sm:grid-cols-2 2xl:grid-cols-3'}>
          {shown.map(r => (
            <div key={r.id} className={'px-4 py-3 flex items-center gap-3 ' + (view === 'list' ? '' : 'panel ') + (r.active ? '' : 'opacity-60')}>
              <span className="min-w-[44px] h-11 px-2 rounded-xl bg-ink-900 text-gold-400 font-display font-bold flex items-center justify-center text-sm flex-shrink-0">{r.number}</span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-ink-900 truncate">{L('Chambre', 'Room')} {r.number}</p>
                <p className="text-xs text-ink-500">{r.active ? L('Active', 'Active') : L('Désactivée : QR code inactif', 'Disabled: QR code inactive')}</p>
              </div>
              {view === 'list' && <button onClick={() => show(r)} className="btn-ghost !hidden sm:!inline-flex"><Icon name="qr" size={16} /> {L('Voir le QR code', 'View QR code')}</button>}
              <button onClick={() => show(r)} className={'btn-icon ' + (view === 'list' ? 'sm:!hidden' : '')} aria-label={L('Voir le QR code', 'View QR code')}><Icon name="qr" size={18} /></button>
              <Toggle on={r.active} onChange={() => toggle(r)} label={L('Chambre active', 'Room active')} />
              <button onClick={() => remove(r)} className="btn-icon hover:!text-red-700" aria-label={L('Supprimer', 'Delete')}><Icon name="trash" size={17} /></button>
            </div>
          ))}
        </div>
        )}
        </>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title={L('Ajouter des chambres', 'Add rooms')}
        subtitle={L('Une seule chambre, ou une plage de numéros.', 'A single room, or a range of numbers.')}>
        <form onSubmit={addRooms} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="field-label">{L('Numéro (ou début)', 'Number (or start)')}</label><input className="input-field" value={from} onChange={e => setFrom(e.target.value)} placeholder="101" maxLength={20} autoFocus required /></div>
            <div><label className="field-label">{L('Jusqu’à (facultatif)', 'To (optional)')}</label><input className="input-field" value={to} onChange={e => setTo(e.target.value)} placeholder="120" inputMode="numeric" maxLength={5} /></div>
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? '…' : L('Ajouter', 'Add')}</button>
        </form>
      </Sheet>

      <Sheet open={!!preview} onClose={() => setPreview(null)} title={preview?.title || ''}>
        {preview && (
          <div className="text-center space-y-4">
            <img src={preview.img} alt={L('Affiche du QR code', 'QR code poster')} className="w-full max-w-[290px] h-auto mx-auto rounded-xl border border-ink-200 shadow-lg" />
            <p className="text-xs text-ink-500 break-all">{preview.url}</p>
            <div className="flex gap-2 justify-center">
              <a href={preview.img} download={'qr-' + preview.title.replace(/\s+/g, '-').toLowerCase() + '.png'} className="btn-primary"><Icon name="download" size={16} /> PNG</a>
              <a href={preview.url} target="_blank" rel="noreferrer" className="btn-ghost"><Icon name="external" size={16} /> {L('Tester', 'Test')}</a>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
