import './globals.css';
import { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'OUTAM : le menu digital des restaurants au Sénégal',
  description: 'Un QR code sur la table, votre menu sur le téléphone de chaque client. Prix, plat du jour, promos : changez tout en quelques secondes. Gratuit pour tous les restaurants, sans limite, et sans pub la première année.',
  openGraph: { title: 'OUTAM : votre menu sur le téléphone de chaque client', description: 'Le menu digital des restaurants au Sénégal. Gratuit, sans limite.', locale: 'fr_SN', type: 'website' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0A0A0A' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen">
        {children}
      </body>
    </html>
  );
}
