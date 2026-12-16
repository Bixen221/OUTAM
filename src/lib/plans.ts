// Offre OUTAM restaurants (Babacar, 2026-12-16) : tout est gratuit pour tous les restaurants
// (plats, catégories et plats du jour illimités, sans essai ni date de fin), financé par la publicité.
// Abonnement : 5 000 FCFA / an pour retirer la publicité du menu (et, au choix, la mention OUTAM).
// En base : restaurants.plan = 'premium' + premium_expires_at (payé via Bictorys ou activé en admin).
// trial_ends_at n'est plus utilisé côté restaurant. OUTAM Hôtel garde ses propres abonnements.
// Supports QR en plus (chevalets, acryliques...) : commandés dans le tableau de bord (src/lib/supports.ts).
export const SUBSCRIPTION_PRICE = 5000;
export const SUBSCRIPTION_PRICE_LABEL = '5 000 F';
export const QR_KITS_OFFERED = 5;
export const SUBSCRIBE_WHATSAPP = '221766196090';

/** Abonnement « sans pub » en cours. */
export function isSubscribed(restaurant: any): boolean {
  return !!(restaurant?.plan === 'premium' && restaurant?.premium_expires_at && new Date(restaurant.premium_expires_at) > new Date());
}

export function subscribeLink(restaurant?: any): string {
  return 'https://wa.me/' + SUBSCRIBE_WHATSAPP + '?text=' + encodeURIComponent(
    "Bonjour, je souhaite l'abonnement Outam sans publicité (" + SUBSCRIPTION_PRICE_LABEL + ' / an)' +
    (restaurant?.name ? ' pour mon restaurant ' + restaurant.name + '. Slug : ' + (restaurant.slug || '') : '.'));
}
