-- OUTAM Hôtels : hôtels, chambres, carte et services, demandes des clients, messages.
-- Le responsable de l'hôtel (un seul compte) gère tout sous RLS (owner_id = auth.uid()).
-- Le client n'a pas de compte : il passe uniquement par les fonctions guest_* (security definer),
-- identifié par un jeton aléatoire stocké sur son téléphone (device_token).

-- ───────────── Tables ─────────────

create table if not exists public.hotels (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  city text check (city is null or char_length(city) <= 80),
  address text check (address is null or char_length(address) <= 200),
  phone text check (phone is null or char_length(phone) <= 30),
  logo_url text,
  lang text not null default 'fr' check (lang in ('fr', 'en')),
  -- Livret d'accueil : [{ "key": "wifi", "title": "...", "body": "...", "title_en": "...", "body_en": "..." }]
  guide jsonb not null default '[]'::jsonb,
  plan text not null default 'essentiel' check (plan in ('essentiel', 'standard', 'grand')),
  trial_ends_at timestamptz not null default (now() + interval '30 days'),
  subscription_expires_at timestamptz,
  suspended boolean not null default false
);

create table if not exists public.hotel_rooms (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  number text not null check (char_length(number) between 1 and 20),
  label text check (label is null or char_length(label) <= 60),
  active boolean not null default true,
  qr_token uuid not null unique default gen_random_uuid(),
  unique (hotel_id, number)
);
create index if not exists hotel_rooms_hotel_idx on public.hotel_rooms (hotel_id);

-- Catalogue de l'hôtel : types de demandes (gratuites), room service, services payants.
create table if not exists public.hotel_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  kind text not null check (kind in ('request', 'food', 'service')),
  name text not null check (char_length(name) between 1 and 80),
  name_en text check (name_en is null or char_length(name_en) <= 80),
  description text check (description is null or char_length(description) <= 300),
  description_en text check (description_en is null or char_length(description_en) <= 300),
  category text check (category is null or char_length(category) <= 60),
  price integer check (price is null or price between 0 and 10000000),
  -- Accord explicite : nom, prénom et paraphe obligatoires avant l'envoi
  needs_consent boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0
);
create index if not exists hotel_items_hotel_idx on public.hotel_items (hotel_id, kind, sort_order);

create table if not exists public.hotel_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  room_id uuid references public.hotel_rooms(id) on delete set null,
  room_number text not null,
  device_token uuid not null,
  kind text not null check (kind in ('request', 'order')),
  title text not null,
  lines jsonb not null default '[]'::jsonb,       -- [{ item_id, name, qty, price }]
  total integer not null default 0,
  comment text check (comment is null or char_length(comment) <= 500),
  lang text not null default 'fr' check (lang in ('fr', 'en')),
  status text not null default 'envoyee' check (status in ('envoyee', 'prise_en_charge', 'terminee', 'refusee')),
  refuse_reason text check (refuse_reason is null or char_length(refuse_reason) <= 300),
  taken_at timestamptz,
  done_at timestamptz,
  refused_at timestamptz,
  -- Accord explicite (signature électronique simple) et son dossier de preuve
  signer_name text,
  signature text,                                   -- image PNG en data URL
  consent_text text,
  proof_hash text,                                  -- sha256 du contenu signé
  signed_at timestamptz,
  -- Avis du client sur cette demande
  rating integer check (rating is null or rating between 1 and 5),
  rating_comment text check (rating_comment is null or char_length(rating_comment) <= 500),
  rated_at timestamptz,
  -- Prévenir le client : SMS ou WhatsApp si la réponse n'est pas vue en 30 minutes
  notify_channel text not null default 'none' check (notify_channel in ('none', 'sms', 'whatsapp')),
  notify_phone text check (notify_phone is null or notify_phone ~ '^\+[0-9]{8,15}$'),
  last_hotel_update_at timestamptz,
  guest_seen_at timestamptz,
  fallback_sent_at timestamptz
);
create index if not exists hotel_requests_hotel_idx on public.hotel_requests (hotel_id, created_at desc);
create index if not exists hotel_requests_device_idx on public.hotel_requests (device_token, created_at desc);
create index if not exists hotel_requests_fallback_idx on public.hotel_requests (last_hotel_update_at)
  where notify_channel <> 'none' and fallback_sent_at is null;

create table if not exists public.hotel_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  request_id uuid not null references public.hotel_requests(id) on delete cascade,
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500)
);
create index if not exists hotel_messages_request_idx on public.hotel_messages (request_id, created_at);

-- ───────────── Horodatage automatique ─────────────

-- Chaque changement de statut fait par l'hôtel est horodaté par la base, pas par le navigateur.
create or replace function public.hotel_requests_stamp()
returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'prise_en_charge' then new.taken_at := coalesce(new.taken_at, now()); end if;
    if new.status = 'terminee' then new.done_at := now(); new.taken_at := coalesce(new.taken_at, now()); end if;
    if new.status = 'refusee' then new.refused_at := now(); end if;
    new.last_hotel_update_at := now();
    new.guest_seen_at := null;
    new.fallback_sent_at := null;
  end if;
  return new;
end $$;
drop trigger if exists hotel_requests_stamp on public.hotel_requests;
create trigger hotel_requests_stamp before update on public.hotel_requests
  for each row execute function public.hotel_requests_stamp();

-- Un message de l'hôtel compte comme une réponse : le client doit le voir (sinon SMS / WhatsApp après 30 min).
create or replace function public.hotel_messages_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.hotel_requests
    set last_hotel_update_at = now(), guest_seen_at = null, fallback_sent_at = null
    where id = new.request_id;
  return new;
end $$;
drop trigger if exists hotel_messages_touch on public.hotel_messages;
create trigger hotel_messages_touch after insert on public.hotel_messages
  for each row execute function public.hotel_messages_touch();

-- ───────────── RLS : le responsable gère son hôtel ─────────────

create or replace function public.owns_hotel(h uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.hotels where id = h and owner_id = auth.uid());
$$;

alter table public.hotels enable row level security;
alter table public.hotel_rooms enable row level security;
alter table public.hotel_items enable row level security;
alter table public.hotel_requests enable row level security;
alter table public.hotel_messages enable row level security;

drop policy if exists "hotel: le responsable lit" on public.hotels;
create policy "hotel: le responsable lit" on public.hotels for select to authenticated
  using (owner_id = auth.uid() or public.is_outam_admin());
drop policy if exists "hotel: création par le responsable" on public.hotels;
create policy "hotel: création par le responsable" on public.hotels for insert to authenticated
  with check (owner_id = auth.uid() and suspended = false and subscription_expires_at is null
    and plan = 'essentiel' and trial_ends_at <= now() + interval '31 days');
drop policy if exists "hotel: modification" on public.hotels;
create policy "hotel: modification" on public.hotels for update to authenticated
  using (owner_id = auth.uid() or public.is_outam_admin())
  with check (owner_id = auth.uid() or public.is_outam_admin());

-- Le responsable ne peut pas changer lui-même son abonnement, son essai ni sa suspension.
create or replace function public.hotels_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_outam_admin() then
    new.plan := old.plan;
    new.trial_ends_at := old.trial_ends_at;
    new.subscription_expires_at := old.subscription_expires_at;
    new.suspended := old.suspended;
    new.owner_id := old.owner_id;
  end if;
  return new;
end $$;
drop trigger if exists hotels_guard on public.hotels;
create trigger hotels_guard before update on public.hotels
  for each row execute function public.hotels_guard();

drop policy if exists "chambres: responsable" on public.hotel_rooms;
create policy "chambres: responsable" on public.hotel_rooms for all to authenticated
  using (public.owns_hotel(hotel_id)) with check (public.owns_hotel(hotel_id));

drop policy if exists "catalogue: responsable" on public.hotel_items;
create policy "catalogue: responsable" on public.hotel_items for all to authenticated
  using (public.owns_hotel(hotel_id)) with check (public.owns_hotel(hotel_id));

drop policy if exists "demandes: responsable lit" on public.hotel_requests;
create policy "demandes: responsable lit" on public.hotel_requests for select to authenticated
  using (public.owns_hotel(hotel_id) or public.is_outam_admin());
drop policy if exists "demandes: responsable traite" on public.hotel_requests;
create policy "demandes: responsable traite" on public.hotel_requests for update to authenticated
  using (public.owns_hotel(hotel_id)) with check (public.owns_hotel(hotel_id));

-- Le responsable ne modifie que le statut et le motif de refus, jamais ce que le client a signé ou noté.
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
       or new.device_token is distinct from old.device_token or new.notify_phone is distinct from old.notify_phone then
      raise exception 'Seuls le statut et le motif de refus peuvent être modifiés.';
    end if;
    if old.status in ('terminee', 'refusee') and new.status is distinct from old.status then
      raise exception 'Cette demande est déjà clôturée.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists hotel_requests_guard on public.hotel_requests;
create trigger hotel_requests_guard before update on public.hotel_requests
  for each row execute function public.hotel_requests_guard();

drop policy if exists "messages: responsable lit" on public.hotel_messages;
create policy "messages: responsable lit" on public.hotel_messages for select to authenticated
  using (public.owns_hotel(hotel_id));
drop policy if exists "messages: responsable écrit" on public.hotel_messages;
create policy "messages: responsable écrit" on public.hotel_messages for insert to authenticated
  with check (public.owns_hotel(hotel_id)
    and exists (select 1 from public.hotel_requests r where r.id = request_id and r.hotel_id = hotel_messages.hotel_id));

-- ───────────── Fonctions du client (sans compte) ─────────────

create or replace function public.hotel_is_open(h public.hotels)
returns boolean language sql stable as $$
  select not h.suspended and (h.trial_ends_at > now() or coalesce(h.subscription_expires_at > now(), false));
$$;

-- Page de l'hôtel : infos publiques, livret, catalogue actif, et la chambre si le QR code en désigne une.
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
      'phone', h.phone, 'logo_url', h.logo_url, 'lang', h.lang, 'guide', h.guide, 'open', public.hotel_is_open(h)),
    'room', case when r.id is null then null else jsonb_build_object('number', r.number, 'label', r.label) end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'name', i.name, 'name_en', i.name_en,
        'description', i.description, 'description_en', i.description_en, 'category', i.category,
        'price', i.price, 'needs_consent', i.needs_consent) order by i.kind, i.sort_order, i.name)
      from public.hotel_items i where i.hotel_id = h.id and i.active), '[]'::jsonb)
  );
end $$;

-- Envoi d'une demande ou d'une commande.
-- p_lines : [{ "item_id": "...", "qty": 1 }]. Les prix viennent toujours de la base.
create or replace function public.guest_submit(
  p_slug text, p_room_token uuid, p_room_number text, p_device uuid, p_lines jsonb,
  p_comment text default null, p_signer_name text default null, p_signature text default null,
  p_consent_text text default null, p_lang text default 'fr'
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  h public.hotels; r public.hotel_rooms; v_number text := upper(btrim(coalesce(p_room_number, '')));
  v_lines jsonb := '[]'::jsonb; v_total integer := 0; v_kind text := 'request'; v_title text;
  v_consent boolean := false; v_count integer := 0; l jsonb; it public.hotel_items; q integer;
  v_id uuid; v_signed_at timestamptz; v_hash text;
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
    select * into it from public.hotel_items where id = (l->>'item_id')::uuid and hotel_id = h.id and active;
    if not found then return jsonb_build_object('error', 'item_unavailable'); end if;
    q := greatest(1, least(coalesce((l->>'qty')::integer, 1), 50));
    v_count := v_count + 1;
    if it.kind <> 'request' then v_kind := 'order'; end if;
    if it.needs_consent then v_consent := true; end if;
    v_total := v_total + coalesce(it.price, 0) * q;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object('item_id', it.id, 'name', it.name, 'name_en', it.name_en, 'qty', q, 'price', it.price));
    if v_title is null then v_title := it.name; end if;
  end loop;
  if v_count > 1 then v_title := v_title || ' +' || (v_count - 1); end if;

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

-- Les demandes de ce téléphone dans cet hôtel (30 derniers jours), avec les réponses de l'hôtel.
create or replace function public.guest_requests(p_slug text, p_device uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id, 'created_at', q.created_at, 'room_number', q.room_number, 'kind', q.kind, 'title', q.title,
      'lines', q.lines, 'total', q.total, 'comment', q.comment, 'status', q.status, 'refuse_reason', q.refuse_reason,
      'taken_at', q.taken_at, 'done_at', q.done_at, 'refused_at', q.refused_at, 'signed', q.signature is not null,
      'rating', q.rating, 'notify_channel', q.notify_channel, 'last_hotel_update_at', q.last_hotel_update_at,
      'guest_seen_at', q.guest_seen_at,
      'messages', coalesce((select jsonb_agg(jsonb_build_object('body', m.body, 'created_at', m.created_at) order by m.created_at)
        from public.hotel_messages m where m.request_id = q.id), '[]'::jsonb)
    ) order by q.created_at desc), '[]'::jsonb)
  from public.hotel_requests q join public.hotels h on h.id = q.hotel_id
  where h.slug = p_slug and q.device_token = p_device and q.created_at > now() - interval '30 days';
$$;

-- Le client a vu les réponses : pas de SMS / WhatsApp de secours.
create or replace function public.guest_mark_seen(p_device uuid, p_request_ids uuid[])
returns void language sql security definer set search_path = public as $$
  update public.hotel_requests set guest_seen_at = now()
  where device_token = p_device and id = any(p_request_ids) and last_hotel_update_at is not null
    and (guest_seen_at is null or guest_seen_at < last_hotel_update_at);
$$;

-- Note du client, une seule fois, quand la demande est terminée.
create or replace function public.guest_rate(p_device uuid, p_request_id uuid, p_rating integer, p_comment text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then return false; end if;
  update public.hotel_requests set rating = p_rating, rating_comment = nullif(btrim(left(coalesce(p_comment, ''), 500)), ''), rated_at = now()
  where id = p_request_id and device_token = p_device and status = 'terminee' and rating is null;
  return found;
end $$;

-- Choix du canal de secours : WhatsApp ou SMS, numéro avec indicatif.
create or replace function public.guest_set_notify(p_device uuid, p_request_id uuid, p_channel text, p_phone text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
begin
  if p_channel not in ('none', 'sms', 'whatsapp') then return false; end if;
  if p_channel <> 'none' and v_phone !~ '^\+[0-9]{8,15}$' then return false; end if;
  update public.hotel_requests set notify_channel = p_channel, notify_phone = case when p_channel = 'none' then null else v_phone end
  where id = p_request_id and device_token = p_device;
  return found;
end $$;

revoke all on function public.guest_hotel(text, uuid) from public;
revoke all on function public.guest_submit(text, uuid, text, uuid, jsonb, text, text, text, text, text) from public;
revoke all on function public.guest_requests(text, uuid) from public;
revoke all on function public.guest_mark_seen(uuid, uuid[]) from public;
revoke all on function public.guest_rate(uuid, uuid, integer, text) from public;
revoke all on function public.guest_set_notify(uuid, uuid, text, text) from public;
grant execute on function public.guest_hotel(text, uuid) to anon, authenticated;
grant execute on function public.guest_submit(text, uuid, text, uuid, jsonb, text, text, text, text, text) to anon, authenticated;
grant execute on function public.guest_requests(text, uuid) to anon, authenticated;
grant execute on function public.guest_mark_seen(uuid, uuid[]) to anon, authenticated;
grant execute on function public.guest_rate(uuid, uuid, integer, text) to anon, authenticated;
grant execute on function public.guest_set_notify(uuid, uuid, text, text) to anon, authenticated;

-- Temps réel pour le tableau de bord du responsable (nouvelles demandes, notes).
do $$ begin
  alter publication supabase_realtime add table public.hotel_requests;
exception when duplicate_object or undefined_object then null; end $$;
