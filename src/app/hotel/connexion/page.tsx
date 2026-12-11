import SpaceLogin from '@/components/SpaceLogin';

export const metadata = { title: 'Connexion hôtel · OUTAM Hôtels' };

/** Connexion OUTAM Hôtels (FR/EN). */
export default function HotelLoginPage() {
  return <SpaceLogin space="hotel" />;
}
