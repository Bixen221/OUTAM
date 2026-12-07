-- 1) « Nourriture » et « Boissons » activées par défaut pour tous les hôtels (existants et nouveaux).
--    Le gérant peut les désactiver dans Carte et services.
alter table public.hotels alter column free_kinds set default array['meal', 'drink']::text[];
update public.hotels set free_kinds = array['meal', 'drink']::text[] where free_kinds = '{}';

-- 2) Photo pour chaque article de la carte.
alter table public.hotel_items add column if not exists image_url text
  check (image_url is null or (char_length(image_url) <= 500 and image_url like 'https://%'));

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
        'price', i.price, 'needs_consent', i.needs_consent, 'image_url', i.image_url) order by i.kind, i.sort_order, i.name)
      from public.hotel_items i where i.hotel_id = h.id and i.active), '[]'::jsonb)
  );
end $$;
revoke all on function public.guest_hotel(text, uuid) from public;
grant execute on function public.guest_hotel(text, uuid) to anon, authenticated;

-- Images de la carte : même bucket public que le logo, dans le dossier de l'hôtel (<id>/items/...).
-- (Les règles d'écriture du bucket hotel-logos s'appliquent déjà : chaque hôtel n'écrit que dans son dossier.)

-- 3) Erreur de clic : le gérant peut rouvrir une demande « Terminée » ou « Refusée » dans les 15 minutes,
--    tant que le client ne l'a pas notée. Elle revient « Prise en charge ».
create or replace function public.hotel_requests_guard()
returns trigger language plpgsql as $$
begin
  -- Ne s'applique qu'aux modifications directes du responsable (pas aux fonctions guest_*, qui ont leurs contrôles).
  if current_user = 'authenticated' then
    if new.room_number is distinct from old.room_number or new.lines is distinct from old.lines
       or new.total is distinct from old.total or new.title is distinct from old.title
       or new.comment is distinct from old.comment or new.signature is distinct from old.signature
       or new.signer_name is distinct from old.signer_name or new.proof_hash is distinct from old.proof_hash
       or new.rating is distinct from old.rating or new.rating_comment is distinct from old.rating_comment
       or new.device_token is distinct from old.device_token or new.notify_phone is distinct from old.notify_phone
       or new.notify_email is distinct from old.notify_email or new.notify_channel is distinct from old.notify_channel then
      raise exception 'Seuls le statut et le motif de refus peuvent être modifiés.';
    end if;
    if old.status in ('terminee', 'refusee') and new.status is distinct from old.status then
      if new.status <> 'prise_en_charge' or old.rating is not null
         or coalesce(old.done_at, old.refused_at, '-infinity'::timestamptz) < now() - interval '15 minutes' then
        raise exception 'Cette demande est déjà clôturée.';
      end if;
      -- Réouverture : on efface la clôture.
      new.done_at := null; new.refused_at := null; new.refuse_reason := null;
    end if;
  end if;
  return new;
end $$;
