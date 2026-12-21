// Offre OUTAM restaurants (Babacar, 2026-12-16) : tout est gratuit pour tous les restaurants
// (plats, catégories et plats du jour illimités, sans essai ni date de fin), financé par la publicité.
// Abonnement : 5 000 FCFA / an pour retirer la publicité du menu (et, au choix, la mention OUTAM).
// En base : restaurants.plan = 'premium' + premium_expires_at (payé via Bictorys ou activé en admin).
// trial_ends_at n'est plus utilisé côté restaurant. OUTAM Hôtel garde ses propres abonnements.
// Supports QR en plus (chevalets, acryliques...) : commandés dans le tableau de bord (src/lib/supports.ts).
export const SUBSCRIPTION_PRICE = 5000;
export const SUBSCRIPTION_PRICE_LABEL = '5 000 F';
export const QR_KITS_OFFERED = 5;
import { SUPPORT_WHATSAPP } from '@/lib/contact';
export const SUBSCRIBE_WHATSAPP = SUPPORT_WHATSAPP;

/** Abonnement « sans pub » en cours. */
export function isSubscribed(restaurant: any): boolean {
  return !!(restaurant?.plan === 'premium' && restaurant?.premium_expires_at && new Date(restaurant.premium_expires_at) > new Date());
}

// Première année (Babacar, 2026-12-18) : ni pub sur le menu, ni offre d'abonnement dans le tableau de bord.
// Début de la pub : restaurants.ads_start_at (fixé à l'inscription, modifiable par le super admin).
// Sans cette colonne (SQL pas encore lancé) : date de création du compte + 12 mois.
export const DEFAULT_ADS_FREE_MONTHS = 12;

export function adsStartDate(restaurant: any): Date | null {
  if (restaurant?.ads_start_at) return new Date(restaurant.ads_start_at);
  if (!restaurant?.created_at) return null;
  const d = new Date(restaurant.created_at);
  d.setMonth(d.getMonth() + DEFAULT_ADS_FREE_MONTHS);
  return d;
}

/** La pub s'affiche sur le menu : période offerte terminée et pas d'abonnement en cours. */
export function adsActive(restaurant: any): boolean {
  if (!restaurant || isSubscribed(restaurant)) return false;
  const start = adsStartDate(restaurant);
  return !!start && start <= new Date();
}

/** L'offre d'abonnement est visible dans le tableau de bord (dès que la pub a commencé, ou si déjà abonné). */
export function subscriptionVisible(restaurant: any): boolean {
  return isSubscribed(restaurant) || adsActive(restaurant);
}

export function subscribeLink(restaurant?: any): string {
  return 'https://wa.me/' + SUBSCRIBE_WHATSAPP + '?text=' + encodeURIComponent(
    "Bonjour, je souhaite l'abonnement Outam sans publicité (" + SUBSCRIPTION_PRICE_LABEL + ' / an)' +
    (restaurant?.name ? ' pour mon restaurant ' + restaurant.name + '. Slug : ' + (restaurant.slug || '') : '.'));
}
