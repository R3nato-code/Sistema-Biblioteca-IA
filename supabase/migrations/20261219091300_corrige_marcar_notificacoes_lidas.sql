-- Correção: a tabela public.notificacoes não possui coluna lida_em (contrato do front
-- utiliza apenas o booleano lida). Reaplica as funções sem referenciar lida_em.

create or replace function public.marcar_notificacao_lida(p_notificacao_id uuid)
returns public.notificacoes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_notificacao public.notificacoes%rowtype;
begin
  if v_usuario_id is null then
    raise exception 'É necessário estar autenticado.' using errcode = '42501';
  end if;

  if p_notificacao_id is null then
    raise exception 'Notificação não informada.' using errcode = '22023';
  end if;

  update public.notificacoes
  set lida = true
  where id = p_notificacao_id
    and usuario_id = v_usuario_id
  returning * into v_notificacao;

  if not found then
    raise exception 'Notificação não encontrada.' using errcode = 'P0002';
  end if;

  return v_notificacao;
end;
$$;

create or replace function public.marcar_todas_notificacoes_lidas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_total integer;
begin
  if v_usuario_id is null then
    raise exception 'É necessário estar autenticado.' using errcode = '42501';
  end if;

  update public.notificacoes
  set lida = true
  where usuario_id = v_usuario_id
    and lida = false;

  get diagnostics v_total = row_count;
  return v_total;
end;
$$;
