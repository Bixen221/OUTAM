'use client';
import { Lang } from '@/lib/hotel';

/** Drapeaux en SVG (les emojis drapeaux s'affichent en lettres sur Windows). */
export function Flag({ lang, className = '' }: { lang: Lang; className?: string }) {
  if (lang === 'fr') {
    return (
      <svg viewBox="0 0 3 2" className={className} aria-hidden>
        <rect width="1" height="2" fill="#002654" /><rect x="1" width="1" height="2" fill="#fff" /><rect x="2" width="1" height="2" fill="#CE1126" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 60 30" className={className} aria-hidden>
      <clipPath id="uk-c"><path d="M0,0 v30 h60 v-30 z" /></clipPath>
      <clipPath id="uk-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
      <g clipPath="url(#uk-c)">
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#uk-t)" stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}

/** Choix de la langue des pages vitrines (accueil, /hotels) : drapeau français | drapeau anglais. */
export default function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div role="group" aria-label="Langue · Language" className="flex items-center gap-0.5 p-0.5 rounded-full border border-white/15 bg-white/5">
      {(['fr', 'en'] as const).map(l => (
        <button key={l} type="button" onClick={() => onChange(l)} aria-pressed={lang === l} lang={l}
          aria-label={l === 'fr' ? 'Français' : 'English'} title={l === 'fr' ? 'Français' : 'English'}
          className={'w-9 h-7 rounded-full flex items-center justify-center transition ' + (lang === l ? 'bg-white/90' : 'opacity-45 hover:opacity-100')}>
          <Flag lang={l} className="w-[22px] h-[15px] rounded-[3px] ring-1 ring-black/10" />
        </button>
      ))}
    </div>
  );
}
