-- OUTAM Restaurant (Babacar, 2026-12-18) : la 1re année après la création du compte,
-- pas de pub sur le menu et pas d'offre d'abonnement dans le tableau de bord.
-- La durée (en mois) et la date de début de la pub de chaque restaurant se règlent dans le super admin.
-- À lancer une fois dans Supabase (SQL Editor). Sans danger si on le relance.

-- 1. Réglage de la plateforme : durée sans pub pour les nouveaux comptes (12 mois par défaut).
create table if not exists public.platform_settings (
  id boolean primary key default true check (id),
  ads_free_months integer not null default 12 check (ads_free_months between 0 and 120),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (true) on conflict (id) do nothing;

alter table public.platform_settings enable row level security;
drop policy if exists platform_settings_admin_read on public.platform_settings;
create policy platform_settings_admin_read on public.platform_settings for select using (public.is_outam_admin());
drop policy if exists platform_settings_admin_write on public.platform_settings;
create policy platform_settings_admin_write on public.platform_settings for update using (public.is_outam_admin()) with check (public.is_outam_admin());

-- 2. Date de début de la pub pour chaque restaurant. Comptes existants : création + 12 mois.
alter table public.restaurants add column if not exists ads_start_at timestamptz;
update public.restaurants set ads_start_at = created_at + interval '12 months' where ads_start_at is null;

-- 3. Nouveaux restaurants : date fixée automatiquement à l'inscription.
create or replace function public.restaurants_ads_start_on_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare m integer;
begin
  select ads_free_months into m from public.platform_settings where id;
  new.ads_start_at := coalesce(new.created_at, now()) + make_interval(months => coalesce(m, 12));
  return new;
end $$;
drop trigger if exists restaurants_ads_start_on_insert on public.restaurants;
create trigger restaurants_ads_start_on_insert before insert on public.restaurants
  for each row execute function public.restaurants_ads_start_on_insert();

-- 4. Garde : le restaurant ne change lui-même ni son abonnement, ni son essai, ni la date de début de la pub.
create or replace function public.restaurants_plan_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_outam_admin() and coalesce(current_setting('outam.payment', true), '') <> 'on' then
    new.plan := old.plan;
    new.premium_expires_at := old.premium_expires_at;
    new.trial_ends_at := old.trial_ends_at;
    new.ads_start_at := old.ads_start_at;
  end if;
  return new;
end $$;

-- 5. Super admin : changer la durée, et au besoin l'appliquer à tous les restaurants existants
--    (date de création + nouvelle durée).
create or replace function public.admin_set_ads_free_months(p_months integer, p_apply_all boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n integer := 0;
begin
  if not public.is_outam_admin() then raise exception 'not_admin'; end if;
  if p_months is null or p_months < 0 or p_months > 120 then raise exception 'bad_months'; end if;
  update public.platform_settings set ads_free_months = p_months, updated_at = now() where id;
  if p_apply_all then
    update public.restaurants set ads_start_at = created_at + make_interval(months => p_months);
    get diagnostics n = row_count;
  end if;
  return jsonb_build_object('ok', true, 'months', p_months, 'updated', n);
end $$;
revoke all on function public.admin_set_ads_free_months(integer, boolean) from public, anon;
grant execute on function public.admin_set_ads_free_months(integer, boolean) to authenticated;
