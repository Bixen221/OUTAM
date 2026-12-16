// Supports QR imprimés (autocollants, chevalets, supports acryliques) commandés par les restaurants.
// Catalogue : table support_models (géré dans Admin > Supports). Commandes : table support_orders.

export const SUPPORT_STATUS: Record<string, { label: string; cls: string; help: string }> = {
  nouvelle: { label: 'Envoyée', cls: 'bg-gold-100 text-gold-700', help: 'OUTAM a bien reçu votre commande et vous appelle pour la confirmer.' },
  confirmee: { label: 'Confirmée', cls: 'bg-sky-50 text-sky-700', help: 'Commande confirmée. Vos supports vont être imprimés.' },
  en_preparation: { label: 'En préparation', cls: 'bg-violet-50 text-violet-700', help: 'Vos supports sont en cours d’impression.' },
  livree: { label: 'Livrée', cls: 'bg-emerald-50 text-emerald-700', help: 'Vos supports ont été livrés.' },
  annulee: { label: 'Annulée', cls: 'bg-ink-100 text-ink-600', help: 'Cette commande a été annulée.' },
};

/** Étapes affichées au restaurant, dans l'ordre. */
export const SUPPORT_STEPS = ['nouvelle', 'confirmee', 'en_preparation', 'livree'] as const;

export const fcfa = (n: number) => Number(n || 0).toLocaleString('fr-FR') + ' F';

export function itemsSummary(items: any[]): string {
  return (items || []).map(it => it.qty + ' ' + it.name).join(', ');
}

export function supportCount(items: any[]): number {
  return (items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
}
