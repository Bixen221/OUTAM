-- Prévenir le gérant de l'hôtel même quand le tableau de bord est fermé.
-- 1) Notifications push sur son téléphone (tableau de bord installé comme une application).
-- 2) Relance par email si une nouvelle demande n'est pas prise en charge après 20 minutes.

-- Relance email activée par défaut ; le gérant peut la couper dans Réglages.
alter table public.hotels add column if not exists alert_email boolean not null default true;

-- Horodatage des alertes envoyées au gérant, pour ne jamais envoyer deux fois.
alter table public.hotel_requests add column if not exists manager_push_sent_at timestamptz;
alter table public.hotel_requests add column if not exists manager_alert_sent_at timestamptz;

-- Les demandes déjà en base ne déclenchent aucune alerte.
update public.hotel_requests
  set manager_push_sent_at = coalesce(manager_push_sent_at, now()),
      manager_alert_sent_at = coalesce(manager_alert_sent_at, now())
  where manager_push_sent_at is null or manager_alert_sent_at is null;

create index if not exists hotel_requests_manager_alert_idx on public.hotel_requests (created_at)
  where status = 'envoyee' and manager_alert_sent_at is null;
create index if not exists hotel_requests_manager_push_idx on public.hotel_requests (created_at)
  where manager_push_sent_at is null;

-- Appareils du gérant abonnés aux notifications (téléphone, ordinateur de la réception…).
create table if not exists public.hotel_manager_push_subs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  lang text not null default 'fr' check (lang in ('fr', 'en')),
  endpoint text not null unique check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100)
);
create index if not exists hotel_manager_push_subs_hotel_idx on public.hotel_manager_push_subs (hotel_id);

-- Personne ne lit ni n'écrit la table directement : seulement les fonctions ci-dessous et le serveur.
alter table public.hotel_manager_push_subs enable row level security;

create or replace function public.manager_push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_lang text default 'fr')
returns boolean language plpgsql security definer set search_path = public as $$
declare v_hotel uuid;
begin
  select id into v_hotel from public.hotels where owner_id = auth.uid();
  if v_hotel is null or p_endpoint is null or p_p256dh is null or p_auth is null then return false; end if;
  insert into public.hotel_manager_push_subs (hotel_id, endpoint, p256dh, auth, lang)
    values (v_hotel, p_endpoint, p_p256dh, p_auth, case when p_lang = 'en' then 'en' else 'fr' end)
    on conflict (endpoint) do update set hotel_id = excluded.hotel_id, p256dh = excluded.p256dh,
      auth = excluded.auth, lang = excluded.lang, created_at = now();
  return true;
exception when check_violation then return false;
end $$;
revoke all on function public.manager_push_subscribe(text, text, text, text) from public;
grant execute on function public.manager_push_subscribe(text, text, text, text) to authenticated;

create or replace function public.manager_push_unsubscribe(p_endpoint text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.hotel_manager_push_subs s
    using public.hotels h
    where s.endpoint = p_endpoint and h.id = s.hotel_id and h.owner_id = auth.uid();
  return true;
end $$;
revoke all on function public.manager_push_unsubscribe(text) from public;
grant execute on function public.manager_push_unsubscribe(text) to authenticated;

-- Nombre d'appareils abonnés, affiché dans Réglages.
create or replace function public.manager_push_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.hotel_manager_push_subs s
    join public.hotels h on h.id = s.hotel_id where h.owner_id = auth.uid();
$$;
revoke all on function public.manager_push_count() from public;
grant execute on function public.manager_push_count() to authenticated;
