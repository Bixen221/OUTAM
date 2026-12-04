-- Délai de défilement des images d'une publicité (en secondes), réglable par le super admin.
alter table public.ads
  add column if not exists slide_seconds numeric not null default 2
  check (slide_seconds >= 1 and slide_seconds <= 30);
