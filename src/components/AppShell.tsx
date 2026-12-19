'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode } from 'react';
import Icon from './Icon';

export type NavItem = { href: string; label: string; short?: string; icon: string; badge?: number; /** false : absent de la barre d'onglets mobile (lien ailleurs dans la page). */ mobile?: boolean };

function isActive(pathname: string, href: string, root: string) {
  if (href === root) return pathname === root;
  return pathname === href || pathname.startsWith(href + '/');
}

/**
 * Coquille commune des espaces connectés.
 * Ordinateur : barre latérale fixe. Mobile : barre du haut + barre d'onglets en bas.
 * La coquille reste montée entre les onglets : seul le contenu change, sans rechargement.
 */
export default function AppShell({ nav, root, tag, identity, sidebarFooter, topActions, children }: {
  nav: NavItem[];
  root: string;
  tag?: ReactNode;
  identity?: ReactNode;
  sidebarFooter?: ReactNode;
  topActions?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() || root;

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      {/* Barre latérale (ordinateur) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col bg-ink-950 text-white z-40">
        <div className="px-5 pt-6 pb-5 flex items-center gap-2.5">
          <Link href={root} className="flex items-center gap-2.5">
            <img src="/icon.png" alt="" className="h-9 w-9 object-contain" />
            <span className="font-display font-extrabold tracking-[0.18em] text-[15px]">OUT<span className="text-gold-400">AM</span></span>
          </Link>
          {tag}
        </div>
        {identity && <div className="mx-3 mb-4">{identity}</div>}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {nav.map(item => {
            const active = isActive(pathname, item.href, root);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={'group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ' + (active ? 'bg-white/10 text-white' : 'text-white/70 hover:text-white hover:bg-white/5')}
              >
                <span className={'w-1 h-5 rounded-full -ml-1 transition-all ' + (active ? 'bg-gold-400' : 'bg-transparent')} />
                <Icon name={item.icon} size={18} className={active ? 'text-gold-400' : ''} />
                <span className="flex-1">{item.label}</span>
                {!!item.badge && <span className="badge bg-gold-400 text-ink-950">{item.badge}</span>}
              </Link>
            );
          })}
        </nav>
        {sidebarFooter && <div className="p-3 border-t border-white/10">{sidebarFooter}</div>}
      </aside>

      {/* Barre du haut (mobile et tablette) */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-ink-100">
        <div className="h-14 px-4 flex items-center justify-between gap-3">
          <Link href={root} className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-ink-950 flex items-center justify-center flex-shrink-0"><img src="/icon.png" alt="Outam" className="w-7 h-7 object-contain" /></span>
            <span className="font-display font-extrabold tracking-[0.16em] text-sm text-ink-900">OUT<span className="text-gold-700">AM</span></span>
            {tag}
          </Link>
          <div className="flex items-center gap-1">{topActions}</div>
        </div>
      </header>

      {/* Contenu */}
      <main className="lg:pl-64">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-8 pb-28 lg:pb-12">
          <div key={pathname} className="animate-fade-up">{children}</div>
        </div>
      </main>

      {/* Onglets du bas (mobile et tablette) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-ink-100 pb-safe">
        <div className="flex items-stretch justify-around max-w-xl mx-auto">
          {nav.filter(item => item.mobile !== false).map(item => {
            const active = isActive(pathname, item.href, root);
            return (
              <Link aria-current={active ? 'page' : undefined} key={item.href} href={item.href} className={'relative flex-1 flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors ' + (active ? 'text-ink-950 font-semibold' : 'text-ink-500')}>
                <span className={'absolute top-0 h-[3px] w-8 rounded-b-full transition-all ' + (active ? 'bg-ink-950' : 'bg-transparent')} />
                <span className="relative">
                  <Icon name={item.icon} size={22} strokeWidth={active ? 2.2 : 1.8} />
                  {!!item.badge && <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-gold-400 text-ink-950 text-[9px] font-bold flex items-center justify-center">{item.badge}</span>}
                </span>
                <span>{item.short || item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
