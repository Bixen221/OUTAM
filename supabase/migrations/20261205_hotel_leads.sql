-- Demandes de contact des hôtels (formulaire de la page d'accueil).
-- Tout visiteur peut envoyer une demande ; seuls les super admins (table admins) peuvent les lire et les traiter.

-- Vrai si l'utilisateur connecté est dans la table admins.
-- security definer : lit admins sans dépendre de ses propres policies RLS.
create or replace function public.is_outam_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create table if not exists public.hotel_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  hotel_name text not null check (char_length(hotel_name) between 2 and 120),
  contact_name text not null check (char_length(contact_name) between 2 and 120),
  phone text not null check (char_length(phone) between 6 and 30),
  city text not null check (char_length(city) between 2 and 80),
  rooms integer not null check (rooms between 1 and 2000),
  status text not null default 'nouveau' check (status in ('nouveau', 'contacte', 'interesse', 'pas_interesse')),
  note text check (note is null or char_length(note) <= 1000),
  deleted_at timestamptz
);

create index if not exists hotel_leads_created_at_idx on public.hotel_leads (created_at desc);
create index if not exists hotel_leads_status_idx on public.hotel_leads (status);

alter table public.hotel_leads enable row level security;

-- Envoi du formulaire : ouvert à tous, mais seulement une demande neuve (statut 'nouveau', sans note).
drop policy if exists "envoi public d'une demande" on public.hotel_leads;
create policy "envoi public d'une demande" on public.hotel_leads
  for insert to anon, authenticated
  with check (status = 'nouveau' and note is null and deleted_at is null);

drop policy if exists "lecture par les admins" on public.hotel_leads;
create policy "lecture par les admins" on public.hotel_leads
  for select to authenticated
  using (public.is_outam_admin());

drop policy if exists "suivi par les admins" on public.hotel_leads;
create policy "suivi par les admins" on public.hotel_leads
  for update to authenticated
  using (public.is_outam_admin())
  with check (public.is_outam_admin());

-- Pas de policy delete : on archive avec deleted_at.
