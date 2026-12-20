'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { initHotelApp } from '@/lib/manager-push';
import AppShell from '@/components/AppShell';
import Icon from '@/components/Icon';
import SpaceSwitch from '@/components/SpaceSwitch';
import FlagSwitch from '@/components/FlagSwitch';
import { Avatar, PageSkeleton } from '@/components/ui';
import { HotelProvider, useHotel } from '@/lib/hotel-context';
import ManagerSetupGate from '@/components/hotel/ManagerSetupGate';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_LABEL, SUPPORT_WHATSAPP_URL } from '@/lib/contact';

export default function HotelShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Application installable + notifications : actif dès la page de connexion.
  useEffect(() => { initHotelApp(); }, []);
  // L'inscription et la connexion se font avant d'avoir un hôtel : pas de coquille ni de chargement
  if (pathname?.startsWith('/hotel/inscription') || pathname?.startsWith('/hotel/connexion')) return <>{children}</>;
  return (
    <HotelProvider>
      <Shell>{children}</Shell>
    </HotelProvider>
  );
}

function LangSwitch() {
  const { lang, setLang } = useHotel();
  return <FlagSwitch lang={lang} onChange={setLang} light />;
}

function Shell({ children }: { children: ReactNode }) {
  const { hotel, loading, logout, L, pending, open } = useHotel();

  const nav = [
    { href: '/hotel', label: L('Demandes', 'Requests'), icon: 'message', badge: pending || undefined },
    { href: '/hotel/chambres', label: L('Chambres et QR', 'Rooms and QR'), short: L('Chambres', 'Rooms'), icon: 'bed' },
    { href: '/hotel/carte', label: L('Carte et services', 'Menu and services'), short: L('Carte', 'Menu'), icon: 'utensils' },
    { href: '/hotel/livret', label: L("Livret d'accueil", 'Welcome guide'), short: L('Livret', 'Guide'), icon: 'book' },
    { href: '/hotel/stats', label: L('Statistiques et avis', 'Stats and reviews'), short: L('Stats', 'Stats'), icon: 'chart' },
  ];

  const guestHref = hotel ? '/h/' + hotel.slug : '#';

  return (
    <AppShell
      root="/hotel"
      nav={nav}
      tag={<span className="badge bg-gold-400 text-ink-950 !text-[9px] tracking-wider ml-1">{L('HÔTELS', 'HOTELS')}</span>}
      identity={hotel && (
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10">
          <Avatar src={hotel.logo_url} name={hotel.name} color="#E0CD57" size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{hotel.name}</p>
            <p className={'text-[11px] ' + (open ? 'text-white/70' : 'text-red-300')}>{open ? (hotel.subscription_expires_at ? L('Abonné', 'Subscribed') : L("Période d'essai", 'Free trial')) : L('Service suspendu', 'Service suspended')}</p>
          </div>
        </div>
      )}
      sidebarFooter={
        <div className="space-y-1">
          <Link href="/hotel/reglages" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/5"><Icon name="user" size={18} /> {L('Réglages et compte', 'Settings and account')}</Link>
          <SpaceSwitch to="restaurant" label={L('Mon espace restaurant', 'My restaurant space')} />
          <Link href={guestHref} target="_blank" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/5"><Icon name="external" size={18} /> {L('Voir la page client', 'View guest page')}</Link>
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/5"><Icon name="help" size={18} /> {L("Besoin d'aide ?", 'Need help?')}</a>
          <LangSwitchRow />
          <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-red-300 hover:bg-white/5"><Icon name="logout" size={18} /> {L('Se déconnecter', 'Log out')}</button>
        </div>
      }
      topActions={
        <>
          <LangSwitch />
          <Link href="/hotel/reglages" className="btn-icon" aria-label={L('Réglages', 'Settings')}><Icon name="user" size={19} /></Link>
          <Link href={guestHref} target="_blank" className="btn-icon" aria-label={L('Voir la page client', 'View guest page')}><Icon name="external" size={19} /></Link>
        </>
      }
    >
      {loading || !hotel ? <PageSkeleton /> : (
        <>
          {!open && (
            <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800">
              {L("Votre période d'essai est terminée : vos clients ne peuvent plus envoyer de demandes. Contactez OUTAM pour activer votre abonnement.",
                 'Your free trial has ended: guests can no longer send requests. Contact OUTAM to activate your subscription.')}
              {' '}<a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">WhatsApp {SUPPORT_WHATSAPP_LABEL}</a>
              {' · '}<a href={'mailto:' + SUPPORT_EMAIL} className="font-semibold underline underline-offset-2">{SUPPORT_EMAIL}</a>
            </div>
          )}
          {children}
          {/* Installation et notifications obligatoires avant d'utiliser le tableau de bord. */}
          <ManagerSetupGate />
        </>
      )}
    </AppShell>
  );
}

function LangSwitchRow() {
  const { lang, setLang, L } = useHotel();
  return (
    <div className="flex items-center gap-3 px-3 py-2 text-sm text-white/70">
      <Icon name="globe" size={18} /> <span className="flex-1">{L('Langue', 'Language')}</span>
      <FlagSwitch lang={lang} onChange={setLang} />
    </div>
  );
}
