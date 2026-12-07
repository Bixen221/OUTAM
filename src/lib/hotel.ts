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

export const KINDS: { key: 'request' | 'food' | 'service'; fr: string; en: string; hintFr: string; hintEn: string }[] = [
  { key: 'request', fr: 'Demandes', en: 'Requests', hintFr: 'Gratuites : serviettes, ménage, taxi, réveil…', hintEn: 'Free: towels, cleaning, taxi, wake-up call…' },
  { key: 'food', fr: 'Room service', en: 'Room service', hintFr: 'Plats et boissons servis en chambre.', hintEn: 'Food and drinks served in the room.' },
  { key: 'service', fr: 'Services payants', en: 'Paid services', hintFr: 'Blanchisserie, excursions, transferts…', hintEn: 'Laundry, tours, transfers…' },
];

export const DEFAULT_REQUESTS = [
  { name: 'Serviettes propres', name_en: 'Clean towels' },
  { name: 'Ménage de la chambre', name_en: 'Room cleaning' },
  { name: 'Réparation', name_en: 'Repair' },
  { name: 'Taxi', name_en: 'Taxi' },
  { name: 'Réveil', name_en: 'Wake-up call' },
  { name: 'Autre demande', name_en: 'Other request' },
];

export const DEFAULT_GUIDE = [
  { key: 'wifi', title: 'Wifi', title_en: 'Wi-Fi', body: '', body_en: '' },
  { key: 'hours', title: 'Horaires', title_en: 'Opening hours', body: '', body_en: '' },
  { key: 'rules', title: 'Règles de la maison', title_en: 'House rules', body: '', body_en: '' },
  { key: 'contacts', title: 'Numéros utiles', title_en: 'Useful numbers', body: '', body_en: '' },
  { key: 'activities', title: 'À faire autour', title_en: 'Things to do nearby', body: '', body_en: '' },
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

/** Pays proposés pour le numéro WhatsApp : les plus fréquents d'abord, puis tous les autres. */
export const COUNTRIES: { iso: string; fr: string; en: string; dial: string; top?: boolean }[] = [
  { iso: 'SN', fr: 'Sénégal', en: 'Senegal', dial: '+221', top: true },
  { iso: 'FR', fr: 'France', en: 'France', dial: '+33', top: true },
  { iso: 'ML', fr: 'Mali', en: 'Mali', dial: '+223', top: true },
  { iso: 'GN', fr: 'Guinée', en: 'Guinea', dial: '+224', top: true },
  { iso: 'CI', fr: "Côte d'Ivoire", en: "Côte d'Ivoire", dial: '+225', top: true },
  { iso: 'GM', fr: 'Gambie', en: 'Gambia', dial: '+220', top: true },
  { iso: 'MR', fr: 'Mauritanie', en: 'Mauritania', dial: '+222', top: true },
  { iso: 'GW', fr: 'Guinée-Bissau', en: 'Guinea-Bissau', dial: '+245', top: true },
  { iso: 'BE', fr: 'Belgique', en: 'Belgium', dial: '+32', top: true },
  { iso: 'ES', fr: 'Espagne', en: 'Spain', dial: '+34', top: true },
  { iso: 'IT', fr: 'Italie', en: 'Italy', dial: '+39', top: true },
  { iso: 'DE', fr: 'Allemagne', en: 'Germany', dial: '+49', top: true },
  { iso: 'GB', fr: 'Royaume-Uni', en: 'United Kingdom', dial: '+44', top: true },
  { iso: 'US', fr: 'États-Unis', en: 'United States', dial: '+1', top: true },
  { iso: 'CA', fr: 'Canada', en: 'Canada', dial: '+1', top: true },
  { iso: 'CH', fr: 'Suisse', en: 'Switzerland', dial: '+41' },
  { iso: 'PT', fr: 'Portugal', en: 'Portugal', dial: '+351' },
  { iso: 'NL', fr: 'Pays-Bas', en: 'Netherlands', dial: '+31' },
  { iso: 'LU', fr: 'Luxembourg', en: 'Luxembourg', dial: '+352' },
  { iso: 'AT', fr: 'Autriche', en: 'Austria', dial: '+43' },
  { iso: 'IE', fr: 'Irlande', en: 'Ireland', dial: '+353' },
  { iso: 'DK', fr: 'Danemark', en: 'Denmark', dial: '+45' },
  { iso: 'SE', fr: 'Suède', en: 'Sweden', dial: '+46' },
  { iso: 'NO', fr: 'Norvège', en: 'Norway', dial: '+47' },
  { iso: 'FI', fr: 'Finlande', en: 'Finland', dial: '+358' },
  { iso: 'PL', fr: 'Pologne', en: 'Poland', dial: '+48' },
  { iso: 'CZ', fr: 'Tchéquie', en: 'Czechia', dial: '+420' },
  { iso: 'GR', fr: 'Grèce', en: 'Greece', dial: '+30' },
  { iso: 'RO', fr: 'Roumanie', en: 'Romania', dial: '+40' },
  { iso: 'RU', fr: 'Russie', en: 'Russia', dial: '+7' },
  { iso: 'UA', fr: 'Ukraine', en: 'Ukraine', dial: '+380' },
  { iso: 'TR', fr: 'Turquie', en: 'Turkey', dial: '+90' },
  { iso: 'MA', fr: 'Maroc', en: 'Morocco', dial: '+212' },
  { iso: 'DZ', fr: 'Algérie', en: 'Algeria', dial: '+213' },
  { iso: 'TN', fr: 'Tunisie', en: 'Tunisia', dial: '+216' },
  { iso: 'EG', fr: 'Égypte', en: 'Egypt', dial: '+20' },
  { iso: 'CV', fr: 'Cap-Vert', en: 'Cape Verde', dial: '+238' },
  { iso: 'BF', fr: 'Burkina Faso', en: 'Burkina Faso', dial: '+226' },
  { iso: 'NE', fr: 'Niger', en: 'Niger', dial: '+227' },
  { iso: 'TG', fr: 'Togo', en: 'Togo', dial: '+228' },
  { iso: 'BJ', fr: 'Bénin', en: 'Benin', dial: '+229' },
  { iso: 'GH', fr: 'Ghana', en: 'Ghana', dial: '+233' },
  { iso: 'NG', fr: 'Nigeria', en: 'Nigeria', dial: '+234' },
  { iso: 'SL', fr: 'Sierra Leone', en: 'Sierra Leone', dial: '+232' },
  { iso: 'LR', fr: 'Liberia', en: 'Liberia', dial: '+231' },
  { iso: 'CM', fr: 'Cameroun', en: 'Cameroon', dial: '+237' },
  { iso: 'GA', fr: 'Gabon', en: 'Gabon', dial: '+241' },
  { iso: 'CG', fr: 'Congo', en: 'Congo', dial: '+242' },
  { iso: 'CD', fr: 'RD Congo', en: 'DR Congo', dial: '+243' },
  { iso: 'TD', fr: 'Tchad', en: 'Chad', dial: '+235' },
  { iso: 'CF', fr: 'Centrafrique', en: 'Central African Rep.', dial: '+236' },
  { iso: 'KE', fr: 'Kenya', en: 'Kenya', dial: '+254' },
  { iso: 'ET', fr: 'Éthiopie', en: 'Ethiopia', dial: '+251' },
  { iso: 'RW', fr: 'Rwanda', en: 'Rwanda', dial: '+250' },
  { iso: 'ZA', fr: 'Afrique du Sud', en: 'South Africa', dial: '+27' },
  { iso: 'MG', fr: 'Madagascar', en: 'Madagascar', dial: '+261' },
  { iso: 'MU', fr: 'Maurice', en: 'Mauritius', dial: '+230' },
  { iso: 'BR', fr: 'Brésil', en: 'Brazil', dial: '+55' },
  { iso: 'MX', fr: 'Mexique', en: 'Mexico', dial: '+52' },
  { iso: 'AR', fr: 'Argentine', en: 'Argentina', dial: '+54' },
  { iso: 'HT', fr: 'Haïti', en: 'Haiti', dial: '+509' },
  { iso: 'CN', fr: 'Chine', en: 'China', dial: '+86' },
  { iso: 'JP', fr: 'Japon', en: 'Japan', dial: '+81' },
  { iso: 'KR', fr: 'Corée du Sud', en: 'South Korea', dial: '+82' },
  { iso: 'IN', fr: 'Inde', en: 'India', dial: '+91' },
  { iso: 'LB', fr: 'Liban', en: 'Lebanon', dial: '+961' },
  { iso: 'AE', fr: 'Émirats arabes unis', en: 'United Arab Emirates', dial: '+971' },
  { iso: 'SA', fr: 'Arabie saoudite', en: 'Saudi Arabia', dial: '+966' },
  { iso: 'QA', fr: 'Qatar', en: 'Qatar', dial: '+974' },
  { iso: 'IL', fr: 'Israël', en: 'Israel', dial: '+972' },
  { iso: 'AU', fr: 'Australie', en: 'Australia', dial: '+61' },
];

/** Drapeau emoji à partir du code pays (SN → 🇸🇳). */
export function flagOf(iso: string) {
  return String.fromCodePoint(...iso.toUpperCase().split('').map(c => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Indicatif d'un pays (SN → +221). */
export const dialOf = (iso: string) => (COUNTRIES.find(c => c.iso === iso) || COUNTRIES[0]).dial;
