-- Rode uma vez no SQL Editor, depois de publicar a função. Troque os dois valores.
-- SEGREDO_RELOGIO é o mesmo valor guardado nos segredos da função.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('https://SEU-PROJETO.supabase.co', 'recupera_url');
select vault.create_secret('TROQUE-PELO-SEGREDO_RELOGIO', 'recupera_segredo');
select cron.schedule('recupera-relogio', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'recupera_url') || '/functions/v1/recupera/relogio',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'recupera_segredo')),
    body := '{}'::jsonb, timeout_milliseconds := 50000)
$$);
