-- Améliorations de l'espace gérant (demandées par Babacar le 2026-12-07) :
-- 1) nouvelles cartes « Nourriture » et « Boissons » (choix proposés et/ou demande libre du client) ;
-- 2) logo de l'hôtel (stockage des images) ;
-- 3) chaque ligne de demande garde sa carte d'origine, pour les filtres du tableau de bord.

-- 1) Nouvelles cartes
alter table public.hotel_items drop constraint if exists hotel_items_kind_check;
alter table public.hotel_items add constraint hotel_items_kind_check
  check (kind in ('request', 'meal', 'drink', 'food', 'service'));

-- Demande libre activée ou non par l'hôtel, carte par carte (« Nourriture », « Boissons »).
alter table public.hotels add column if not exists free_kinds text[] not null default '{}';
alter table public.hotels drop constraint if exists hotels_free_kinds_check;
alter table public.hotels add constraint hotels_free_kinds_check check (free_kinds <@ array['meal', 'drink']::text[]);

create or replace function public.guest_hotel(p_slug text, p_room_token uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare h public.hotels; r public.hotel_rooms;
begin
  select * into h from public.hotels where slug = p_slug;
  if not found then return null; end if;
  if p_room_token is not null then
    select * into r from public.hotel_rooms where qr_token = p_room_token and hotel_id = h.id and active;
    if not found then return jsonb_build_object('error', 'room_not_found'); end if;
  end if;
  return jsonb_build_object(
    'hotel', jsonb_build_object('name', h.name, 'slug', h.slug, 'city', h.city, 'address', h.address,
      'phone', h.phone, 'logo_url', h.logo_url, 'lang', h.lang, 'guide', h.guide, 'open', public.hotel_is_open(h),
      'free_kinds', to_jsonb(h.free_kinds)),
    'room', case when r.id is null then null else jsonb_build_object('number', r.number, 'label', r.label) end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'name', i.name, 'name_en', i.name_en,
        'description', i.description, 'description_en', i.description_en, 'category', i.category,
        'price', i.price, 'needs_consent', i.needs_consent) order by i.kind, i.sort_order, i.name)
      from public.hotel_items i where i.hotel_id = h.id and i.active), '[]'::jsonb)
  );
end $$;
revoke all on function public.guest_hotel(text, uuid) from public;
grant execute on function public.guest_hotel(text, uuid) to anon, authenticated;

-- Envoi d'une demande ou d'une commande (même signature qu'avant).
-- p_lines : [{ "item_id": "...", "qty": 1 }] ou, pour une demande libre, [{ "free": "meal" | "drink" }]
-- (le texte du client est alors obligatoire, dans p_comment). Les prix viennent toujours de la base.
create or replace function public.guest_submit(
  p_slug text, p_room_token uuid, p_room_number text, p_device uuid, p_lines jsonb,
  p_comment text default null, p_signer_name text default null, p_signature text default null,
  p_consent_text text default null, p_lang text default 'fr'
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  h public.hotels; r public.hotel_rooms; v_number text := upper(btrim(coalesce(p_room_number, '')));
  v_lines jsonb := '[]'::jsonb; v_total integer := 0; v_kind text := 'request'; v_title text;
  v_consent boolean := false; v_count integer := 0; l jsonb; it public.hotel_items; q integer;
  v_id uuid; v_signed_at timestamptz; v_hash text; v_free boolean := false;
begin
  select * into h from public.hotels where slug = p_slug;
  if not found then return jsonb_build_object('error', 'hotel_not_found'); end if;
  if not public.hotel_is_open(h) then return jsonb_build_object('error', 'hotel_closed'); end if;
  if p_device is null then return jsonb_build_object('error', 'device'); end if;

  -- Confirmation par le numéro de chambre : obligatoire, et bloquante s'il ne correspond pas.
  if v_number = '' then return jsonb_build_object('error', 'room_required'); end if;
  if p_room_token is not null then
    select * into r from public.hotel_rooms where qr_token = p_room_token and hotel_id = h.id and active;
    if not found or upper(btrim(r.number)) <> v_number then return jsonb_build_object('error', 'room_mismatch'); end if;
  else
    select * into r from public.hotel_rooms where hotel_id = h.id and active and upper(btrim(number)) = v_number;
    if not found then return jsonb_build_object('error', 'room_unknown'); end if;
  end if;

  -- Anti-abus simple : 20 envois maximum par téléphone et par heure.
  if (select count(*) from public.hotel_requests where device_token = p_device and created_at > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('error', 'too_many');
  end if;

  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 30 then
    return jsonb_build_object('error', 'empty');
  end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    v_count := v_count + 1;
    if l ? 'free' then
      -- Demande libre : « Nourriture » ou « Boissons », le client écrit ce qu'il veut.
      if l->>'free' not in ('meal', 'drink') or not (l->>'free' = any(h.free_kinds)) then return jsonb_build_object('error', 'item_unavailable'); end if;
      v_free := true; v_kind := 'order';
      v_lines := v_lines || jsonb_build_array(jsonb_build_object('item_id', null, 'kind', l->>'free', 'free', true, 'qty', 1, 'price', null,
        'name', case when l->>'free' = 'meal' then 'Nourriture (au choix)' else 'Boisson (au choix)' end,
        'name_en', case when l->>'free' = 'meal' then 'Food (guest''s choice)' else 'Drink (guest''s choice)' end));
      if v_title is null then v_title := case when l->>'free' = 'meal' then 'Nourriture' else 'Boisson' end; end if;
      continue;
    end if;
    select * into it from public.hotel_items where id = (l->>'item_id')::uuid and hotel_id = h.id and active;
    if not found then return jsonb_build_object('error', 'item_unavailable'); end if;
    q := greatest(1, least(coalesce((l->>'qty')::integer, 1), 50));
    if it.kind <> 'request' then v_kind := 'order'; end if;
    if it.needs_consent then v_consent := true; end if;
    v_total := v_total + coalesce(it.price, 0) * q;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object('item_id', it.id, 'kind', it.kind, 'name', it.name, 'name_en', it.name_en, 'qty', q, 'price', it.price));
    if v_title is null then v_title := it.name; end if;
  end loop;
  if v_count > 1 then v_title := v_title || ' +' || (v_count - 1); end if;
  if v_free and char_length(btrim(coalesce(p_comment, ''))) < 2 then return jsonb_build_object('error', 'comment_required'); end if;

  -- Accord explicite : nom, prénom et paraphe obligatoires.
  if v_consent then
    if char_length(btrim(coalesce(p_signer_name, ''))) < 3 or coalesce(p_signature, '') not like 'data:image/png;base64,%'
       or char_length(p_signature) > 200000 or char_length(coalesce(p_consent_text, '')) < 10 then
      return jsonb_build_object('error', 'signature_required');
    end if;
    v_signed_at := now();
    -- Empreinte du contenu signé : prouve qu'il n'a pas été modifié depuis.
    v_hash := encode(sha256(convert_to(concat_ws('|', h.id, r.number, v_lines::text, v_total, btrim(p_signer_name),
      p_consent_text, p_signature, p_device, v_signed_at), 'UTF8')), 'hex');
  end if;

  insert into public.hotel_requests (hotel_id, room_id, room_number, device_token, kind, title, lines, total, comment, lang,
    signer_name, signature, consent_text, proof_hash, signed_at)
  values (h.id, r.id, r.number, p_device, v_kind, v_title, v_lines, v_total, nullif(btrim(left(coalesce(p_comment, ''), 500)), ''),
    case when p_lang = 'en' then 'en' else 'fr' end,
    case when v_consent then btrim(left(p_signer_name, 120)) end, case when v_consent then p_signature end,
    case when v_consent then left(p_consent_text, 1000) end, v_hash, v_signed_at)
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;
revoke all on function public.guest_submit(text, uuid, text, uuid, jsonb, text, text, text, text, text) from public;
grant execute on function public.guest_submit(text, uuid, text, uuid, jsonb, text, text, text, text, text) to anon, authenticated;

-- 2) Logo de l'hôtel : images publiques, chaque hôtel n'écrit que dans son dossier (<id de l'hôtel>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hotel-logos', 'hotel-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "hotel logos: owner insert" on storage.objects;
create policy "hotel logos: owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'hotel-logos' and (storage.foldername(name))[1] in (select id::text from public.hotels where owner_id = auth.uid()));
drop policy if exists "hotel logos: owner update" on storage.objects;
create policy "hotel logos: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'hotel-logos' and (storage.foldername(name))[1] in (select id::text from public.hotels where owner_id = auth.uid()));
drop policy if exists "hotel logos: owner delete" on storage.objects;
create policy "hotel logos: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'hotel-logos' and (storage.foldername(name))[1] in (select id::text from public.hotels where owner_id = auth.uid()));
