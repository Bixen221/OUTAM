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

/** Découpe un numéro complet (« +221 77 123 45 67 ») en pays + numéro local. Sénégal par défaut. */
export function splitPhone(full: string | null | undefined, fallback = 'SN'): { iso: string; local: string } {
  const v = (full || '').trim();
  if (v.startsWith('+')) {
    const digits = '+' + v.slice(1).replace(/\D/g, '');
    const match = COUNTRIES.filter(c => digits.startsWith(c.dial)).sort((a, b) => b.dial.length - a.dial.length)[0];
    if (match) {
      // Avance dans la saisie d'autant de chiffres que l'indicatif en compte
      let need = match.dial.length - 1, i = 1;
      while (i < v.length && need > 0) { if (/\d/.test(v[i])) need--; i++; }
      return { iso: match.iso, local: v.slice(i).replace(/^[\s.-]+/, '') };
    }
  }
  return { iso: fallback, local: v };
}

/** Recompose le numéro complet à partir du pays et du numéro local (sans le 0 initial). */
export function joinPhone(iso: string, local: string) {
  const l = local.trim().replace(/^0+/, '');
  return l ? dialOf(iso) + ' ' + l : '';
}
