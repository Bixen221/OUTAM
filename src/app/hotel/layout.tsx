import { Metadata } from 'next';
import { ReactNode } from 'react';
import HotelShell from '@/components/hotel/HotelShell';

// L'espace hôtel s'installe sur le téléphone du gérant comme une application (notifications appli fermée).
export const metadata: Metadata = {
  title: 'OUTAM Hôtels',
  manifest: '/hotel.webmanifest',
  icons: { apple: '/icons/hotel-apple-180.png' },
  appleWebApp: { capable: true, title: 'OUTAM Hôtel', statusBarStyle: 'black' },
};

export default function HotelLayout({ children }: { children: ReactNode }) {
  return <HotelShell>{children}</HotelShell>;
}
