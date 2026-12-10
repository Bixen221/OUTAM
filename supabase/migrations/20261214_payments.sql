-- OUTAM : paiement en ligne des abonnements via Bictorys (Wave, Orange Money, carte).
-- Chaque tentative de paiement crée une ligne. Seul le serveur (clé service_role) écrit ici :
-- la route /api/pay/checkout crée la ligne, le webhook Bictorys la confirme.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('restaurant', 'hotel')),
  target_id text not null,                 -- id du restaurant ou de l'hôtel
  payer_id uuid not null,                  -- compte qui a lancé le paiement
  plan text not null,                      -- 'abonnement' (restaurant), 'essentiel' ou 'standard' (hôtel)
  amount integer not null check (amount > 0),
  currency text not null default 'XOF',
  mode text not null default 'test' check (mode in ('test', 'live')),
  status text not null default 'initie' check (status in ('initie', 'succes', 'echoue', 'expire')),
  provider_charge_id text,
  paid_at timestamptz,
  period_end timestamptz,                  -- nouvelle date de fin d'abonnement après paiement
  last_event jsonb,                        -- dernier contenu reçu de Bictorys (pour contrôle)
  updated_at timestamptz not null default now()
);
create index if not exists payments_target_idx on public.payments (kind, target_id, created_at desc);
create index if not exists payments_charge_idx on public.payments (provider_charge_id);

alter table public.payments enable row level security;
drop policy if exists "paiements: le payeur et les admins lisent" on public.payments;
create policy "paiements: le payeur et les admins lisent" on public.payments for select to authenticated
  using (payer_id = auth.uid() or public.is_outam_admin());
-- Pas de policy insert/update/delete : seul le service_role écrit.

-- Applique un paiement réussi : idempotent (un 2e webhook ne prolonge pas deux fois).
-- Prolonge d'un an à partir de la fin actuelle si l'abonnement est encore actif, sinon à partir d'aujourd'hui.
create or replace function public.apply_payment(p_id uuid, p_event jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments; cur timestamptz; new_end timestamptz;
begin
  select * into p from public.payments where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if p.status = 'succes' then return jsonb_build_object('ok', true, 'already', true, 'period_end', p.period_end); end if;

  -- Laisse passer les gardes « le client ne change pas son abonnement lui-même » pour cette transaction.
  perform set_config('outam.payment', 'on', true);

  if p.kind = 'restaurant' then
    select premium_expires_at into cur from public.restaurants where id::text = p.target_id for update;
    new_end := greatest(coalesce(cur, now()), now()) + interval '1 year';
    update public.restaurants set plan = 'premium', premium_expires_at = new_end where id::text = p.target_id;
  else
    select subscription_expires_at into cur from public.hotels where id::text = p.target_id for update;
    new_end := greatest(coalesce(cur, now()), now()) + interval '1 year';
    update public.hotels set plan = p.plan, subscription_expires_at = new_end, suspended = false where id::text = p.target_id;
  end if;

  update public.payments set status = 'succes', paid_at = now(), period_end = new_end,
    last_event = coalesce(p_event, last_event), updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'period_end', new_end);
end $$;
revoke all on function public.apply_payment(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_payment(uuid, jsonb) to service_role;

-- Garde hôtels : le responsable ne change pas lui-même son abonnement (sauf admin ou paiement confirmé).
create or replace function public.hotels_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_outam_admin() and coalesce(current_setting('outam.payment', true), '') <> 'on' then
    new.plan := old.plan;
    new.trial_ends_at := old.trial_ends_at;
    new.subscription_expires_at := old.subscription_expires_at;
    new.suspended := old.suspended;
    new.owner_id := old.owner_id;
  end if;
  return new;
end $$;

-- Garde restaurants : même règle pour l'abonnement (plan, premium_expires_at).
create or replace function public.restaurants_plan_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_outam_admin() and coalesce(current_setting('outam.payment', true), '') <> 'on' then
    new.plan := old.plan;
    new.premium_expires_at := old.premium_expires_at;
  end if;
  return new;
end $$;
drop trigger if exists restaurants_plan_guard on public.restaurants;
create trigger restaurants_plan_guard before update on public.restaurants
  for each row execute function public.restaurants_plan_guard();
