-- OUTAM : prix définitifs et photos des supports QR (Babacar, 2026-12-16).
-- À lancer seulement si 20261217_supports_qr.sql a déjà été lancé AVANT cette mise à jour
-- (sinon il n'y a rien à faire : le nouveau 20261217 contient déjà ces valeurs). Sans risque à relancer.
update public.support_models set price = 1000, image_url = '/supports/autocollant.jpg', provisional = false,
  description = 'Autocollant résistant à poser sur la table, le comptoir ou la vitrine.'
  where name = 'Autocollant QR';
update public.support_models set price = 2000, image_url = '/supports/chevalet.jpg', provisional = false,
  description = 'Chevalet posé debout sur la table, bien visible par vos clients.'
  where name = 'Chevalet de table';
update public.support_models set price = 4500, image_url = '/supports/acrylique.jpg', provisional = false,
  description = 'Support en plexiglas transparent, élégant et facile à nettoyer.'
  where name = 'Support acrylique';
