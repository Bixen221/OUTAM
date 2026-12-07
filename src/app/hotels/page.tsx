import { Metadata } from 'next';
import HotelsLanding from '@/components/landing/HotelsLanding';

export const metadata: Metadata = {
  title: 'OUTAM Hôtels : les demandes de vos clients, sans téléphone qui sonne',
  description: 'Un QR code dans chaque chambre : demandes, room service, livret d’accueil et avis clients, suivis depuis un seul tableau de bord. Pour hôtels, auberges, résidences et campements au Sénégal. 1 mois d’essai gratuit.',
  openGraph: {
    title: 'OUTAM Hôtels : vos clients demandent, vous répondez',
    description: 'Un QR code par chambre, un tableau de bord pour la réception. Essentiel 25 000 FCFA / an, 1 mois gratuit.',
    locale: 'fr_SN', alternateLocale: ['en_GB'], type: 'website',
  },
};

export default function HotelsPage() {
  return <HotelsLanding />;
}
