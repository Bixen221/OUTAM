'use client';
import Link from 'next/link';
import { ReactNode } from 'react';
import AppShell from '@/components/AppShell';
import Icon from '@/components/Icon';
import SpaceSwitch from '@/components/SpaceSwitch';
import { Avatar, PageSkeleton } from '@/components/ui';
import { DashboardProvider, useDashboard } from '@/lib/dashboard-context';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardProvider>
      <Shell>{children}</Shell>
    </DashboardProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { restaurant, loading, logout, isPremium, isTrial, dailySpecials, isAdmin } = useDashboard();

  const nav = [
    { href: '/dashboard', label: 'Accueil', icon: 'home' },
    { href: '/dashboard/menu', label: 'Mon menu', short: 'Menu', icon: 'utensils' },
    { href: '/dashboard/specials', label: 'Plats du jour', short: 'Du jour', icon: 'flame', badge: dailySpecials.length || undefined },
    { href: '/dashboard/analytics', label: 'Statistiques', short: 'Stats', icon: 'chart' },
    { href: '/dashboard/supports', label: 'Supports QR', icon: 'qr', mobile: false },
    { href: '/dashboard/settings', label: 'Profil', icon: 'user' },
  ];

  const menuHref = restaurant ? '/menu/' + restaurant.slug : '#';

  return (
    <AppShell
      root="/dashboard"
      nav={nav}
      identity={restaurant && (
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10">
          <Avatar src={restaurant.logo_url} name={restaurant.name} color={restaurant.theme_color || '#E0CD57'} size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{restaurant.name}</p>
            <p className="text-[11px] text-white/70 flex items-center gap-1">
              {isTrial ? <span className="text-gold-400">Essai gratuit</span> : isPremium ? <><Icon name="crown" size={11} className="text-gold-400" /> <span className="text-gold-400">Abonné</span></> : 'Plan gratuit'}
            </p>
          </div>
        </div>
      )}
      sidebarFooter={
        <div className="space-y-1">
          {isAdmin && (
            <Link href="/admin" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gold-400 hover:bg-white/5">
              <Icon name="shield" size={18} /> Super admin
            </Link>
          )}
          <SpaceSwitch to="hotel" label="Mon espace hôtel" />
          <Link href={menuHref} target="_blank" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/5">
            <Icon name="external" size={18} /> Voir mon menu
          </Link>
          <a href="https://wa.me/221766196090" target="_blank" rel="noreferrer" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/5">
            <Icon name="help" size={18} /> Besoin d&apos;aide ?
          </a>
          <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-red-300 hover:bg-white/5">
            <Icon name="logout" size={18} /> Se déconnecter
          </button>
        </div>
      }
      topActions={
        <>
          {isAdmin && <Link href="/admin" className="btn-icon !text-gold-700" aria-label="Super admin"><Icon name="shield" size={19} /></Link>}
          <Link href={menuHref} target="_blank" className="btn-icon" aria-label="Voir mon menu"><Icon name="external" size={19} /></Link>
          <button onClick={logout} className="btn-icon" aria-label="Se déconnecter"><Icon name="logout" size={19} /></button>
        </>
      }
    >
      {loading || !restaurant ? <PageSkeleton /> : children}
    </AppShell>
  );
}
