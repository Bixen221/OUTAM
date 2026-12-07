'use client';
import { Lang, LANG_FLAG } from '@/lib/hotel';

/** Choix de la langue par drapeaux : 🇫🇷 / 🇬🇧. */
export default function FlagSwitch({ lang, onChange, light }: { lang: Lang; onChange: (l: Lang) => void; light?: boolean }) {
  return (
    <div className={'flex items-center gap-1 rounded-full p-1 ' + (light ? 'bg-ink-100' : 'bg-white/10')} role="group" aria-label="Langue · Language">
      {(['fr', 'en'] as const).map(l => (
        <button key={l} type="button" onClick={() => onChange(l)} aria-pressed={lang === l} aria-label={l === 'fr' ? 'Français' : 'English'}
          className={'w-9 h-8 rounded-full text-lg leading-none flex items-center justify-center transition ' + (lang === l ? (light ? 'bg-white shadow-sm' : 'bg-white/90') : 'opacity-50 hover:opacity-100')}>
          {LANG_FLAG[l]}
        </button>
      ))}
    </div>
  );
}
