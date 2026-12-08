// OUTAM Hôtels : outils partagés entre l'espace du responsable et les pages client.
import { useCallback, useEffect, useState } from 'react';

export type Lang = 'fr' | 'en';

/** Traduction en ligne : L('Bonjour', 'Hello'). */
export function makeL(lang: Lang) {
  return (fr: string, en: string) => (lang === 'en' ? en : fr);
}

export const STATUS: Record<string, { fr: string; en: string; tone: string }> = {
  envoyee: { fr: 'Envoyée', en: 'Sent', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
  prise_en_charge: { fr: 'Prise en charge', en: 'In progress', tone: 'bg-gold-50 text-gold-700 border-gold-200' },
  terminee: { fr: 'Terminée', en: 'Done', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  refusee: { fr: 'Refusée', en: 'Declined', tone: 'bg-red-50 text-red-700 border-red-200' },
};

export type ItemKind = 'request' | 'meal' | 'drink' | 'food' | 'service';

export const KINDS: { key: ItemKind; fr: string; en: string; hintFr: string; hintEn: string; icon: string }[] = [
  { key: 'request', fr: 'Demandes', en: 'Requests', hintFr: 'Gratuites : serviettes, ménage, taxi, réveil…', hintEn: 'Free: towels, cleaning, taxi, wake-up call…', icon: 'bell' },
  { key: 'meal', fr: 'Nourriture', en: 'Food', hintFr: 'Les plats disponibles à l’hôtel. Le client peut aussi écrire ce qu’il veut. Prix facultatif.', hintEn: 'Dishes available at the hotel. Guests can also write what they want. Price optional.', icon: 'utensils' },
  { key: 'drink', fr: 'Boissons', en: 'Drinks', hintFr: 'Les boissons disponibles à l’hôtel. Le client peut aussi écrire ce qu’il veut. Prix facultatif.', hintEn: 'Drinks available at the hotel. Guests can also write what they want. Price optional.', icon: 'cup' },
  { key: 'food', fr: 'Room service', en: 'Room service', hintFr: 'Plats et boissons servis en chambre, avec prix.', hintEn: 'Food and drinks served in the room, with prices.', icon: 'cart' },
  { key: 'service', fr: 'Services payants', en: 'Paid services', hintFr: 'Blanchisserie, excursions, transferts…', hintEn: 'Laundry, tours, transfers…', icon: 'tag' },
];

/** Cartes où le prix est facultatif et où le client peut écrire une demande libre. */
export const FREE_KINDS: ItemKind[] = ['meal', 'drink'];

/** Drapeaux des langues de l'interface. */
export const LANG_FLAG: Record<Lang, string> = { fr: '🇫🇷', en: '🇬🇧' };

export const DEFAULT_REQUESTS = [
  { name: 'Serviettes propres', name_en: 'Clean towels' },
  { name: 'Ménage de la chambre', name_en: 'Room cleaning' },
  { name: 'Réparation', name_en: 'Repair' },
  { name: 'Taxi', name_en: 'Taxi' },
  { name: 'Réveil', name_en: 'Wake-up call' },
  { name: 'Autre demande', name_en: 'Other request' },
];

// Livret prérempli pour chaque hôtel (Babacar, 2026-12-08) : le gérant complète, modifie ou supprime.
export const DEFAULT_GUIDE = [
  {key: "wifi", title: "Wifi", title_en: "Wi-Fi", body: "Réseau : \nMot de passe : ", body_en: "Network: \nPassword: "},
  {key: "hours", title: "Horaires", title_en: "Opening hours", body: "Heure d'entrée : \nHeure de sortie : ", body_en: "Check-in time: \nCheck-out time: "},
  {key: "rules", title: "Règles de la maison", title_en: "House rules", body: "Fermez toujours la porte de votre chambre à clé.\nLa femme de ménage passe à 09h00.", body_en: "Always lock your room door.\nHousekeeping comes at 9:00 am."},
  {key: "contacts", title: "Numéros utiles", title_en: "Useful numbers", body: "Réception : \nBuanderie : \nSécurité : ", body_en: "Reception: \nLaundry: \nSecurity: "},
  {key: "activities", title: "À faire autour", title_en: "Things to do nearby", body: "Des activités sont prévues chaque soir autour de la piscine et sur la plage de l'hôtel.", body_en: "Activities are planned every evening around the pool and on the hotel's beach."},
];

export function fcfa(n: number | null | undefined) {
  return (n || 0).toLocaleString('fr-FR').replace(/ /g, ' ') + ' FCFA';
}

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

export function itemName(it: any, lang: Lang) { return (lang === 'en' && it?.name_en) || it?.name || ''; }
export function itemDesc(it: any, lang: Lang) { return (lang === 'en' && it?.description_en) || it?.description || ''; }

export function ago(iso: string | null | undefined, lang: Lang) {
  if (!iso) return '';
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return lang === 'en' ? 'just now' : "à l'instant";
  if (m < 60) return lang === 'en' ? m + ' min ago' : 'il y a ' + m + ' min';
  const h = Math.round(m / 60);
  if (h < 24) return lang === 'en' ? h + ' h ago' : 'il y a ' + h + ' h';
  return new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function minutesBetween(a?: string | null, b?: string | null) {
  if (!a || !b) return null;
  return Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 60000);
}

export function hotelOpen(h: any) {
  if (!h || h.suspended) return false;
  const now = Date.now();
  return new Date(h.trial_ends_at).getTime() > now || (!!h.subscription_expires_at && new Date(h.subscription_expires_at).getTime() > now);
}

/** Petit bip (sans fichier audio) pour les alertes. */
export function beep() {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.18].forEach((t, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = i ? 1046 : 784; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.16);
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.18);
    });
    setTimeout(() => ctx.close(), 600);
  } catch { /* son indisponible */ }
}

/** Langue mémorisée sur l'appareil (le client ou le responsable peut changer). */
export function useStoredLang(key: string, fallback: Lang): [Lang, (l: Lang) => void] {
  const [lang, setLangState] = useState<Lang>(fallback);
  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      if (v === 'fr' || v === 'en') setLangState(v);
      else if (fallback === 'fr' && navigator.language && !navigator.language.toLowerCase().startsWith('fr')) setLangState('en');
    } catch { /* stockage indisponible */ }
  }, [key, fallback]);
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem(key, l); } catch { /* ignore */ } }, [key]);
  return [lang, setLang];
}

/** Identifiant du téléphone du client : aléatoire, gardé 30 jours, jamais lié à un compte. */
export function getDeviceToken(): string {
  const KEY = 'outam_guest_device';
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (v?.id && Date.now() - v.created < 30 * 864e5) return v.id;
    }
    const id = crypto.randomUUID();
    localStorage.setItem(KEY, JSON.stringify({ id, created: Date.now() }));
    return id;
  } catch {
    return (globalThis as any).__outamDevice || ((globalThis as any).__outamDevice = crypto.randomUUID());
  }
}

export { COUNTRIES, flagOf, dialOf } from '@/lib/countries';
