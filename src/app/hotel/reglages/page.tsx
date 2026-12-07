'use client';
import { FullPhoneInput } from '@/components/PhoneInput';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { PageHeader } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';

const PLAN_LABEL: Record<string, string> = { essentiel: 'Essentiel', standard: 'Standard', grand: 'Grand hôtel' };

export default function HotelSettings() {
  const { hotel, setHotel, L, lang, rooms } = useHotel();
  const [form, setForm] = useState({ name: hotel.name || '', city: hotel.city || '', address: hotel.address || '', phone: hotel.phone || '', lang: hotel.lang || 'fr' });
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [busy, setBusy] = useState(false);
  const fmt = (d: string) => new Date(d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  async function saveInfo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.from('hotels').update({
      name: form.name.trim(), city: form.city.trim() || null, address: form.address.trim() || null, phone: form.phone.trim() || null, lang: form.lang,
    }).eq('id', hotel.id).select().single();
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    setHotel(data); showToast(L('Enregistré', 'Saved'));
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pwd.length < 8) { showToast(L('8 caractères minimum', 'At least 8 characters'), 'error'); return; }
    if (pwd !== pwd2) { showToast(L('Les mots de passe ne correspondent pas', 'Passwords do not match'), 'error'); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    // Déconnecte les autres appareils (ex : l'ancien réceptionniste)
    if (!error) await supabase.auth.signOut({ scope: 'others' });
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    setPwd(''); setPwd2('');
    showToast(L('Mot de passe changé, les autres appareils sont déconnectés', 'Password changed, other devices are logged out'));
  }

  const sub = hotel.subscription_expires_at && new Date(hotel.subscription_expires_at) > new Date();

  return (
    <div className="max-w-2xl">
      <PageHeader title={L('Réglages et compte', 'Settings and account')} />

      <div className="panel p-5 mb-4">
        <h2 className="font-semibold mb-1">{L('Abonnement', 'Subscription')}</h2>
        <p className="text-sm text-ink-500">
          {sub ? L('Formule ', 'Plan ') + PLAN_LABEL[hotel.plan] + ' · ' + L("valable jusqu'au ", 'valid until ') + fmt(hotel.subscription_expires_at)
            : L("Essai gratuit jusqu'au ", 'Free trial until ') + fmt(hotel.trial_ends_at)}
        </p>
        <p className="text-xs text-ink-400 mt-2">{rooms.length} {L('chambre(s)', 'room(s)')} · Essentiel 25 000 FCFA / {L('an', 'year')} ({L("jusqu'à 15 chambres", 'up to 15 rooms')}) · Standard 60 000 FCFA / {L('an', 'year')} (16-40) · {L('Grand hôtel sur devis', 'Large hotel on quote')}</p>
      </div>

      <form onSubmit={saveInfo} className="panel p-5 mb-4 space-y-4">
        <h2 className="font-semibold">{L("Informations de l'hôtel", 'Hotel details')}</h2>
        <div><label className="field-label">{L("Nom de l'hôtel", 'Hotel name')}</label><input className="input-field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={120} required /></div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><label className="field-label">{L('Ville', 'City')}</label><input className="input-field" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} maxLength={80} /></div>
          <div><label className="field-label">{L('Téléphone de la réception', 'Reception phone')}</label><FullPhoneInput value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v }))} lang={lang} /></div>
        </div>
        <div><label className="field-label">{L('Adresse', 'Address')}</label><input className="input-field" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} maxLength={200} /></div>
        <div>
          <label className="field-label">{L('Langue proposée par défaut aux clients', 'Default language for guests')}</label>
          <div className="flex gap-2">{(['fr', 'en'] as const).map(l => <button type="button" key={l} onClick={() => setForm({ ...form, lang: l })} className={'chip ' + (form.lang === l ? 'chip-on' : 'chip-off')}>{l === 'fr' ? 'Français' : 'English'}</button>)}</div>
          <p className="text-xs text-ink-400 mt-1.5">{L('Le client peut toujours changer de langue sur sa page.', 'Guests can always switch language on their page.')}</p>
        </div>
        <button type="submit" disabled={busy} className="btn-primary">{L('Enregistrer', 'Save')}</button>
      </form>

      <form onSubmit={changePassword} className="panel p-5 space-y-4">
        <div>
          <h2 className="font-semibold flex items-center gap-2"><Icon name="lock" size={16} /> {L('Mot de passe du compte', 'Account password')}</h2>
          <p className="text-sm text-ink-400 mt-1">{L("Le compte est partagé par la réception. Changez le mot de passe quand quelqu'un quitte l'hôtel : tous les autres appareils seront déconnectés.", 'The account is shared by reception. Change the password when someone leaves the hotel: all other devices will be logged out.')}</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <input className="input-field" type="password" autoComplete="new-password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder={L('Nouveau mot de passe', 'New password')} />
          <input className="input-field" type="password" autoComplete="new-password" value={pwd2} onChange={e => setPwd2(e.target.value)} placeholder={L('Confirmer', 'Confirm')} />
        </div>
        <button type="submit" disabled={busy || !pwd} className="btn-primary">{L('Changer le mot de passe', 'Change password')}</button>
      </form>
    </div>
  );
}
