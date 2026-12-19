-- Rotinas automáticas via pg_cron e chamadas às Edge Functions via pg_net.
-- Secrets esperados no Supabase Vault:
--   project_url  -> URL do projeto (ex.: https://<ref>.supabase.co)
--   secret_key   -> secret key do projeto (sb_secret_...) usada como apikey
--   cron_secret  -> (opcional) segredo compartilhado enviado como x-cron-secret

create or replace function private.chamar_edge_function(
  p_funcao text,
  p_corpo jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
  v_cron_secret text;
  v_headers jsonb;
  v_request_id bigint;
begin
  if p_funcao is null or btrim(p_funcao) = '' then
    raise exception 'Informe o nome da Edge Function.' using errcode = '22023';
  end if;

  select ds.decrypted_secret into v_url
  from vault.decrypted_secrets ds
  where ds.name = 'project_url'
  limit 1;

  select ds.decrypted_secret into v_key
  from vault.decrypted_secrets ds
  where ds.name in ('secret_key', 'service_role_key')
  order by case ds.name when 'secret_key' then 1 else 2 end
  limit 1;

  select ds.decrypted_secret into v_cron_secret
  from vault.decrypted_secrets ds
  where ds.name = 'cron_secret'
  limit 1;

  if v_url is null or v_key is null then
    raise warning 'Secrets project_url/secret_key ausentes no Vault; chamada a % ignorada.', p_funcao;
    return null;
  end if;

  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'apikey', v_key,
    'Authorization', 'Bearer ' || v_key
  );

  if v_cron_secret is not null and v_cron_secret <> '' then
    v_headers := v_headers || jsonb_build_object('x-cron-secret', v_cron_secret);
  end if;

  select net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/' || p_funcao,
    body := coalesce(p_corpo, '{}'::jsonb),
    headers := v_headers,
    timeout_milliseconds := 60000
  )
  into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function private.chamar_edge_function(text, jsonb) from public, anon, authenticated;

-- Rotinas de banco rodam diretamente pelo pg_cron.
do $$
declare
  v_jobid bigint;
begin
  select jobid into v_jobid from cron.job where jobname = 'biblioteca_expirar_solicitacoes';
  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;

  select jobid into v_jobid from cron.job where jobname = 'biblioteca_identificar_atrasados';
  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;

  select jobid into v_jobid from cron.job where jobname = 'biblioteca_gerar_lembretes';
  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;

  select jobid into v_jobid from cron.job where jobname = 'biblioteca_enviar_emails';
  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;

  select jobid into v_jobid from cron.job where jobname = 'biblioteca_atualizar_feriados';
  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;

  -- A cada 5 minutos: cancela solicitações cujo prazo de retirada (17h) expirou.
  perform cron.schedule(
    'biblioteca_expirar_solicitacoes',
    '*/5 * * * *',
    $sql$select public.expirar_solicitacoes();$sql$
  );

  -- A cada 5 minutos: identifica empréstimos cujo prazo (17h do dia de vencimento) passou.
  perform cron.schedule(
    'biblioteca_identificar_atrasados',
    '*/5 * * * *',
    $sql$select public.identificar_emprestimos_atrasados();$sql$
  );

  -- Diariamente às 08:00 (America/Sao_Paulo, UTC-3): lembretes de devolução.
  perform cron.schedule(
    'biblioteca_gerar_lembretes',
    '0 11 * * *',
    $sql$select public.gerar_lembretes_devolucao();$sql$
  );

  -- A cada 5 minutos: envia a fila de e-mails de notificação via Edge Function.
  perform cron.schedule(
    'biblioteca_enviar_emails',
    '*/5 * * * *',
    $sql$select private.chamar_edge_function('notificacoes');$sql$
  );

  -- Diariamente às 01:15 (America/Sao_Paulo, UTC-3): sincroniza feriados oficiais.
  perform cron.schedule(
    'biblioteca_atualizar_feriados',
    '15 4 * * *',
    $sql$select private.chamar_edge_function('atualizar-feriados');$sql$
  );
end;
$$;
