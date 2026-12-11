'use client';
import { useEffect } from 'react';

/**
 * Animations au défilement des pages vitrines.
 * - [data-reveal] : le bloc (titre, texte) apparaît en glissant doucement quand il entre à l'écran.
 * - [data-reveal-item] : chaque card apparaît quand elle entre à l'écran ; celles qui arrivent
 *   ensemble (une rangée sur ordinateur) apparaissent l'une après l'autre.
 * Sans JavaScript, ou si le téléphone demande moins d'animations, tout reste visible sans effet.
 * Ce qui est déjà à l'écran au chargement n'est pas caché (pas de clignotement).
 * Le bas de page est caché seulement après le premier rendu : jamais de contenu perdu.
 */
export default function ScrollReveal({ watch }: { watch?: unknown }) {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timers: number[] = [];
    const io = new IntersectionObserver(entries => {
      let batch = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el);
        if (el.hasAttribute('data-reveal-item')) el.style.setProperty('--reveal-i', String(Math.min(batch++, 5)));
        el.classList.replace('reveal-pending', 'reveal-in');
        // Une fois l'apparition finie, on rend la main au survol des cards (sans délai).
        timers.push(window.setTimeout(() => el.classList.remove('reveal-in'), 1400));
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

    const limit = window.innerHeight * 0.94;
    document.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-item]').forEach(el => {
      if (el.getBoundingClientRect().top < limit) return;
      el.classList.add('reveal-pending');
      io.observe(el);
    });
    return () => { io.disconnect(); timers.forEach(clearTimeout); };
    // `watch` : à repasser quand la page se redessine (ex. changement de langue sur /hotels).
  }, [watch]);
  return null;
}
