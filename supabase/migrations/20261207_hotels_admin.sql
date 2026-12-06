-- OUTAM Hôtels : suivi des hôtels clients par le super admin.
-- Liste des hôtels avec l'email du compte, le nombre de chambres et l'activité récente.
-- Réservé aux admins OUTAM (public.is_outam_admin()).

create or replace function public.admin_hotels()
returns table (
  id uuid, name text, slug text, city text, phone text, created_at timestamptz,
  plan text, trial_ends_at timestamptz, subscription_expires_at timestamptz, suspended boolean,
  owner_email text, rooms bigint, requests_30d bigint, last_request_at timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_outam_admin() then raise exception 'forbidden'; end if;
  return query
    select h.id, h.name, h.slug, h.city, h.phone, h.created_at,
      h.plan, h.trial_ends_at, h.subscription_expires_at, h.suspended,
      u.email::text,
      (select count(*) from public.hotel_rooms r where r.hotel_id = h.id and r.active),
      (select count(*) from public.hotel_requests q where q.hotel_id = h.id and q.created_at > now() - interval '30 days'),
      (select max(q.created_at) from public.hotel_requests q where q.hotel_id = h.id)
    from public.hotels h
    left join auth.users u on u.id = h.owner_id
    order by h.created_at desc;
end $$;

revoke all on function public.admin_hotels() from public, anon;
grant execute on function public.admin_hotels() to authenticated;
