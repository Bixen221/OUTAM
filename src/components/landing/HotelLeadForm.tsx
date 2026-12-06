'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';

const EMPTY = { hotel_name: '', contact_name: '', phone: '', city: '', rooms: '' };

/** Formulaire « OUTAM Hôtels » : la demande est enregistrée dans Supabase (table hotel_leads). */
export default function HotelLeadForm({ lang = 'fr' }: { lang?: 'fr' | 'en' }) {
  const L = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const [form, setForm] = useState(EMPTY);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    // Chargé à l'envoi seulement : la page d'accueil reste légère.
    const { supabase } = await import('@/lib/supabase');
    const { error } = await supabase.from('hotel_leads').insert({
      hotel_name: form.hotel_name.trim(),
      contact_name: form.contact_name.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      rooms: parseInt(form.rooms, 10),
    });
    setState(error ? 'error' : 'sent');
  }

  if (state === 'sent') {
    return (
      <div className="bg-white rounded-2xl p-6 flex gap-4 items-start" role="status">
        <span className="w-10 h-10 rounded-full bg-ink-950 text-gold-400 flex items-center justify-center flex-shrink-0"><Icon name="check" size={20} strokeWidth={2.5} /></span>
        <div>
          <p className="font-semibold text-lg">{L('Demande envoyée', 'Request sent')}</p>
          <p className="text-ink-500 mt-1">{L('Merci ', 'Thank you ')}{form.contact_name.trim().split(' ')[0]}. {L('Nous vous appelons au ', 'We will call you at ')}{form.phone.trim()}{L(' pour vous présenter OUTAM Hôtels.', ' to present OUTAM Hotels.')}</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl p-5 sm:p-6 grid sm:grid-cols-2 gap-3.5">
      <div className="sm:col-span-2"><label className="field-label" htmlFor="h-hotel">{L('Nom de l’hôtel', 'Hotel name')}</label><input id="h-hotel" required minLength={2} maxLength={120} value={form.hotel_name} onChange={set('hotel_name')} placeholder="Hôtel Teranga" className="input-field" /></div>
      <div><label className="field-label" htmlFor="h-name">{L('Votre nom', 'Your name')}</label><input id="h-name" required minLength={2} maxLength={120} autoComplete="name" value={form.contact_name} onChange={set('contact_name')} placeholder="Awa Diop" className="input-field" /></div>
      <div><label className="field-label" htmlFor="h-phone">{L('Téléphone', 'Phone')}</label><input id="h-phone" type="tel" required minLength={6} maxLength={30} autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="77 000 00 00" className="input-field" /></div>
      <div><label className="field-label" htmlFor="h-city">{L('Ville', 'City')}</label><input id="h-city" required minLength={2} maxLength={80} value={form.city} onChange={set('city')} placeholder="Saly" className="input-field" /></div>
      <div><label className="field-label" htmlFor="h-rooms">{L('Nombre de chambres', 'Number of rooms')}</label><input id="h-rooms" type="number" inputMode="numeric" required min={1} max={2000} value={form.rooms} onChange={set('rooms')} placeholder="24" className="input-field" /></div>
      {state === 'error' && <p className="sm:col-span-2 text-sm text-red-700">{L('La demande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.', 'The request could not be sent. Check your connection and try again.')}</p>}
      <button type="submit" disabled={state === 'sending'} className="btn-primary sm:col-span-2 !py-3.5 mt-1">{state === 'sending' ? L('Envoi…', 'Sending…') : L('Être recontacté', 'Get a call back')}</button>
    </form>
  );
}
