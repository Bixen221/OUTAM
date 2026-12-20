'use client';
import { Lang } from '@/lib/hotel';

/** Choix de la langue des pages vitrines (accueil, /hotels) : FR | EN, compact pour tenir dans l'en-tête mobile. */
export default function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div role="group" aria-label="Langue · Language" className="flex items-center p-0.5 rounded-full border border-white/15 bg-white/5">
      {(['fr', 'en'] as const).map(l => (
        <button key={l} type="button" onClick={() => onChange(l)} aria-pressed={lang === l} lang={l}
          aria-label={l === 'fr' ? 'Français' : 'English'}
          className={'rounded-full px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold tracking-wide transition-colors ' + (lang === l ? 'bg-white text-ink-950' : 'text-white/60 hover:text-white')}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
