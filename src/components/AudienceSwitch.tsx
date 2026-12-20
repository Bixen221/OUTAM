import Link from 'next/link';
import Icon from '@/components/Icon';

/**
 * Choix de la cible en haut des pages publiques : « Restaurants » (/) ou « Hôtels » (/hotels).
 * Toujours visible, sur mobile comme sur ordinateur, pour que chacun trouve son parcours.
 * Sur téléphone, sans icônes : la place reste libre pour le choix de langue et « Connexion ».
 */
export default function AudienceSwitch({ current, lang = 'fr' }: { current: 'restaurant' | 'hotel'; lang?: 'fr' | 'en' }) {
  const items = [
    { k: 'restaurant', href: '/', icon: 'utensils', label: lang === 'en' ? 'Restaurants' : 'Restaurants' },
    { k: 'hotel', href: '/hotels', icon: 'bed', label: lang === 'en' ? 'Hotels' : 'Hôtels' },
  ] as const;
  return (
    <nav aria-label={lang === 'en' ? 'Choose your business' : 'Choisir votre activité'} className="flex items-center gap-0.5 p-0.5 rounded-full bg-white/10 border border-white/15">
      {items.map(i => {
        const on = current === i.k;
        return (
          <Link key={i.k} href={i.href} aria-current={on ? 'page' : undefined}
            className={'inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-xs sm:text-[13px] font-semibold transition-colors ' + (on ? 'bg-gold-400 text-ink-950' : 'text-white/85 hover:text-white hover:bg-white/10')}>
            <span className="hidden sm:inline-flex"><Icon name={i.icon} size={14} /></span>{i.label}
          </Link>
        );
      })}
    </nav>
  );
}
