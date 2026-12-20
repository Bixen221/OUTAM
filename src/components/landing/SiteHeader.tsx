'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import AudienceSwitch from '@/components/AudienceSwitch';
import LangToggle from '@/components/landing/LangToggle';
import { Lang } from '@/lib/hotel';

/**
 * En-tête des pages vitrines (/ et /hotels).
 * Ordinateur : logo, Restaurants | Hôtels, liens, drapeaux, Connexion, bouton principal.
 * Téléphone : logo, drapeaux et un bouton Menu ; le reste s'ouvre dans un panneau sous l'en-tête.
 */
export default function SiteHeader({ audience, lang, setLang, links, homeHref, loginHref, signupHref, signupLabel }: {
  audience: 'restaurant' | 'hotel'; lang: Lang; setLang: (l: Lang) => void;
  links: { href: string; label: string }[]; homeHref: string; loginHref: string; signupHref: string; signupLabel: string;
}) {
  const L = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onResize = () => { if (window.innerWidth >= 768) setOpen(false); };
    window.addEventListener('keydown', onKey); window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); };
  }, [open]);

  const logo = (
    <Link href={homeHref} aria-label={L('OUTAM, accueil', 'OUTAM, home')} className="flex items-center gap-2.5 flex-shrink-0" onClick={() => setOpen(false)}>
      <img src="/icon.png" alt="" className="w-9 h-9 object-contain" />
      <span className="font-display font-extrabold tracking-[0.22em] text-[15px] text-white">OUT<span className="text-gold-400">AM</span></span>
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 bg-ink-950/95 backdrop-blur-md border-b border-white/5">
      <div className="max-w-6xl mx-auto px-4 sm:px-5 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {logo}
          <div className="hidden md:block"><AudienceSwitch current={audience} lang={lang} /></div>
        </div>
        <nav className="hidden lg:flex items-center gap-7 text-sm text-white/60">
          {links.map(l => <a key={l.href} href={l.href} className="hover:text-white transition-colors">{l.label}</a>)}
        </nav>
        <div className="flex items-center gap-2 flex-shrink-0">
          <LangToggle lang={lang} onChange={setLang} />
          <Link href={loginHref} className="hidden md:inline-flex text-sm text-white/80 hover:text-white px-3 py-2">{L('Connexion', 'Log in')}</Link>
          <Link href={signupHref} className="hidden md:inline-flex btn-gold !py-2.5">{signupLabel}</Link>
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="site-menu"
            aria-label={open ? L('Fermer le menu', 'Close menu') : L('Ouvrir le menu', 'Open menu')}
            className="md:hidden w-10 h-10 -mr-1.5 rounded-full flex items-center justify-center text-white hover:bg-white/10">
            <Icon name={open ? 'x' : 'menu'} size={22} />
          </button>
        </div>
      </div>

      {open && (
        <div id="site-menu" className="md:hidden border-t border-white/10 bg-ink-950 animate-fade-in">
          <div className="px-4 pt-4 pb-5 space-y-5">
            <div className="flex justify-center [&>nav]:w-full [&_a]:flex-1 [&_a]:justify-center [&_a]:py-2.5 [&_a]:text-sm">
              <AudienceSwitch current={audience} lang={lang} />
            </div>
            <nav className="flex flex-col">
              {links.map(l => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)}
                  className="py-3 border-b border-white/10 text-[17px] font-semibold text-white/90 hover:text-white">{l.label}</a>
              ))}
            </nav>
            <div className="grid grid-cols-2 gap-3">
              <Link href={loginHref} onClick={() => setOpen(false)} className="inline-flex items-center justify-center rounded-2xl border border-white/20 text-white font-semibold py-3.5 hover:bg-white/5">{L('Connexion', 'Log in')}</Link>
              <Link href={signupHref} onClick={() => setOpen(false)} className="btn-gold !py-3.5 !rounded-2xl">{signupLabel}</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
