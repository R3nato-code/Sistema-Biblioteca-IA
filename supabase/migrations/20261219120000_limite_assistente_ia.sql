-- Limite de uso do assistente por conta, aplicado atomicamente no banco.
-- 5 perguntas por minuto e 30 perguntas por hora por usuário.
-- A tabela fica no schema privado e só é acessada pela RPC de servidor.

create table if not exists private.limites_assistente_ia (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  janela_minuto timestamptz not null,
  requisicoes_minuto integer not null default 0 check (requisicoes_minuto >= 0),
  janela_hora timestamptz not null,
  requisicoes_hora integer not null default 0 check (requisicoes_hora >= 0),
  atualizado_em timestamptz not null default now()
);

alter table private.limites_assistente_ia enable row level security;
revoke all on table private.limites_assistente_ia from public, anon, authenticated, service_role;

create or replace function public.consumir_limite_assistente(p_usuario_id uuid)
returns table (
  permitido boolean,
  restante_minuto integer,
  restante_hora integer,
  tentar_novamente_em_segundos integer
)
language plpgsql
security definer
set search_path = pg_catalog, private
as $$
declare
  v_agora timestamptz := clock_timestamp();
  v_minuto timestamptz := date_trunc('minute', v_agora);
  v_hora timestamptz := date_trunc('hour', v_agora);
  v_requisicoes_minuto integer;
  v_requisicoes_hora integer;
  v_retry integer := 0;
begin
  if p_usuario_id is null then
    raise exception 'Usuário obrigatório.';
  end if;

  insert into private.limites_assistente_ia as limite (
    usuario_id, janela_minuto, requisicoes_minuto,
    janela_hora, requisicoes_hora, atualizado_em
  )
  values (p_usuario_id, v_minuto, 1, v_hora, 1, v_agora)
  on conflict (usuario_id) do update
  set
    requisicoes_minuto = case
      when limite.janela_minuto = excluded.janela_minuto
        then limite.requisicoes_minuto + 1
      else 1
    end,
    janela_minuto = excluded.janela_minuto,
    requisicoes_hora = case
      when limite.janela_hora = excluded.janela_hora
        then limite.requisicoes_hora + 1
      else 1
    end,
    janela_hora = excluded.janela_hora,
    atualizado_em = excluded.atualizado_em
  returning requisicoes_minuto, requisicoes_hora
  into v_requisicoes_minuto, v_requisicoes_hora;

  if v_requisicoes_minuto > 5 then
    v_retry := greatest(1, ceil(extract(epoch from (v_minuto + interval '1 minute' - v_agora)))::integer);
  elsif v_requisicoes_hora > 30 then
    v_retry := greatest(1, ceil(extract(epoch from (v_hora + interval '1 hour' - v_agora)))::integer);
  end if;

  return query
  select
    (v_requisicoes_minuto <= 5 and v_requisicoes_hora <= 30),
    greatest(0, 5 - v_requisicoes_minuto),
    greatest(0, 30 - v_requisicoes_hora),
    v_retry;
end;
$$;

revoke all on function public.consumir_limite_assistente(uuid) from public, anon, authenticated;
grant execute on function public.consumir_limite_assistente(uuid) to service_role;
