-- Perfil, notificações, relatórios, usuários, feriados, convites de gestor,
-- fila de e-mails, sincronização de feriados e exclusão de conta.

create or replace function public.atualizar_meu_perfil(
  p_nome text,
  p_telefone text default null
)
returns public.perfis
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_nome text := nullif(btrim(coalesce(p_nome, '')), '');
  v_telefone text := nullif(btrim(coalesce(p_telefone, '')), '');
  v_digitos text;
  v_perfil public.perfis%rowtype;
begin
  if v_usuario_id is null then
    raise exception 'É necessário estar autenticado para atualizar o perfil.'
      using errcode = '42501';
  end if;

  if v_nome is null then
    raise exception 'Informe seu nome.' using errcode = '22023';
  end if;
  if char_length(v_nome) < 2 or char_length(v_nome) > 120 then
    raise exception 'O nome deve ter entre 2 e 120 caracteres.' using errcode = '22023';
  end if;

  if v_telefone is not null then
    if char_length(v_telefone) > 30 then
      raise exception 'O telefone deve ter no máximo 30 caracteres.' using errcode = '22023';
    end if;
    if v_telefone !~ '^[0-9+().[:space:]-]+$' then
      raise exception 'Telefone inválido. Use apenas números, espaços e os símbolos + ( ) - .'
        using errcode = '22023';
    end if;
    v_digitos := regexp_replace(v_telefone, '[^0-9]', '', 'g');
    if char_length(v_digitos) < 8 or char_length(v_digitos) > 15 then
      raise exception 'Telefone inválido. Informe entre 8 e 15 dígitos.' using errcode = '22023';
    end if;
  end if;

  update public.perfis
  set
    nome = v_nome,
    telefone = v_telefone,
    atualizado_em = now()
  where id = v_usuario_id
  returning * into v_perfil;

  if not found then
    raise exception 'Perfil não encontrado.' using errcode = 'P0002';
  end if;

  return v_perfil;
end;
$$;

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
  set lida = true, lida_em = coalesce(lida_em, now())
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
  set lida = true, lida_em = now()
  where usuario_id = v_usuario_id
    and lida = false;

  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

create or replace function public.relatorio_geral()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_exemplares_ativos integer;
  v_exemplares_disponiveis integer;
  v_resultado jsonb;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem acessar relatórios.'
      using errcode = '42501';
  end if;

  select
    (count(*) filter (where e.ativo))::integer,
    (count(*) filter (
      where e.ativo
        and l.ativo
        and not exists (
          select 1
          from public.emprestimos emp
          where emp.exemplar_id = e.id
            and emp.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
        )
    ))::integer
  into v_exemplares_ativos, v_exemplares_disponiveis
  from public.exemplares e
  join public.livros l on l.id = e.livro_id;

  select jsonb_build_object(
    'total_livros_ativos', (
      select count(*)::integer from public.livros where ativo = true
    ),
    'total_livros_inativos', (
      select count(*)::integer from public.livros where ativo = false
    ),
    'total_exemplares_ativos', v_exemplares_ativos,
    'total_exemplares_inativos', (
      select count(*)::integer from public.exemplares where ativo = false
    ),
    'total_exemplares_disponiveis', v_exemplares_disponiveis,
    'total_exemplares_indisponiveis', v_exemplares_ativos - v_exemplares_disponiveis,
    'emprestimos', (
      select jsonb_build_object(
        'aguardando_retirada', (count(*) filter (where situacao = 'aguardando_retirada'))::integer,
        'emprestado', (count(*) filter (where situacao = 'emprestado'))::integer,
        'atrasado', (count(*) filter (where situacao = 'atrasado'))::integer,
        'devolvido', (count(*) filter (where situacao = 'devolvido'))::integer,
        'cancelado', (count(*) filter (where situacao = 'cancelado'))::integer
      )
      from public.emprestimos
    ),
    'mais_emprestados', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'livro_id', r.livro_id,
            'titulo', r.titulo,
            'autor', r.autor,
            'total_emprestimos', r.total_emprestimos
          )
          order by r.total_emprestimos desc, r.titulo, r.livro_id
        )
        from (
          select
            l.id as livro_id,
            l.titulo,
            l.autor,
            count(*)::integer as total_emprestimos
          from public.emprestimos emp
          join public.exemplares e on e.id = emp.exemplar_id
          join public.livros l on l.id = e.livro_id
          where emp.situacao in ('emprestado', 'atrasado', 'devolvido')
          group by l.id, l.titulo, l.autor
          order by count(*) desc, l.titulo, l.id
          limit 10
        ) r
      ),
      '[]'::jsonb
    )
  )
  into v_resultado;

  return v_resultado;
end;
$$;

create or replace function public.alterar_funcao_usuario(
  p_usuario_id uuid,
  p_funcao text
)
returns public.perfis
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_funcao text := nullif(btrim(coalesce(p_funcao, '')), '');
  v_funcao_anterior text;
  v_alvo public.perfis%rowtype;
begin
  if not private.usuario_eh_administrador_principal() then
    raise exception 'Apenas o administrador principal pode alterar funções de usuários.'
      using errcode = '42501';
  end if;

  if p_usuario_id is null then
    raise exception 'Usuário não informado.' using errcode = '22023';
  end if;

  if v_funcao is null or v_funcao not in ('usuario', 'gestor', 'administrador', 'administrador_principal') then
    raise exception 'Função inválida.' using errcode = '22023';
  end if;

  if p_usuario_id = v_admin_id then
    raise exception 'Você não pode alterar a sua própria função.' using errcode = 'P0001';
  end if;

  -- Bloqueia todos os administradores principais para impedir remoção concorrente do último admin.
  perform 1
  from public.perfis
  where funcao = 'administrador_principal'
  order by id
  for update;

  select * into v_alvo
  from public.perfis
  where id = p_usuario_id
  for update;

  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  if v_alvo.funcao = v_funcao then
    return v_alvo;
  end if;

  if v_alvo.funcao = 'administrador_principal' and not exists (
    select 1
    from public.perfis p
    where p.funcao = 'administrador_principal'
      and p.id <> p_usuario_id
  ) then
    raise exception 'Não é possível remover a função do último administrador principal.'
      using errcode = 'P0001';
  end if;

  v_funcao_anterior := v_alvo.funcao;

  update public.perfis
  set funcao = v_funcao, atualizado_em = now()
  where id = p_usuario_id
  returning * into v_alvo;

  perform private.registrar_acao_administrativa(
    v_admin_id,
    'funcao_usuario_alterada',
    'perfil',
    p_usuario_id,
    jsonb_build_object('funcao_anterior', v_funcao_anterior, 'funcao_nova', v_funcao)
  );

  return v_alvo;
end;
$$;

create or replace function public.definir_bloqueio_usuario(
  p_usuario_id uuid,
  p_bloqueado boolean
)
returns public.perfis
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_alvo public.perfis%rowtype;
  v_anterior boolean;
begin
  -- Requisitos 3.5: gestor ou administrador podem bloquear novas solicitações.
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem bloquear ou desbloquear usuários.'
      using errcode = '42501';
  end if;

  if p_usuario_id is null or p_bloqueado is null then
    raise exception 'Usuário e situação de bloqueio são obrigatórios.' using errcode = '22023';
  end if;

  if p_bloqueado and p_usuario_id = v_admin_id then
    raise exception 'Você não pode bloquear a sua própria conta.' using errcode = 'P0001';
  end if;

  select * into v_alvo
  from public.perfis
  where id = p_usuario_id
  for update;

  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  v_anterior := v_alvo.bloqueado;

  if v_anterior = p_bloqueado then
    return v_alvo;
  end if;

  update public.perfis
  set bloqueado = p_bloqueado, atualizado_em = now()
  where id = p_usuario_id
  returning * into v_alvo;

  perform private.registrar_acao_administrativa(
    v_admin_id,
    case when p_bloqueado then 'usuario_bloqueado' else 'usuario_desbloqueado' end,
    'perfil',
    p_usuario_id,
    jsonb_build_object('bloqueado_anterior', v_anterior, 'bloqueado_novo', p_bloqueado)
  );

  return v_alvo;
end;
$$;

create or replace function public.cadastrar_fechamento_excepcional(
  p_data date,
  p_nome text
)
returns public.feriados
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text := nullif(btrim(coalesce(p_nome, '')), '');
  v_feriado public.feriados%rowtype;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem cadastrar fechamentos excepcionais.'
      using errcode = '42501';
  end if;

  if p_data is null then
    raise exception 'Informe a data do fechamento.' using errcode = '22023';
  end if;

  if v_nome is null then
    raise exception 'Informe uma descrição para o fechamento.' using errcode = '22023';
  end if;
  if char_length(v_nome) > 200 then
    raise exception 'A descrição do fechamento deve ter no máximo 200 caracteres.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.feriados f
    where f.data = p_data
      and f.abrangencia = 'excepcional'
  ) then
    raise exception 'Já existe um fechamento excepcional cadastrado para esta data.'
      using errcode = '23505';
  end if;

  begin
    insert into public.feriados (data, nome, abrangencia, origem)
    values (p_data, v_nome, 'excepcional', 'manual')
    returning * into v_feriado;
  exception
    when unique_violation then
      raise exception 'Já existe um fechamento cadastrado com estes dados.' using errcode = '23505';
  end;

  perform private.registrar_acao_administrativa(
    auth.uid(),
    'fechamento_excepcional_cadastrado',
    'feriado',
    v_feriado.id,
    jsonb_build_object('data', v_feriado.data, 'nome', v_feriado.nome)
  );

  return v_feriado;
end;
$$;

create or replace function public.remover_fechamento_excepcional(p_feriado_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feriado public.feriados%rowtype;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem remover fechamentos excepcionais.'
      using errcode = '42501';
  end if;

  if p_feriado_id is null then
    raise exception 'Fechamento não informado.' using errcode = '22023';
  end if;

  select * into v_feriado
  from public.feriados
  where id = p_feriado_id
  for update;

  if not found then
    raise exception 'Fechamento não encontrado.' using errcode = 'P0002';
  end if;

  if v_feriado.abrangencia <> 'excepcional' or v_feriado.origem <> 'manual' then
    raise exception 'Somente fechamentos excepcionais cadastrados manualmente podem ser removidos.'
      using errcode = 'P0001';
  end if;

  delete from public.feriados where id = v_feriado.id;

  perform private.registrar_acao_administrativa(
    auth.uid(),
    'fechamento_excepcional_removido',
    'feriado',
    v_feriado.id,
    jsonb_build_object('data', v_feriado.data, 'nome', v_feriado.nome)
  );
end;
$$;

create or replace function public.criar_convite_gestor(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_email text := lower(nullif(btrim(coalesce(p_email, '')), ''));
  v_token text;
  v_hash text;
  v_convite public.convites_gestores%rowtype;
begin
  if not private.usuario_eh_administrador_principal() then
    raise exception 'Apenas o administrador principal pode gerar convites de gestor.'
      using errcode = '42501';
  end if;

  if v_email is null
     or char_length(v_email) > 254
     or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Informe um e-mail válido.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from auth.users u
    where lower(u.email) = v_email
  ) then
    raise exception 'Já existe uma conta cadastrada com este e-mail. Altere a função do usuário diretamente.'
      using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.convites_gestores c
    where lower(c.email) = v_email
      and c.utilizado_em is null
      and c.expira_em > now()
  ) then
    raise exception 'Já existe um convite pendente para este e-mail.' using errcode = 'P0001';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_hash := encode(pg_catalog.sha256(convert_to(v_token, 'UTF8')), 'hex');

  insert into public.convites_gestores (email, criado_por, token_hash, expira_em)
  values (v_email, v_admin_id, v_hash, now() + interval '7 days')
  returning * into v_convite;

  perform private.registrar_acao_administrativa(
    v_admin_id,
    'convite_gestor_criado',
    'convite_gestor',
    v_convite.id,
    jsonb_build_object('expira_em', v_convite.expira_em)
  );

  return jsonb_build_object(
    'convite_id', v_convite.id,
    'email', v_convite.email,
    'token', v_token,
    'expira_em', v_convite.expira_em
  );
end;
$$;

create or replace function public.conceder_acesso_gestor(
  p_usuario_id uuid,
  p_token text
)
returns public.perfis
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_token text := nullif(btrim(coalesce(p_token, '')), '');
  v_hash text;
  v_convite public.convites_gestores%rowtype;
  v_alvo public.perfis%rowtype;
  v_email_auth text;
  v_nova_funcao text;
begin
  if not private.usuario_eh_administrador_principal() then
    raise exception 'Apenas o administrador principal pode conceder acesso de gestor.'
      using errcode = '42501';
  end if;

  if p_usuario_id is null or v_token is null then
    raise exception 'Usuário e token do convite são obrigatórios.' using errcode = '22023';
  end if;

  v_hash := encode(pg_catalog.sha256(convert_to(v_token, 'UTF8')), 'hex');

  select * into v_convite
  from public.convites_gestores
  where token_hash = v_hash
  for update;

  if not found then
    raise exception 'Convite inválido.' using errcode = 'P0001';
  end if;

  if v_convite.utilizado_em is not null then
    raise exception 'Este convite já foi utilizado.' using errcode = 'P0001';
  end if;

  if v_convite.expira_em < now() then
    raise exception 'Este convite expirou. Solicite um novo convite ao administrador principal.'
      using errcode = 'P0001';
  end if;

  select * into v_alvo
  from public.perfis
  where id = p_usuario_id
  for update;

  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  select lower(u.email) into v_email_auth
  from auth.users u
  where u.id = p_usuario_id;

  if v_email_auth is null or v_email_auth <> lower(v_convite.email) then
    raise exception 'Este convite não pertence ao e-mail do usuário informado.'
      using errcode = 'P0001';
  end if;

  -- Nunca rebaixa um administrador principal; gestor/administrador permanecem como estão.
  v_nova_funcao := case
    when v_alvo.funcao = 'administrador_principal' then 'administrador_principal'
    else 'gestor'
  end;

  update public.convites_gestores
  set utilizado_em = now(), utilizado_por = p_usuario_id
  where id = v_convite.id;

  update public.perfis
  set funcao = v_nova_funcao, atualizado_em = now()
  where id = p_usuario_id
  returning * into v_alvo;

  perform private.registrar_acao_administrativa(
    v_admin_id,
    'acesso_gestor_concedido',
    'perfil',
    p_usuario_id,
    jsonb_build_object('convite_id', v_convite.id, 'funcao_nova', v_nova_funcao)
  );

  return v_alvo;
end;
$$;

-- Fila transacional de e-mails: reivindica notificações pendentes/erro há mais de 5 min
-- ou envios travados há mais de 10 min, incrementando tentativas atomicamente.
create or replace function public.reivindicar_notificacoes_email(p_limite integer default 20)
returns table (
  id uuid,
  email text,
  nome text,
  titulo text,
  mensagem text,
  tipo text,
  tentativas integer
)
language sql
security definer
set search_path = ''
as $$
  with candidatas as (
    select n.id
    from public.notificacoes n
    join auth.users u on u.id = n.usuario_id
    where n.enviar_email = true
      and u.email is not null
      and n.email_tentativas < 5
      and (
        (
          n.email_status in ('pendente', 'erro')
          and (n.email_tentado_em is null or n.email_tentado_em <= now() - interval '5 minutes')
        )
        or (
          n.email_status = 'enviando'
          and n.email_tentado_em is not null
          and n.email_tentado_em <= now() - interval '10 minutes'
        )
      )
    order by n.criado_em, n.id
    limit least(greatest(coalesce(p_limite, 20), 1), 100)
    for update of n skip locked
  ),
  atualizadas as (
    update public.notificacoes n
    set
      email_status = 'enviando',
      email_tentativas = n.email_tentativas + 1,
      email_tentado_em = now(),
      email_erro = null
    from candidatas c
    where n.id = c.id
    returning n.id, n.usuario_id, n.titulo, n.mensagem, n.tipo, n.criado_em, n.email_tentativas
  )
  select
    a.id,
    u.email::text,
    coalesce(p.nome, 'Usuário') as nome,
    a.titulo,
    a.mensagem,
    a.tipo,
    a.email_tentativas
  from atualizadas a
  join auth.users u on u.id = a.usuario_id
  left join public.perfis p on p.id = a.usuario_id
  order by a.criado_em, a.id;
$$;

create or replace function public.registrar_resultado_email(
  p_notificacao_id uuid,
  p_sucesso boolean,
  p_erro text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_notificacao_id is null then
    raise exception 'Notificação não informada.' using errcode = '22023';
  end if;

  if coalesce(p_sucesso, false) then
    update public.notificacoes
    set
      email_status = 'enviado',
      email_enviado_em = now(),
      email_erro = null
    where id = p_notificacao_id;
  else
    update public.notificacoes
    set
      email_status = case when email_tentativas >= 5 then 'falhou' else 'erro' end,
      email_erro = left(
        coalesce(nullif(btrim(coalesce(p_erro, '')), ''), 'Falha no envio do e-mail.'),
        1000
      )
    where id = p_notificacao_id;
  end if;
end;
$$;

-- Sincronização de feriados oficiais: preserva registros manuais e excepcionais.
create or replace function public.sincronizar_feriados(
  p_feriados jsonb,
  p_anos integer[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_ano integer;
  v_data_txt text;
  v_data date;
  v_nome text;
  v_abrangencia text;
  v_uf text;
  v_municipio text;
  v_linhas integer;
  v_total integer := 0;
begin
  if p_feriados is null or jsonb_typeof(p_feriados) <> 'array' then
    raise exception 'Lista de feriados inválida.' using errcode = '22023';
  end if;

  if p_anos is null or array_length(p_anos, 1) is null then
    raise exception 'Informe os anos a sincronizar.' using errcode = '22023';
  end if;

  foreach v_ano in array p_anos loop
    if v_ano < 2000 or v_ano > 2100 then
      raise exception 'Ano inválido para sincronização: %.', v_ano using errcode = '22023';
    end if;

    delete from public.feriados f
    where f.origem = 'date-holidays'
      and extract(year from f.data)::integer = v_ano;
  end loop;

  for v_item in
    select value from jsonb_array_elements(p_feriados)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Item de feriado inválido.' using errcode = '22023';
    end if;

    v_data_txt := nullif(btrim(coalesce(v_item ->> 'data', '')), '');
    if v_data_txt is null or v_data_txt !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Data de feriado inválida: %', coalesce(v_data_txt, 'vazio')
        using errcode = '22023';
    end if;

    begin
      v_data := v_data_txt::date;
    exception
      when others then
        raise exception 'Data de feriado inválida: %', v_data_txt using errcode = '22023';
    end;

    if extract(year from v_data)::integer <> all(p_anos) then
      raise exception 'O feriado % não pertence aos anos informados para sincronização.', v_data
        using errcode = '22023';
    end if;

    v_nome := nullif(btrim(coalesce(v_item ->> 'nome', '')), '');
    if v_nome is null or char_length(v_nome) > 200 then
      raise exception 'Nome de feriado inválido.' using errcode = '22023';
    end if;

    v_abrangencia := nullif(btrim(coalesce(v_item ->> 'abrangencia', '')), '');
    if v_abrangencia is null
       or v_abrangencia not in ('nacional', 'estadual', 'municipal') then
      raise exception 'Abrangência de feriado inválida: %', coalesce(v_abrangencia, 'vazia')
        using errcode = '22023';
    end if;

    if v_abrangencia = 'nacional' then
      v_uf := null;
      v_municipio := null;
    elsif v_abrangencia = 'estadual' then
      v_uf := upper(nullif(btrim(coalesce(v_item ->> 'uf', '')), ''));
      v_municipio := null;
      if v_uf is null or char_length(v_uf) <> 2 then
        raise exception 'UF inválida para feriado estadual.' using errcode = '22023';
      end if;
    else
      v_uf := upper(nullif(btrim(coalesce(v_item ->> 'uf', '')), ''));
      v_municipio := nullif(btrim(coalesce(v_item ->> 'municipio', '')), '');
      if v_uf is null or char_length(v_uf) <> 2 or v_municipio is null then
        raise exception 'UF e município são obrigatórios para feriado municipal.'
          using errcode = '22023';
      end if;
    end if;

    insert into public.feriados (data, nome, abrangencia, uf, municipio, origem)
    values (v_data, v_nome, v_abrangencia, v_uf, v_municipio, 'date-holidays')
    on conflict do nothing;

    get diagnostics v_linhas = row_count;
    v_total := v_total + v_linhas;
  end loop;

  return v_total;
end;
$$;

-- Chamada apenas pelo servidor (service_role), após o cliente autenticado confirmar
-- a exclusão. Anonimiza dados pessoais, preserva histórico operacional e encerra sessões.
create or replace function public.concluir_exclusao_conta(p_usuario_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfis%rowtype;
  v_nome_antigo text;
  v_ja_anonimizado boolean;
begin
  if p_usuario_id is null then
    raise exception 'Usuário não informado.' using errcode = '22023';
  end if;

  select * into v_perfil
  from public.perfis
  where id = p_usuario_id
  for update;

  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.emprestimos e
    where e.usuario_id = p_usuario_id
      and e.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
  ) then
    raise exception 'Não é possível excluir a conta enquanto houver solicitação aguardando retirada ou empréstimo em andamento.'
      using errcode = 'P0001';
  end if;

  v_nome_antigo := v_perfil.nome;
  v_ja_anonimizado := v_perfil.nome = 'Usuário excluído'
    and v_perfil.telefone is null
    and v_perfil.bloqueado = true
    and v_perfil.funcao = 'usuario';

  if not v_ja_anonimizado then
    update public.perfis
    set
      nome = 'Usuário excluído',
      telefone = null,
      funcao = 'usuario',
      bloqueado = true,
      atualizado_em = now()
    where id = p_usuario_id;

    -- Remove o nome antigo de notificações enviadas a terceiros (ex.: avisos a gestores).
    if v_nome_antigo is not null and v_nome_antigo <> '' then
      update public.notificacoes n
      set mensagem = replace(n.mensagem, v_nome_antigo, 'Usuário excluído')
      where n.usuario_id <> p_usuario_id
        and position(v_nome_antigo in n.mensagem) > 0;
    end if;

    -- Convites eventualmente vinculados ao usuário são preservados/consumidos.
    update public.convites_gestores c
    set utilizado_em = coalesce(c.utilizado_em, now())
    where c.utilizado_por = p_usuario_id
      and c.utilizado_em is null;

    perform private.registrar_acao_administrativa(
      null,
      'conta_usuario_excluida',
      'perfil',
      p_usuario_id,
      jsonb_build_object(
        'origem', 'solicitacao_propria',
        'funcao_anterior', v_perfil.funcao,
        'bloqueado_anterior', v_perfil.bloqueado
      )
    );
  end if;

  delete from auth.refresh_tokens rt where rt.user_id = p_usuario_id;
  delete from auth.sessions s where s.user_id = p_usuario_id;
end;
$$;
