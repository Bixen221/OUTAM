'use client';
import Link from 'next/link';
import { ReactNode } from 'react';
import AppShell from '@/components/AppShell';
import Icon from '@/components/Icon';
import { PageSkeleton } from '@/components/ui';
import { AdminProvider, useAdmin } from '@/lib/admin-context';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      <Shell>{children}</Shell>
    </AdminProvider>
  );
}

const NAV = [
  { href: '/admin', label: 'Restaurants', short: 'Restos', icon: 'store' },
  { href: '/admin/analytics', label: 'Analytics', short: 'Stats', icon: 'chart' },
  { href: '/admin/catalog', label: 'Catalogue', icon: 'book' },
  { href: '/admin/ads', label: 'Publicités', short: 'Pubs', icon: 'megaphone' },
  { href: '/admin/hotels', label: 'Hôtels', icon: 'bed' },
  { href: '/admin/paiements', label: 'Paiements', short: 'Payés', icon: 'crown' },
  { href: '/admin/supports', label: 'Supports QR', short: 'Supports', icon: 'qr' },
];

function Shell({ children }: { children: ReactNode }) {
  const { ready, logout } = useAdmin();
  return (
    <AppShell
      root="/admin"
      nav={NAV}
      tag={<span className="badge bg-red-700 text-white !text-[9px] tracking-wider ml-1">ADMIN</span>}
      sidebarFooter={
        <div className="space-y-1">
          <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/5"><Icon name="home" size={18} /> Mon restaurant</Link>
          <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-red-300 hover:bg-white/5"><Icon name="logout" size={18} /> Se déconnecter</button>
        </div>
      }
      topActions={
        <>
          <Link href="/dashboard" className="btn-icon" aria-label="Mon restaurant"><Icon name="home" size={19} /></Link>
          <button onClick={logout} className="btn-icon" aria-label="Se déconnecter"><Icon name="logout" size={19} /></button>
        </>
      }
    >
      {ready ? children : <PageSkeleton />}
    </AppShell>
  );
}
