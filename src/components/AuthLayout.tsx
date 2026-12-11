import Link from 'next/link';
import { ReactNode } from 'react';
import Icon from './Icon';

const BENEFITS = [
  { icon: 'qr', title: 'Un QR code sur chaque table', text: 'Vos clients scannent et voient votre menu sur leur téléphone.' },
  { icon: 'edit', title: 'Modifiable en quelques secondes', text: 'Prix, plats épuisés, plats du jour : tout se change depuis votre téléphone.' },
  { icon: 'chart', title: 'Suivez vos visites', text: 'Combien de clients consultent votre menu, et à quelle heure.' },
];

/** Mise en page des écrans de connexion / inscription : panneau de marque + formulaire. */
export default function AuthLayout({ title, subtitle, children, footer, headline, benefits = BENEFITS, tagline, home = '/', homeLabel = 'Accueil', space = 'Restaurants' }: {
  title: string; subtitle?: string; children: ReactNode; footer?: ReactNode;
  headline?: ReactNode; benefits?: { icon: string; title: string; text: string }[]; tagline?: string;
  /** Page d'accueil de la cible (/ pour les restaurants, /hotels pour les hôtels). */
  home?: string; homeLabel?: string;
  /** Pastille affichée à côté du logo : dit clairement dans quel espace on se trouve. */
  space?: string;
}) {
  const badge = <span className="text-[11px] font-semibold bg-gold-400 text-ink-950 rounded-full px-2 py-0.5 tracking-normal">{space}</span>;
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] bg-[#FAF9F6]">
      {/* Panneau de marque (ordinateur) */}
      <aside className="hidden lg:flex flex-col justify-between bg-ink-950 text-white p-12 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full border border-gold-400/20" />
        <div className="absolute -right-10 -top-10 w-64 h-64 rounded-full border border-gold-400/20" />
        <div className="absolute -left-20 bottom-10 w-72 h-72 rounded-full bg-gold-400/5 blur-3xl" />
        <Link href={home} className="relative flex items-center gap-3">
          <img src="/icon.png" alt="" className="w-11 h-11 object-contain" />
          <span className="font-display font-extrabold tracking-[0.2em] text-lg">OUT<span className="text-gold-400">AM</span></span>
          {badge}
        </Link>
        <div className="relative max-w-md">
          <h2 className="font-display text-4xl font-bold leading-tight">{headline || <>Le menu digital des restaurants <span className="text-gold-400">au Sénégal</span>.</>}</h2>
          <div className="mt-10 space-y-6">
            {benefits.map(b => (
              <div key={b.title} className="flex gap-4">
                <span className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 text-gold-400 flex items-center justify-center flex-shrink-0"><Icon name={b.icon} size={20} /></span>
                <div><p className="font-semibold">{b.title}</p><p className="text-sm text-white/70 mt-0.5">{b.text}</p></div>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/70">{tagline || 'Menu gratuit · Abonnement 5 000 FCFA / an + 5 kits QR offerts'}</p>
      </aside>

      {/* Formulaire */}
      <main className="flex flex-col min-h-screen">
        {/* En-tête mobile */}
        <div className="lg:hidden bg-ink-950 text-white px-5 pt-5 pb-16 relative overflow-hidden">
          <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full border border-gold-400/15" />
          <div className="relative flex items-center justify-between">
            <Link href={home} className="flex items-center gap-2.5">
              <img src="/icon.png" alt="" className="w-9 h-9 object-contain" />
              <span className="font-display font-extrabold tracking-[0.18em]">OUT<span className="text-gold-400">AM</span></span>
              {badge}
            </Link>
            <Link href={home} className="text-xs text-white/80 flex items-center gap-1"><Icon name="arrowLeft" size={14} /> {homeLabel}</Link>
          </div>
          <h1 className="relative font-display text-2xl font-bold mt-7">{title}</h1>
          {subtitle && <p className="relative text-sm text-white/70 mt-1">{subtitle}</p>}
        </div>

        <div className="relative z-10 flex-1 flex flex-col justify-start lg:justify-center px-4 sm:px-8 lg:px-16 -mt-10 lg:mt-0 pb-10 lg:py-12">
          <div className="w-full max-w-md mx-auto">
            <div className="hidden lg:flex justify-end mb-10">
              <Link href={home} className="text-sm text-ink-500 hover:text-ink-900 flex items-center gap-1.5"><Icon name="arrowLeft" size={15} /> {homeLabel}</Link>
            </div>
            <div className="hidden lg:block mb-8">
              <h1 className="font-display text-3xl font-bold text-ink-900">{title}</h1>
              {subtitle && <p className="text-ink-500 mt-1.5">{subtitle}</p>}
            </div>
            <div className="bg-white lg:bg-transparent rounded-3xl lg:rounded-none p-5 sm:p-7 lg:p-0 shadow-xl shadow-ink-900/5 lg:shadow-none border border-ink-100 lg:border-0 animate-fade-up">
              {children}
            </div>
            {footer && <div className="mt-6 text-center text-sm text-ink-500">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  );
}

/** Champ avec icône à gauche (et bouton optionnel à droite). */
export function IconInput({ icon, right, className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement> & { icon: string; right?: ReactNode }) {
  return (
    <div className="relative">
      <Icon name={icon} size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500 pointer-events-none" />
      <input {...props} className={'input-field !pl-11 ' + (right ? '!pr-12 ' : '') + className} />
      {right && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{right}</div>}
    </div>
  );
}
