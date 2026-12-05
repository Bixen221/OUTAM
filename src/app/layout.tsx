import './globals.css';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Outam — Menus digitaux pour restaurants au Sénégal',
  description: 'Le menu digital de votre restaurant au Sénégal : QR code, mobile-first. Gratuit pour vos plats du jour, menu complet à 5 000 F / an avec 5 kits QR offerts.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen">
        {children}
      </body>
    </html>
  );
}
