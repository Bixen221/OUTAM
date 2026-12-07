-- OUTAM Hôtels : le client est prévenu par WhatsApp ou par email (plus de SMS).
-- Si la réponse de l'hôtel n'est pas vue 30 minutes après, elle lui est envoyée par le canal choisi.

alter table public.hotel_requests add column if not exists notify_email text;

update public.hotel_requests set notify_channel = 'none', notify_phone = null where notify_channel = 'sms';

alter table public.hotel_requests drop constraint if exists hotel_requests_notify_channel_check;
alter table public.hotel_requests add constraint hotel_requests_notify_channel_check
  check (notify_channel in ('none', 'whatsapp', 'email'));

alter table public.hotel_requests drop constraint if exists hotel_requests_notify_email_check;
alter table public.hotel_requests add constraint hotel_requests_notify_email_check
  check (notify_email is null or (char_length(notify_email) <= 254 and notify_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'));

-- Le responsable ne modifie que le statut et le motif de refus, jamais ce que le client a signé, noté ou ses coordonnées.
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
      raise exception 'Cette demande est déjà clôturée.';
    end if;
  end if;
  return new;
end $$;

-- Choix du canal : WhatsApp (numéro avec indicatif) ou email.
drop function if exists public.guest_set_notify(uuid, uuid, text, text);
create function public.guest_set_notify(p_device uuid, p_request_id uuid, p_channel text, p_contact text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_phone text := regexp_replace(coalesce(p_contact, ''), '[^0-9+]', '', 'g');
  v_email text := lower(btrim(coalesce(p_contact, '')));
begin
  if p_channel = 'whatsapp' then
    if v_phone !~ '^\+[0-9]{8,15}$' then return false; end if;
    update public.hotel_requests set notify_channel = 'whatsapp', notify_phone = v_phone, notify_email = null
    where id = p_request_id and device_token = p_device;
  elsif p_channel = 'email' then
    if char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return false; end if;
    update public.hotel_requests set notify_channel = 'email', notify_email = v_email, notify_phone = null
    where id = p_request_id and device_token = p_device;
  else
    return false;
  end if;
  return found;
end $$;

revoke all on function public.guest_set_notify(uuid, uuid, text, text) from public;
grant execute on function public.guest_set_notify(uuid, uuid, text, text) to anon, authenticated;
