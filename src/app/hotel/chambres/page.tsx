'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { EmptyState, PageHeader, Sheet, Toggle } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';

function roomUrl(slug: string, token?: string) {
  return window.location.origin + '/h/' + slug + (token ? '/' + token : '');
}

async function qrData(url: string) {
  const QRCode = (await import('qrcode')).default;
  return QRCode.toDataURL(url, { width: 600, margin: 1, color: { dark: '#12110F', light: '#FFFFFF' } });
}

export default function HotelRooms() {
  const { hotel, rooms, reload, L } = useHotel();
  const [adding, setAdding] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ title: string; url: string; img: string } | null>(null);
  const [hotelQr, setHotelQr] = useState('');
  const [q, setQ] = useState('');
  const needle = q.trim().toUpperCase();
  const shown = needle ? rooms.filter(r => String(r.number).toUpperCase().includes(needle) || String(r.label || '').toUpperCase().includes(needle)) : rooms;

  useEffect(() => { qrData(roomUrl(hotel.slug)).then(setHotelQr).catch(() => {}); }, [hotel.slug]);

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
    const url = roomUrl(hotel.slug, r?.qr_token);
    setPreview({ title: r ? L('Chambre ', 'Room ') + r.number : L("QR code unique de l'hôtel", 'Hotel-wide QR code'), url, img: await qrData(url) });
  }

  async function downloadPdf() {
    const list = rooms.filter(r => r.active);
    if (!list.length) return;
    setBusy(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const cards = [{ label: L('Tout l’hôtel', 'Whole hotel'), url: roomUrl(hotel.slug) }, ...list.map(r => ({ label: L('Chambre ', 'Room ') + r.number, url: roomUrl(hotel.slug, r.qr_token) }))];
      const W = 90, H = 125, gx = 10, gy = 12;
      for (let i = 0; i < cards.length; i++) {
        if (i > 0 && i % 4 === 0) doc.addPage();
        const k = i % 4, x = gx + (k % 2) * (W + gx), y = gy + Math.floor(k / 2) * (H + gy);
        doc.setDrawColor(224, 205, 87); doc.setLineWidth(0.6); doc.roundedRect(x, y, W, H, 4, 4);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(hotel.name.slice(0, 34), x + W / 2, y + 12, { align: 'center' });
        doc.setFontSize(18); doc.text(cards[i].label, x + W / 2, y + 22, { align: 'center' });
        doc.addImage(await qrData(cards[i].url), 'PNG', x + 15, y + 28, 60, 60);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
        doc.text('Scannez pour vos demandes et le room service', x + W / 2, y + 98, { align: 'center' });
        doc.text('Scan for requests and room service', x + W / 2, y + 104, { align: 'center' });
        doc.setFontSize(8); doc.setTextColor(140); doc.text('OUTAM Hôtels', x + W / 2, y + 117, { align: 'center' }); doc.setTextColor(0);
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
        {hotelQr ? <img src={hotelQr} alt="" className="w-20 h-20 rounded-lg border border-ink-100" /> : <div className="skeleton w-20 h-20" />}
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
        <div className="relative mb-3 sm:max-w-xs">
          <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input className="input-field !pl-9" value={q} onChange={e => setQ(e.target.value)} placeholder={L('Trouver une chambre (ex : 104)', 'Find a room (e.g. 104)')} aria-label={L('Rechercher une chambre', 'Search a room')} inputMode="search" />
        </div>
        {shown.length === 0 && <p className="text-sm text-ink-500 mb-3">{L('Aucune chambre ne correspond à « ', 'No room matches "') + q + L(' ».', '".')}</p>}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(r => (
            <div key={r.id} className={'panel px-4 py-3 flex items-center gap-3 ' + (r.active ? '' : 'opacity-60')}>
              <span className="w-11 h-11 rounded-xl bg-ink-900 text-gold-400 font-display font-bold flex items-center justify-center text-sm flex-shrink-0">{r.number}</span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-ink-900 truncate">{L('Chambre', 'Room')} {r.number}</p>
                <p className="text-xs text-ink-500">{r.active ? L('Active', 'Active') : L('Désactivée : QR code inactif', 'Disabled: QR code inactive')}</p>
              </div>
              <button onClick={() => show(r)} className="btn-icon" aria-label={L('Voir le QR code', 'View QR code')}><Icon name="qr" size={18} /></button>
              <Toggle on={r.active} onChange={() => toggle(r)} label={L('Chambre active', 'Room active')} />
              <button onClick={() => remove(r)} className="btn-icon hover:!text-red-700" aria-label={L('Supprimer', 'Delete')}><Icon name="trash" size={17} /></button>
            </div>
          ))}
        </div>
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
            <img src={preview.img} alt="QR" className="w-64 h-64 mx-auto rounded-xl border border-ink-100" />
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
