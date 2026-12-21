'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { SUBSCRIBE_WHATSAPP } from '@/lib/plans';

const EMPTY = { name: '', address: '', phone: '', date: '', time: '' };

/** Bouton « Demander une démo » + formulaire qui prépare un message WhatsApp. */
export default function DemoRequest({ className, label, lang = 'fr' }: { className?: string; label?: string; lang?: 'fr' | 'en' }) {
  const L = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [sent, setSent] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const msg = 'Bonjour, je souhaite une démo Outam.\n\nRestaurant : ' + form.name + '\nAdresse : ' + form.address +
      '\nTéléphone : ' + form.phone + '\nDate souhaitée : ' + form.date + '\nHeure : ' + form.time;
    window.open('https://wa.me/' + SUBSCRIBE_WHATSAPP + '?text=' + encodeURIComponent(msg), '_blank');
    setSent(true);
  }

  function close() { setOpen(false); setSent(false); setForm(EMPTY); }

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>{label ?? L('Demander une démo', 'Request a demo')}</button>
      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="demo-title"
          className="fixed inset-0 z-[200] bg-ink-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
          onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div className="w-full sm:max-w-md bg-white text-ink-900 rounded-t-3xl sm:rounded-3xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 animate-sheet-up sm:animate-pop-in max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 id="demo-title" className="font-display font-bold text-xl">{sent ? L('Demande prête', 'Request ready') : L('On vient vous montrer', 'We come and show you')}</h3>
                <p className="text-sm text-ink-500 mt-1">{sent ? L('Envoyez le message ouvert dans WhatsApp : nous vous rappelons pour fixer le rendez-vous.', 'Send the message opened in WhatsApp: we will call you back to set the appointment.') : L('Une démo de 15 minutes dans votre restaurant, ou par téléphone.', 'A 15-minute demo at your restaurant, or by phone.')}</p>
              </div>
              <button type="button" onClick={close} aria-label={L('Fermer', 'Close')} className="btn-icon -mr-2 -mt-1"><Icon name="x" size={20} /></button>
            </div>
            {sent ? (
              <button type="button" onClick={close} className="btn-primary w-full">{L('Fermer', 'Close')}</button>
            ) : (
              <form onSubmit={submit} className="space-y-3.5">
                <div><label className="field-label" htmlFor="d-name">{L('Nom du restaurant', 'Restaurant name')}</label><input id="d-name" required value={form.name} onChange={set('name')} placeholder="Chez Fatou" className="input-field" /></div>
                <div><label className="field-label" htmlFor="d-addr">{L('Quartier, ville', 'Area, city')}</label><input id="d-addr" required value={form.address} onChange={set('address')} placeholder="Médina, Dakar" className="input-field" /></div>
                <div><label className="field-label" htmlFor="d-phone">{L('Téléphone', 'Phone')}</label><input id="d-phone" type="tel" required value={form.phone} onChange={set('phone')} placeholder="77 000 00 00" className="input-field" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="field-label" htmlFor="d-date">{L('Jour', 'Day')}</label><input id="d-date" type="date" required value={form.date} onChange={set('date')} className="input-field" /></div>
                  <div><label className="field-label" htmlFor="d-time">{L('Heure', 'Time')}</label><input id="d-time" type="time" required value={form.time} onChange={set('time')} className="input-field" /></div>
                </div>
                <button type="submit" className="btn-gold w-full !py-3.5 !text-base mt-2"><Icon name="message" size={18} />{L('Envoyer sur WhatsApp', 'Send on WhatsApp')}</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
