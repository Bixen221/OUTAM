-- OUTAM Restaurant (Babacar, 2026-12-16) : tout est gratuit pour tous les restaurants, financé par la pub.
-- Plus d'essai gratuit côté restaurant. L'abonnement (5 000 F / an) sert seulement à retirer la pub.
-- À lancer une fois dans Supabase (SQL Editor). Sans danger si on le relance. Les hôtels ne changent pas.

-- 1. Plus d'essai pour les nouveaux restaurants.
drop trigger if exists restaurants_trial_on_insert on public.restaurants;
drop function if exists public.restaurants_trial_on_insert();
alter table public.restaurants alter column trial_ends_at drop default;

-- 2. Essais en cours effacés : sinon un restaurant qui paie pendant son essai verrait
--    son année sans pub commencer seulement à la fin de l'essai.
update public.restaurants set trial_ends_at = null where trial_ends_at is not null;
