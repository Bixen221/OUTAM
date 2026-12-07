-- Notifications navigateur pour les clients d'hôtel.
-- Un abonnement push par navigateur, rattaché à l'identifiant d'appareil du client.
create table if not exists public.hotel_push_subs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  device_token uuid not null,
  endpoint text not null unique check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100)
);
create index if not exists hotel_push_subs_device_idx on public.hotel_push_subs (device_token);

-- Personne ne lit ni n'écrit la table directement : seulement la fonction ci-dessous et le serveur.
alter table public.hotel_push_subs enable row level security;

create or replace function public.guest_push_subscribe(p_device uuid, p_endpoint text, p_p256dh text, p_auth text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_device is null or p_endpoint is null or p_p256dh is null or p_auth is null then return false; end if;
  -- Le téléphone doit avoir au moins une demande dans un hôtel.
  if not exists (select 1 from public.hotel_requests where device_token = p_device) then return false; end if;
  insert into public.hotel_push_subs (device_token, endpoint, p256dh, auth)
    values (p_device, p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set device_token = excluded.device_token, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- Abonnements de plus de 30 jours : nettoyés (l'identifiant d'appareil expire aussi).
  delete from public.hotel_push_subs where created_at < now() - interval '30 days';
  return true;
exception when check_violation then return false;
end $$;
revoke all on function public.guest_push_subscribe(uuid, text, text, text) from public;
grant execute on function public.guest_push_subscribe(uuid, text, text, text) to anon, authenticated;
