'use client';
import { FullPhoneInput } from '@/components/PhoneInput';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Avatar, PageHeader, Toggle } from '@/components/ui';
import ManagerAlerts from '@/components/hotel/ManagerAlerts';
import { supabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';
import { startCheckout } from '@/lib/pay';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_LABEL, SUPPORT_WHATSAPP_URL } from '@/lib/contact';

const PLAN_LABEL: Record<string, string> = { essentiel: 'Essentiel', standard: 'Standard', grand: 'Grand hôtel' };

export default function HotelSettings() {
  const { hotel, setHotel, L, lang, rooms } = useHotel();
  const [form, setForm] = useState({ name: hotel.name || '', city: hotel.city || '', address: hotel.address || '', phone: hotel.phone || '', lang: hotel.lang || 'fr' });
  const [current, setCurrent] = useState('');
  const [pwd, setPwd] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [pwd2, setPwd2] = useState('');
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setAccountEmail(data.user?.email || '')); }, []);

  async function toggleAlertEmail() {
    const { data, error } = await supabase.from('hotels').update({ alert_email: hotel.alert_email === false }).eq('id', hotel.id).select().single();
    if (error) { showToast(error.message, 'error'); return; }
    setHotel(data);
  }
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

  async function uploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { showToast(L('Image PNG, JPG ou WebP', 'PNG, JPG or WebP image'), 'error'); return; }
    if (file.size > 2 * 1024 * 1024) { showToast(L('Image trop lourde (2 Mo maximum)', 'Image too large (2 MB max)'), 'error'); return; }
    setLogoBusy(true);
    const path = hotel.id + '/logo-' + Date.now() + '.' + (file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1]);
    const { error: upErr } = await supabase.storage.from('hotel-logos').upload(path, file, { contentType: file.type, upsert: true });
    if (upErr) { setLogoBusy(false); showToast(upErr.message, 'error'); return; }
    const logo_url = supabase.storage.from('hotel-logos').getPublicUrl(path).data.publicUrl;
    const { data, error } = await supabase.from('hotels').update({ logo_url }).eq('id', hotel.id).select().single();
    setLogoBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    setHotel(data); showToast(L('Logo enregistré', 'Logo saved'));
  }

  async function removeLogo() {
    const { data, error } = await supabase.from('hotels').update({ logo_url: null }).eq('id', hotel.id).select().single();
    if (error) { showToast(error.message, 'error'); return; }
    setHotel(data);
  }

  async function sendResetLink() {
    const { data: u } = await supabase.auth.getUser();
    const email = u.user?.email;
    if (!email) return;
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/auth/reset?espace=hotel' });
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    setResetSent(true);
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!current) { showToast(L('Entrez votre mot de passe actuel', 'Enter your current password'), 'error'); return; }
    if (pwd.length < 8) { showToast(L('8 caractères minimum', 'At least 8 characters'), 'error'); return; }
    if (pwd !== pwd2) { showToast(L('Les mots de passe ne correspondent pas', 'Passwords do not match'), 'error'); return; }
    setBusy(true);
    // Vérifie d'abord le mot de passe actuel : sans lui, impossible de changer.
    const { data: u } = await supabase.auth.getUser();
    const { error: authErr } = await supabase.auth.signInWithPassword({ email: u.user?.email || '', password: current });
    if (authErr) { setBusy(false); showToast(L('Mot de passe actuel incorrect', 'Current password is incorrect'), 'error'); return; }
    const { error } = await supabase.auth.updateUser({ password: pwd });
    // Déconnecte les autres appareils (ex : l'ancien réceptionniste)
    if (!error) await supabase.auth.signOut({ scope: 'others' });
    setBusy(false);
    if (error) { showToast(error.message, 'error'); return; }
    setCurrent(''); setPwd(''); setPwd2('');
    showToast(L('Mot de passe changé, les autres appareils sont déconnectés', 'Password changed, other devices are logged out'));
  }

  const sub = hotel.subscription_expires_at && new Date(hotel.subscription_expires_at) > new Date();
  // Formule selon le nombre de chambres : Essentiel jusqu'à 15, Standard 16 à 40, au-delà sur devis.
  const payPlan = rooms.length <= 15 ? { label: 'Essentiel', price: '25 000' } : rooms.length <= 40 ? { label: 'Standard', price: '60 000' } : null;

  async function pay() {
    setPaying(true);
    const err = await startCheckout('hotel');
    if (!err) return; // redirection vers la page de paiement
    setPaying(false);
    showToast(err === 'not_open' ? L('Le paiement en ligne arrive bientôt. Contactez OUTAM pour vous abonner.', 'Online payment is coming soon. Contact OUTAM to subscribe.')
      : err === 'quote' ? L('Au-delà de 40 chambres, la formule est sur devis : contactez OUTAM.', 'Above 40 rooms, pricing is on quote: contact OUTAM.')
      : L("Le paiement n'a pas pu démarrer", 'The payment could not start') + ' (' + err + ')', err === 'not_open' ? 'info' : 'error');
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title={L('Réglages et compte', 'Settings and account')} />

      <div className="panel p-5 mb-4">
        <h2 className="font-semibold mb-1">{L('Abonnement', 'Subscription')}</h2>
        <p className="text-sm text-ink-500">
          {sub ? L('Formule ', 'Plan ') + PLAN_LABEL[hotel.plan] + ' · ' + L("valable jusqu'au ", 'valid until ') + fmt(hotel.subscription_expires_at)
            : L("Essai gratuit jusqu'au ", 'Free trial until ') + fmt(hotel.trial_ends_at)}
        </p>
        <p className="text-xs text-ink-500 mt-2">{rooms.length} {L('chambre(s)', 'room(s)')} · Essentiel 25 000 FCFA / {L('an', 'year')} ({L("jusqu'à 15 chambres", 'up to 15 rooms')}) · Standard 60 000 FCFA / {L('an', 'year')} (16-40) · {L('Grand hôtel sur devis', 'Large hotel on quote')}</p>
        {payPlan ? (
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <button type="button" onClick={pay} disabled={paying} className="btn-primary">
              {paying ? '…' : (sub ? L("Prolonger d'un an", 'Extend one year') : L("S'abonner", 'Subscribe')) + ' · ' + payPlan.price + ' FCFA'}
            </button>
            <span className="text-xs text-ink-500">{L('Formule', 'Plan')} {payPlan.label} · Wave, Orange Money {L('ou carte', 'or card')}</span>
          </div>
        ) : <p className="text-xs text-ink-500 mt-3">{L('Plus de 40 chambres : contactez OUTAM pour un devis.', 'More than 40 rooms: contact OUTAM for a quote.')}</p>}
      </div>

      <ManagerAlerts variant="settings" />

      <div className="panel p-5 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold flex items-center gap-2"><Icon name="mail" size={16} /> {L('Relance par email', 'Email reminder')}</h2>
            <p className="text-sm text-ink-600 mt-1">
              {L('Si une nouvelle demande n’est pas prise en charge après 20 minutes, OUTAM vous envoie un email', 'If a new request is not taken in charge after 20 minutes, OUTAM sends you an email')}
              {accountEmail && <> {L('à', 'to')} <strong className="text-ink-900 break-all">{accountEmail}</strong></>}.
            </p>
          </div>
          <Toggle on={hotel.alert_email !== false} onChange={toggleAlertEmail} label={L('Relance par email', 'Email reminder')} />
        </div>
      </div>

      <form onSubmit={saveInfo} className="panel p-5 mb-4 space-y-4">
        <h2 className="font-semibold">{L("Informations de l'hôtel", 'Hotel details')}</h2>
        <div className="flex items-center gap-4">
          <Avatar src={hotel.logo_url} name={hotel.name} color="#E0CD57" size={64} />
          <div className="flex flex-wrap gap-2">
            <label className={'btn-ghost cursor-pointer ' + (logoBusy ? 'opacity-50 pointer-events-none' : '')}>
              <Icon name="upload" size={16} /> {logoBusy ? '…' : hotel.logo_url ? L('Changer le logo', 'Change logo') : L('Ajouter le logo', 'Add logo')}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={uploadLogo} />
            </label>
            {hotel.logo_url && <button type="button" onClick={removeLogo} className="btn-ghost !text-red-700">{L('Retirer', 'Remove')}</button>}
          </div>
        </div>
        <p className="text-xs text-ink-500 -mt-2">{L('Affiché sur la page de vos clients. PNG, JPG ou WebP, 2 Mo maximum, de préférence carré.', 'Shown on your guest page. PNG, JPG or WebP, 2 MB max, ideally square.')}</p>
        <div><label className="field-label">{L("Nom de l'hôtel", 'Hotel name')}</label><input className="input-field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={120} required /></div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><label className="field-label">{L('Ville', 'City')}</label><input className="input-field" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} maxLength={80} /></div>
          <div><label className="field-label">{L('Téléphone de la réception', 'Reception phone')}</label><FullPhoneInput value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v }))} lang={lang} /></div>
        </div>
        <div><label className="field-label">{L('Adresse', 'Address')}</label><input className="input-field" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} maxLength={200} /></div>
        <div>
          <label className="field-label">{L('Langue proposée par défaut aux clients', 'Default language for guests')}</label>
          <div className="flex gap-2">{(['fr', 'en'] as const).map(l => <button type="button" key={l} onClick={() => setForm({ ...form, lang: l })} className={'chip ' + (form.lang === l ? 'chip-on' : 'chip-off')}>{l === 'fr' ? 'Français' : 'English'}</button>)}</div>
          <p className="text-xs text-ink-500 mt-1.5">{L('Le client peut toujours changer de langue sur sa page.', 'Guests can always switch language on their page.')}</p>
        </div>
        <button type="submit" disabled={busy} className="btn-primary">{L('Enregistrer', 'Save')}</button>
      </form>

      <form onSubmit={changePassword} className="panel p-5 space-y-4">
        <div>
          <h2 className="font-semibold flex items-center gap-2"><Icon name="lock" size={16} /> {L('Mot de passe du compte', 'Account password')}</h2>
          <p className="text-sm text-ink-500 mt-1">{L("Le compte est partagé par la réception. Changez le mot de passe quand quelqu'un quitte l'hôtel : tous les autres appareils seront déconnectés.", 'The account is shared by reception. Change the password when someone leaves the hotel: all other devices will be logged out.')}</p>
        </div>
        <input className="input-field" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} placeholder={L('Mot de passe actuel', 'Current password')} />
        <div className="grid sm:grid-cols-2 gap-3">
          <input className="input-field" type="password" autoComplete="new-password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder={L('Nouveau mot de passe', 'New password')} />
          <input className="input-field" type="password" autoComplete="new-password" value={pwd2} onChange={e => setPwd2(e.target.value)} placeholder={L('Confirmer', 'Confirm')} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy || !pwd || !current} className="btn-primary">{L('Changer le mot de passe', 'Change password')}</button>
          <button type="button" onClick={sendResetLink} disabled={busy || resetSent} className="text-sm font-semibold text-ink-700 underline underline-offset-2">{L('Mot de passe actuel oublié ? Recevoir un lien par email', 'Forgot your current password? Get a link by email')}</button>
        </div>
        {resetSent && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">{L('Un lien a été envoyé à l’adresse email du compte. Ouvrez-le pour choisir un nouveau mot de passe.', 'A link was sent to the account’s email address. Open it to choose a new password.')}</p>}
      </form>

      <div className="panel p-5 mt-4">
        <h2 className="font-semibold flex items-center gap-2"><Icon name="help" size={16} /> {L("Besoin d'aide ?", 'Need help?')}</h2>
        <p className="text-sm text-ink-500 mt-1 mb-3">WhatsApp {SUPPORT_WHATSAPP_LABEL} · {SUPPORT_EMAIL}</p>
        <div className="flex gap-2">
          <a href={'mailto:' + SUPPORT_EMAIL} className="btn-ghost flex-1 sm:flex-none"><Icon name="mail" size={16} /> Email</a>
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn-ghost flex-1 sm:flex-none !text-emerald-700"><Icon name="message" size={16} /> WhatsApp</a>
        </div>
      </div>
    </div>
  );
}
