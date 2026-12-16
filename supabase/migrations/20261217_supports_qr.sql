-- OUTAM : commande de supports QR imprimés par les restaurants (autocollants, chevalets, supports acryliques).
-- 1) support_models : catalogue géré par les admins OUTAM (nom, photo, prix, actif).
-- 2) support_orders : commandes des restaurants, suivies par les admins (statuts).
-- Le prix et le total sont toujours recalculés par la base (fonction place_support_order),
-- jamais pris tels quels depuis le navigateur. Paiement en ligne (Bictorys) : plus tard.

create table if not exists public.support_models (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),          -- FCFA, par pièce
  image_url text,
  active boolean not null default true,              -- visible par les restaurants
  provisional boolean not null default false,        -- prix provisoire, pas encore fixé par OUTAM
  sort integer not null default 0
);

alter table public.support_models enable row level security;
drop policy if exists "supports: tout connecté lit les modèles" on public.support_models;
create policy "supports: tout connecté lit les modèles" on public.support_models for select to authenticated
  using (active or public.is_outam_admin());
drop policy if exists "supports: les admins gèrent les modèles" on public.support_models;
create policy "supports: les admins gèrent les modèles" on public.support_models for all to authenticated
  using (public.is_outam_admin()) with check (public.is_outam_admin());

-- Supports de départ (prix et photos fournis par Babacar le 2026-12-16), modifiables dans Admin > Supports.
insert into public.support_models (name, description, price, image_url, provisional, sort)
select * from (values
  ('Autocollant QR', 'Autocollant résistant à poser sur la table, le comptoir ou la vitrine.', 1000, '/supports/autocollant.jpg', false, 1),
  ('Chevalet de table', 'Chevalet posé debout sur la table, bien visible par vos clients.', 2000, '/supports/chevalet.jpg', false, 2),
  ('Support acrylique', 'Support en plexiglas transparent, élégant et facile à nettoyer.', 4500, '/supports/acrylique.jpg', false, 3)
) as v(name, description, price, image_url, provisional, sort)
where not exists (select 1 from public.support_models);

create table if not exists public.support_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  restaurant_id text not null,                       -- id du restaurant (texte, comme payments.target_id)
  user_id uuid not null,                             -- compte qui a commandé
  items jsonb not null,                              -- [{model_id, name, price, qty}] figé au moment de la commande
  total integer not null check (total >= 0),
  contact_name text not null,
  phone text not null,
  address text not null,
  note text not null default '',
  status text not null default 'nouvelle'
    check (status in ('nouvelle', 'confirmee', 'en_preparation', 'livree', 'annulee')),
  admin_note text not null default ''                -- message d'OUTAM visible par le restaurant
);
create index if not exists support_orders_resto_idx on public.support_orders (restaurant_id, created_at desc);
create index if not exists support_orders_status_idx on public.support_orders (status, created_at desc);

alter table public.support_orders enable row level security;
drop policy if exists "supports: le restaurant et les admins lisent" on public.support_orders;
create policy "supports: le restaurant et les admins lisent" on public.support_orders for select to authenticated
  using (user_id = auth.uid() or public.is_outam_admin());
drop policy if exists "supports: les admins modifient" on public.support_orders;
create policy "supports: les admins modifient" on public.support_orders for update to authenticated
  using (public.is_outam_admin()) with check (public.is_outam_admin());
-- Pas d'insert direct : les restaurants passent par place_support_order.

-- Passe une commande pour le restaurant du compte connecté.
-- p_items : [{"model_id": "...", "qty": 3}, ...]
create or replace function public.place_support_order(
  p_items jsonb, p_contact_name text, p_phone text, p_address text, p_note text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; it jsonb; m public.support_models; q integer; lines jsonb := '[]'::jsonb; tot integer := 0; new_id uuid;
begin
  select id into r from public.restaurants where owner_id = auth.uid() limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_restaurant'); end if;
  if coalesce(trim(p_contact_name), '') = '' or coalesce(trim(p_phone), '') = '' or coalesce(trim(p_address), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'missing_contact');
  end if;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    q := least(greatest(coalesce((it->>'qty')::integer, 0), 0), 500);
    if q = 0 then continue; end if;
    select * into m from public.support_models where id = (it->>'model_id')::uuid and active;
    if not found then return jsonb_build_object('ok', false, 'error', 'model_unavailable'); end if;
    lines := lines || jsonb_build_object('model_id', m.id, 'name', m.name, 'price', m.price, 'qty', q, 'image_url', m.image_url);
    tot := tot + m.price * q;
  end loop;
  if jsonb_array_length(lines) = 0 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;

  insert into public.support_orders (restaurant_id, user_id, items, total, contact_name, phone, address, note)
  values (r.id::text, auth.uid(), lines, tot, trim(p_contact_name), trim(p_phone), trim(p_address), left(coalesce(trim(p_note), ''), 500))
  returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id, 'total', tot);
end $$;
revoke all on function public.place_support_order(jsonb, text, text, text, text) from public, anon;
grant execute on function public.place_support_order(jsonb, text, text, text, text) to authenticated;

-- Le restaurant peut annuler sa commande tant qu'OUTAM ne l'a pas confirmée.
create or replace function public.cancel_support_order(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update public.support_orders set status = 'annulee', updated_at = now()
  where id = p_id and user_id = auth.uid() and status = 'nouvelle';
  if not found then return jsonb_build_object('ok', false, 'error', 'not_cancellable'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.cancel_support_order(uuid) from public, anon;
grant execute on function public.cancel_support_order(uuid) to authenticated;
