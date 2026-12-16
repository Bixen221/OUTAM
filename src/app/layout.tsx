import './globals.css';
import { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'OUTAM : le menu digital des restaurants au Sénégal',
  description: 'Un QR code sur la table, votre menu sur le téléphone de chaque client. Prix, plat du jour, promos : changez tout en quelques secondes. 1 an d’essai gratuit, puis gratuit ou 5 000 F / an avec 5 autocollants QR offerts.',
  openGraph: { title: 'OUTAM : votre menu sur le téléphone de chaque client', description: 'Le menu digital des restaurants au Sénégal. 1 an d’essai gratuit.', locale: 'fr_SN', type: 'website' },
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
