// Offre OUTAM restaurants : une seule source pour les prix et les limites.
// Gratuit : 2 plats du jour par jour, pas de menu complet.
// Abonnement : 5 000 FCFA / an + 5 kits QR code offerts, tout illimité.
export const SUBSCRIPTION_PRICE = 5000;
export const SUBSCRIPTION_PRICE_LABEL = '5 000 F';
export const QR_KITS_OFFERED = 5;
export const FREE_LIMITS = { categories: 0, dishes: 0, specials: 2 };
export const UNLIMITED = 99999;
export const SUBSCRIBE_WHATSAPP = '221766196090';

export function isSubscribed(restaurant: any): boolean {
  return !!(restaurant?.plan === 'premium' && restaurant?.premium_expires_at && new Date(restaurant.premium_expires_at) > new Date());
}

export function subscribeLink(restaurant?: any): string {
  return 'https://wa.me/' + SUBSCRIBE_WHATSAPP + '?text=' + encodeURIComponent(
    "Bonjour, je souhaite souscrire à l'abonnement Outam (" + SUBSCRIPTION_PRICE_LABEL + ' / an + ' + QR_KITS_OFFERED + ' kits QR code offerts)' +
    (restaurant?.name ? ' pour mon restaurant ' + restaurant.name + '. Slug : ' + (restaurant.slug || '') : '.'));
}
