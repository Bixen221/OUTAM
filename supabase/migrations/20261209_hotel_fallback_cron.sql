-- Relance automatique des clients d'hôtel (réponse non vue après 30 min).
-- Toutes les 5 minutes, Supabase appelle https://www.outam.app/api/cron/hotel-fallback,
-- qui envoie les emails via Brevo.
--
-- AVANT D'EXÉCUTER : remplacez COLLER_ICI_LE_CRON_SECRET par la même valeur que la
-- variable CRON_SECRET mise dans Vercel (les deux doivent être identiques).

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Relancer ce fichier remplace la planification existante.
select cron.unschedule(jobid) from cron.job where jobname = 'outam-hotel-fallback';

select cron.schedule(
  'outam-hotel-fallback',
  '*/5 * * * *',
  $$
  select net.http_get(
    url := 'https://www.outam.app/api/cron/hotel-fallback',
    headers := jsonb_build_object('Authorization', 'Bearer COLLER_ICI_LE_CRON_SECRET'),
    timeout_milliseconds := 30000
  );
  $$
);
