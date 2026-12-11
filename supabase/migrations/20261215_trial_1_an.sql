-- OUTAM : la période d'essai gratuite dure 1 an partout (hôtels et restaurants).
-- À lancer une fois dans Supabase (SQL Editor). Sans danger si on le relance.

-- ============ HÔTELS ============
-- Nouveaux hôtels : 1 an d'essai au lieu de 30 jours.
alter table public.hotels alter column trial_ends_at set default (now() + interval '1 year');

-- La règle de création acceptait au plus 31 jours d'essai : on passe à 1 an.
drop policy if exists "hotel: création par le responsable" on public.hotels;
create policy "hotel: création par le responsable" on public.hotels for insert to authenticated
  with check (owner_id = auth.uid() and suspended = false and subscription_expires_at is null
    and plan = 'essentiel' and trial_ends_at <= now() + interval '366 days');

-- Hôtels déjà inscrits et pas encore abonnés : essai prolongé jusqu'à 1 an après leur inscription.
-- (Supprimez ces 3 lignes si vous ne voulez pas prolonger les comptes existants.)
update public.hotels
  set trial_ends_at = greatest(trial_ends_at, created_at + interval '1 year')
  where subscription_expires_at is null;

-- ============ RESTAURANTS ============
-- Nouvelle colonne : fin de l'essai gratuit (toutes les options de l'abonnement pendant 1 an).
alter table public.restaurants add column if not exists trial_ends_at timestamptz;
alter table public.restaurants alter column trial_ends_at set default (now() + interval '1 year');

-- Restaurants déjà inscrits et pas abonnés : essai jusqu'à 1 an après leur inscription.
-- (Supprimez ces 4 lignes si vous ne voulez pas d'essai pour les comptes existants.)
update public.restaurants
  set trial_ends_at = created_at + interval '1 year'
  where trial_ends_at is null
    and not (plan = 'premium' and coalesce(premium_expires_at > now(), false));

-- À l'inscription, le restaurant ne choisit pas lui-même la fin de son essai.
create or replace function public.restaurants_trial_on_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_outam_admin() then
    new.trial_ends_at := now() + interval '1 year';
  end if;
  return new;
end $$;
drop trigger if exists restaurants_trial_on_insert on public.restaurants;
create trigger restaurants_trial_on_insert before insert on public.restaurants
  for each row execute function public.restaurants_trial_on_insert();

-- Garde restaurants : le restaurant ne change pas lui-même son abonnement ni son essai.
create or replace function public.restaurants_plan_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_outam_admin() and coalesce(current_setting('outam.payment', true), '') <> 'on' then
    new.plan := old.plan;
    new.premium_expires_at := old.premium_expires_at;
    new.trial_ends_at := old.trial_ends_at;
  end if;
  return new;
end $$;

-- ============ PAIEMENT PENDANT L'ESSAI ============
-- Payer pendant l'essai ne fait rien perdre : l'année payée commence à la fin de l'essai.
create or replace function public.apply_payment(p_id uuid, p_event jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments; cur timestamptz; trial timestamptz; new_end timestamptz;
begin
  select * into p from public.payments where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if p.status = 'succes' then return jsonb_build_object('ok', true, 'already', true, 'period_end', p.period_end); end if;

  perform set_config('outam.payment', 'on', true);

  if p.kind = 'restaurant' then
    select premium_expires_at, trial_ends_at into cur, trial from public.restaurants where id::text = p.target_id for update;
    new_end := greatest(coalesce(cur, now()), coalesce(trial, now()), now()) + interval '1 year';
    update public.restaurants set plan = 'premium', premium_expires_at = new_end where id::text = p.target_id;
  else
    select subscription_expires_at, trial_ends_at into cur, trial from public.hotels where id::text = p.target_id for update;
    new_end := greatest(coalesce(cur, now()), coalesce(trial, now()), now()) + interval '1 year';
    update public.hotels set plan = p.plan, subscription_expires_at = new_end, suspended = false where id::text = p.target_id;
  end if;

  update public.payments set status = 'succes', paid_at = now(), period_end = new_end,
    last_event = coalesce(p_event, last_event), updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'period_end', new_end);
end $$;
revoke all on function public.apply_payment(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_payment(uuid, jsonb) to service_role;
