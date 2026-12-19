-- Funções auxiliares internas (schema private), cálculo de prazos e registros
-- de histórico/notificações. Todas usam SECURITY DEFINER com search_path vazio
-- e nomes totalmente qualificados.

-- ---------------------------------------------------------------------------
-- Verificação de permissões e escopo
-- ---------------------------------------------------------------------------

create or replace function private.usuario_eh_gestor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.perfis p
    where p.id = auth.uid()
      and p.funcao in ('gestor', 'administrador_principal')
  );
$$;

-- Neste sistema, "administrador" equivale ao administrador principal (requisitos 3.3).
create or replace function private.usuario_eh_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.perfis p
    where p.id = auth.uid()
      and p.funcao = 'administrador_principal'
  );
$$;

create or replace function private.usuario_eh_administrador_principal()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.perfis p
    where p.id = auth.uid()
      and p.funcao = 'administrador_principal'
  );
$$;

create or replace function private.usuario_esta_bloqueado(p_usuario_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.bloqueado from public.perfis p where p.id = p_usuario_id),
    false
  );
$$;

create or replace function private.usuario_pode_ver_emprestimo(p_emprestimo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.emprestimos e
    where e.id = p_emprestimo_id
      and (
        e.usuario_id = auth.uid()
        or exists (
          select 1
          from public.perfis p
          where p.id = auth.uid()
            and p.funcao in ('gestor', 'administrador_principal')
        )
      )
  );
$$;

create or replace function private.usuario_pode_ver_exemplar(p_exemplar_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.emprestimos e
    where e.exemplar_id = p_exemplar_id
      and (
        e.usuario_id = auth.uid()
        or exists (
          select 1
          from public.perfis p
          where p.id = auth.uid()
            and p.funcao in ('gestor', 'administrador_principal')
        )
      )
  );
$$;

create or replace function private.usuario_tem_emprestimo_do_livro(p_livro_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.emprestimos e
    join public.exemplares ex on ex.id = e.exemplar_id
    where ex.livro_id = p_livro_id
      and (
        e.usuario_id = auth.uid()
        or exists (
          select 1
          from public.perfis p
          where p.id = auth.uid()
            and p.funcao in ('gestor', 'administrador_principal')
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Calendário e prazos (America/Sao_Paulo)
-- ---------------------------------------------------------------------------

create or replace function private.eh_dia_util(p_data date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_data is not null
    and extract(isodow from p_data) between 1 and 5
    and not exists (
      select 1
      from public.feriados f
      where f.data = p_data
    );
$$;

create or replace function private.proximo_dia_util(p_data date)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_data date := p_data;
  v_iter integer;
begin
  if v_data is null then
    return null;
  end if;

  -- Limite defensivo: cobre mais de 10 anos consecutivos sem dias úteis.
  for v_iter in 1..3660 loop
    if private.eh_dia_util(v_data) then
      return v_data;
    end if;
    v_data := v_data + 1;
  end loop;

  raise exception 'Não foi possível determinar o próximo dia útil a partir de %.', p_data
    using errcode = 'P0001';
end;
$$;

-- Prazo de retirada: dois dias úteis, limite às 17h (America/Sao_Paulo).
-- - Em dia útil antes das 17h (inclusive antes da abertura ou no intervalo),
--   o dia atual conta como o primeiro dia útil.
-- - Após as 17h, em fim de semana ou feriado/fechamento, a contagem começa no
--   próximo dia útil.
create or replace function public.calcular_prazo_retirada(p_momento timestamptz default now())
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_local timestamp;
  v_dia1 date;
  v_dia2 date;
begin
  if p_momento is null then
    return null;
  end if;

  v_local := p_momento at time zone 'America/Sao_Paulo';

  if private.eh_dia_util(v_local::date) and v_local::time < time '17:00' then
    v_dia1 := v_local::date;
  else
    v_dia1 := private.proximo_dia_util(v_local::date + 1);
  end if;

  v_dia2 := private.proximo_dia_util(v_dia1 + 1);

  return (v_dia2 + time '17:00') at time zone 'America/Sao_Paulo';
end;
$$;

-- Prazo de devolução: sete dias corridos contando o dia da retirada como o
-- primeiro dia; se o vencimento cair em dia não útil, transfere para o próximo
-- dia útil (limite às 17h no fuso da biblioteca).
create or replace function public.calcular_prazo_devolucao(p_momento timestamptz default now())
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_data_retirada date;
begin
  if p_momento is null then
    return null;
  end if;

  v_data_retirada := (p_momento at time zone 'America/Sao_Paulo')::date;

  -- Dia da retirada = dia 1; o sétimo dia é retirada + 6.
  return private.proximo_dia_util(v_data_retirada + 6);
end;
$$;

-- ---------------------------------------------------------------------------
-- Histórico, auditoria e notificações
-- ---------------------------------------------------------------------------

create or replace function private.registrar_historico_emprestimo(
  p_emprestimo_id uuid,
  p_responsavel_id uuid,
  p_acao text,
  p_detalhes jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.historico_emprestimos (
    emprestimo_id,
    responsavel_id,
    acao,
    detalhes
  )
  values (
    p_emprestimo_id,
    p_responsavel_id,
    p_acao,
    coalesce(p_detalhes, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function private.registrar_acao_administrativa(
  p_responsavel_id uuid,
  p_acao text,
  p_entidade text,
  p_entidade_id uuid default null,
  p_detalhes jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.historico_acoes (
    responsavel_id,
    acao,
    entidade,
    entidade_id,
    detalhes
  )
  values (
    p_responsavel_id,
    p_acao,
    p_entidade,
    p_entidade_id,
    coalesce(p_detalhes, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function private.criar_notificacao(
  p_usuario_id uuid,
  p_tipo text,
  p_titulo text,
  p_mensagem text,
  p_referencia_id uuid default null,
  p_referencia_tipo text default null,
  p_enviar_email boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_enviar_email boolean := coalesce(p_enviar_email, true);
begin
  insert into public.notificacoes (
    usuario_id,
    tipo,
    titulo,
    mensagem,
    referencia_id,
    referencia_tipo,
    enviar_email,
    email_status
  )
  values (
    p_usuario_id,
    p_tipo,
    p_titulo,
    p_mensagem,
    p_referencia_id,
    p_referencia_tipo,
    v_enviar_email,
    case when v_enviar_email then 'pendente' else 'nao_aplicavel' end
  )
  on conflict do nothing
  returning id into v_id;

  return v_id;
end;
$$;

-- Notificação administrativa apenas dentro do sistema (sem e-mail), conforme requisitos 8.3.
create or replace function private.notificar_gestores(
  p_titulo text,
  p_mensagem text,
  p_referencia_id uuid default null,
  p_referencia_tipo text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
begin
  insert into public.notificacoes (
    usuario_id,
    tipo,
    titulo,
    mensagem,
    referencia_id,
    referencia_tipo,
    enviar_email,
    email_status
  )
  select
    p.id,
    'nova_solicitacao_gestor',
    p_titulo,
    p_mensagem,
    p_referencia_id,
    p_referencia_tipo,
    false,
    'nao_aplicavel'
  from public.perfis p
  where p.funcao in ('gestor', 'administrador_principal')
  on conflict do nothing;

  get diagnostics v_total = row_count;
  return v_total;
end;
$$;
