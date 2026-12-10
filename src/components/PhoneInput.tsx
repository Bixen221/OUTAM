'use client';
import { useMemo, useState } from 'react';
import { COUNTRIES, flagOf, joinPhone, splitPhone } from '@/lib/countries';

type Lang = 'fr' | 'en';

/**
 * Numéro de téléphone international : liste des pays (drapeau, nom, indicatif),
 * le drapeau et l'indicatif du pays choisi s'affichent devant le numéro.
 */
export default function PhoneInput({ country, onCountry, value, onChange, lang = 'fr' }: {
  country: string; onCountry: (iso: string) => void; value: string; onChange: (v: string) => void; lang?: Lang;
}) {
  const sorted = useMemo(() => {
    const name = (c: typeof COUNTRIES[number]) => (lang === 'en' ? c.en : c.fr);
    const top = COUNTRIES.filter(c => c.top);
    const rest = COUNTRIES.filter(c => !c.top).sort((a, b) => name(a).localeCompare(name(b), lang));
    return { top, rest, name };
  }, [lang]);
  const current = COUNTRIES.find(c => c.iso === country) || COUNTRIES[0];

  return (
    <div className="flex gap-2">
      <label className="relative flex-shrink-0">
        <span className="sr-only">{lang === 'en' ? 'Country' : 'Pays'}</span>
        <span aria-hidden className="input-field !w-auto flex items-center gap-1.5 pr-7 whitespace-nowrap pointer-events-none">
          <span className="text-xl leading-none">{flagOf(current.iso)}</span>
          <span className="tabular-nums">{current.dial}</span>
        </span>
        <span aria-hidden className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-500 text-xs pointer-events-none">▾</span>
        <select value={current.iso} onChange={e => onCountry(e.target.value)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">
          <optgroup label={lang === 'en' ? 'Frequent' : 'Fréquents'}>
            {sorted.top.map(c => <option key={c.iso} value={c.iso}>{flagOf(c.iso)} {sorted.name(c)} ({c.dial})</option>)}
          </optgroup>
          <optgroup label={lang === 'en' ? 'All countries' : 'Tous les pays'}>
            {sorted.rest.map(c => <option key={c.iso} value={c.iso}>{flagOf(c.iso)} {sorted.name(c)} ({c.dial})</option>)}
          </optgroup>
        </select>
      </label>
      <input className="input-field min-w-0" type="tel" inputMode="tel" value={value} onChange={e => onChange(e.target.value)}
        placeholder={current.iso === 'SN' ? '77 123 45 67' : ''} autoComplete="tel-national" aria-label={lang === 'en' ? 'Phone number' : 'Numéro de téléphone'} />
    </div>
  );
}

/** Variante pour un champ qui stocke le numéro complet (« +221 77 123 45 67 »). */
export function FullPhoneInput({ value, onChange, lang = 'fr' }: { value: string; onChange: (full: string) => void; lang?: Lang }) {
  const init = splitPhone(value);
  const [iso, setIso] = useState(init.iso);
  const [local, setLocal] = useState(init.local);
  return (
    <PhoneInput country={iso} lang={lang} value={local}
      onCountry={c => { setIso(c); onChange(joinPhone(c, local)); }}
      onChange={l => { setLocal(l); onChange(joinPhone(iso, l)); }} />
  );
}
