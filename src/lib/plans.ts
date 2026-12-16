// Offre OUTAM restaurants : une seule source pour les prix et les limites.
// Gratuit : menu complet (plats et catégories illimités), mais 2 plats du jour maximum.
// Abonnement : 5 000 FCFA / an + 5 autocollants QR offerts, plats du jour illimités.
// Supports en plus (chevalets, acryliques...) : commandés dans le tableau de bord (src/lib/supports.ts).
// Essai : 1 an avec toutes les options de l'abonnement (sans les autocollants QR), restaurants comme hôtels.
// La date de fin est posée par la base (restaurants.trial_ends_at, hotels.trial_ends_at).
export const SUBSCRIPTION_PRICE = 5000;
export const SUBSCRIPTION_PRICE_LABEL = '5 000 F';
export const QR_KITS_OFFERED = 5;
export const UNLIMITED = 99999;
export const FREE_LIMITS = { categories: UNLIMITED, dishes: UNLIMITED, specials: 2 };
export const SUBSCRIBE_WHATSAPP = '221766196090';

export function isSubscribed(restaurant: any): boolean {
  return !!(restaurant?.plan === 'premium' && restaurant?.premium_expires_at && new Date(restaurant.premium_expires_at) > new Date());
}

/** Essai gratuit en cours (et pas encore abonné). */
export function inTrial(restaurant: any): boolean {
  return !isSubscribed(restaurant) && !!restaurant?.trial_ends_at && new Date(restaurant.trial_ends_at) > new Date();
}

/** Toutes les options de l'abonnement : abonné ou en essai. */
export function hasFullAccess(restaurant: any): boolean {
  return isSubscribed(restaurant) || inTrial(restaurant);
}

export function subscribeLink(restaurant?: any): string {
  return 'https://wa.me/' + SUBSCRIBE_WHATSAPP + '?text=' + encodeURIComponent(
    "Bonjour, je souhaite souscrire à l'abonnement Outam (" + SUBSCRIPTION_PRICE_LABEL + ' / an + ' + QR_KITS_OFFERED + ' autocollants QR offerts)' +
    (restaurant?.name ? ' pour mon restaurant ' + restaurant.name + '. Slug : ' + (restaurant.slug || '') : '.'));
}
