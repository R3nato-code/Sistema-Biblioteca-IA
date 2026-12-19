-- Catálogo público e gestão de livros/exemplares.

create or replace function public.consultar_catalogo(
  p_busca text default null,
  p_categoria text default null,
  p_pagina integer default 1,
  p_tamanho integer default 12
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_busca text := nullif(btrim(coalesce(p_busca, '')), '');
  v_categoria text := nullif(btrim(coalesce(p_categoria, '')), '');
  v_pagina integer := least(greatest(coalesce(p_pagina, 1), 1), 1000000);
  v_tamanho integer := least(greatest(coalesce(p_tamanho, 12), 1), 48);
  v_padrao text;
  v_categorias jsonb;
  v_resultado jsonb;
begin
  if v_busca is not null then
    v_padrao := '%' || replace(
      replace(replace(v_busca, '\', '\\'), '%', '\%'),
      '_',
      '\_'
    ) || '%';
  end if;

  select coalesce(jsonb_agg(cat order by cat), '[]'::jsonb)
  into v_categorias
  from (
    select distinct btrim(l.categoria) as cat
    from public.livros l
    where l.ativo = true
      and char_length(btrim(l.categoria)) > 0
  ) s;

  with base as (
    select
      l.id,
      l.titulo,
      l.autor,
      l.isbn,
      l.editora,
      l.ano_publicacao,
      l.categoria,
      l.descricao,
      l.imagem_url,
      l.ativo,
      (
        select count(*)::integer
        from public.exemplares e
        where e.livro_id = l.id
          and e.ativo = true
      ) as exemplares_total,
      (
        select count(*)::integer
        from public.exemplares e
        where e.livro_id = l.id
          and e.ativo = true
          and not exists (
            select 1
            from public.emprestimos emp
            where emp.exemplar_id = e.id
              and emp.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
          )
      ) as exemplares_disponiveis
    from public.livros l
    where l.ativo = true
      and (v_categoria is null or l.categoria = v_categoria)
      and (
        v_busca is null
        or l.titulo ilike v_padrao escape '\'
        or l.autor ilike v_padrao escape '\'
        or l.categoria ilike v_padrao escape '\'
        or coalesce(l.isbn, '') ilike v_padrao escape '\'
      )
  ),
  total_filtrado as (
    select count(*)::integer as total from base
  )
  select jsonb_build_object(
    'itens',
    coalesce(
      (
        select jsonb_agg(to_jsonb(p) order by p.titulo, p.autor, p.id)
        from (
          select *
          from base
          order by titulo, autor, id
          offset ((v_pagina::bigint - 1) * v_tamanho)
          limit v_tamanho
        ) p
      ),
      '[]'::jsonb
    ),
    'total', (select total from total_filtrado),
    'categorias', v_categorias
  )
  into v_resultado;

  return v_resultado;
end;
$$;

create or replace function public.listar_exemplares_disponiveis(p_livro_id uuid)
returns table (
  id uuid,
  codigo text,
  observacoes text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.id,
    e.codigo,
    e.observacoes
  from public.exemplares e
  join public.livros l on l.id = e.livro_id
  where e.livro_id = p_livro_id
    and l.ativo = true
    and e.ativo = true
    and not exists (
      select 1
      from public.emprestimos emp
      where emp.exemplar_id = e.id
        and emp.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
    )
  order by e.codigo;
$$;

create or replace function public.salvar_livro(p_livro_id uuid, p_dados jsonb)
returns public.livros
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_titulo text;
  v_autor text;
  v_categoria text;
  v_isbn text;
  v_editora text;
  v_ano_txt text;
  v_ano smallint;
  v_descricao text;
  v_imagem_url text;
  v_livro public.livros%rowtype;
  v_anterior public.livros%rowtype;
  v_ano_max integer;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem cadastrar ou editar livros.'
      using errcode = '42501';
  end if;

  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then
    raise exception 'Dados do livro inválidos.' using errcode = '22023';
  end if;

  v_titulo := nullif(btrim(coalesce(p_dados ->> 'titulo', '')), '');
  v_autor := nullif(btrim(coalesce(p_dados ->> 'autor', '')), '');
  v_categoria := nullif(btrim(coalesce(p_dados ->> 'categoria', '')), '');
  v_isbn := nullif(btrim(coalesce(p_dados ->> 'isbn', '')), '');
  v_editora := nullif(btrim(coalesce(p_dados ->> 'editora', '')), '');
  v_descricao := nullif(btrim(coalesce(p_dados ->> 'descricao', '')), '');
  v_imagem_url := nullif(btrim(coalesce(p_dados ->> 'imagem_url', '')), '');
  v_ano_txt := nullif(btrim(coalesce(p_dados ->> 'ano_publicacao', '')), '');

  if v_titulo is null then
    raise exception 'Informe o título do livro.' using errcode = '22023';
  end if;
  if char_length(v_titulo) > 300 then
    raise exception 'O título deve ter no máximo 300 caracteres.' using errcode = '22023';
  end if;

  if v_autor is null then
    raise exception 'Informe o autor do livro.' using errcode = '22023';
  end if;
  if char_length(v_autor) > 200 then
    raise exception 'O autor deve ter no máximo 200 caracteres.' using errcode = '22023';
  end if;

  if v_categoria is null then
    raise exception 'Informe a categoria do livro.' using errcode = '22023';
  end if;
  if char_length(v_categoria) > 100 then
    raise exception 'A categoria deve ter no máximo 100 caracteres.' using errcode = '22023';
  end if;

  if v_isbn is not null and char_length(v_isbn) > 32 then
    raise exception 'O ISBN deve ter no máximo 32 caracteres.' using errcode = '22023';
  end if;
  if v_editora is not null and char_length(v_editora) > 150 then
    raise exception 'A editora deve ter no máximo 150 caracteres.' using errcode = '22023';
  end if;
  if v_imagem_url is not null and char_length(v_imagem_url) > 2048 then
    raise exception 'A URL da imagem é muito longa.' using errcode = '22023';
  end if;
  if v_imagem_url is not null and v_imagem_url !~* '^https?://' then
    raise exception 'A URL da imagem deve começar com http:// ou https://.' using errcode = '22023';
  end if;

  if v_ano_txt is not null then
    if v_ano_txt !~ '^[0-9]{1,4}$' then
      raise exception 'Ano de publicação inválido.' using errcode = '22023';
    end if;
    v_ano := v_ano_txt::smallint;
    v_ano_max := extract(year from (now() at time zone 'America/Sao_Paulo'))::integer + 1;
    if v_ano < 1000 or v_ano > v_ano_max then
      raise exception 'O ano de publicação deve estar entre 1000 e %.', v_ano_max
        using errcode = '22023';
    end if;
  end if;

  if v_isbn is not null and exists (
    select 1
    from public.livros l
    where lower(btrim(l.isbn)) = lower(v_isbn)
      and (p_livro_id is null or l.id <> p_livro_id)
  ) then
    raise exception 'Já existe um livro cadastrado com o ISBN informado.' using errcode = '23505';
  end if;

  if p_livro_id is null then
    insert into public.livros (
      titulo, autor, isbn, editora, ano_publicacao, categoria, descricao, imagem_url, ativo
    )
    values (
      v_titulo, v_autor, v_isbn, v_editora, v_ano, v_categoria, v_descricao, v_imagem_url, true
    )
    returning * into v_livro;

    perform private.registrar_acao_administrativa(
      auth.uid(),
      'livro_criado',
      'livro',
      v_livro.id,
      jsonb_build_object('titulo', v_livro.titulo, 'isbn', v_livro.isbn)
    );
  else
    select * into v_anterior
    from public.livros
    where id = p_livro_id
    for update;

    if not found then
      raise exception 'Livro não encontrado.' using errcode = 'P0002';
    end if;

    update public.livros
    set
      titulo = v_titulo,
      autor = v_autor,
      isbn = v_isbn,
      editora = v_editora,
      ano_publicacao = v_ano,
      categoria = v_categoria,
      descricao = v_descricao,
      imagem_url = v_imagem_url,
      atualizado_em = now()
    where id = p_livro_id
    returning * into v_livro;

    perform private.registrar_acao_administrativa(
      auth.uid(),
      'livro_atualizado',
      'livro',
      v_livro.id,
      jsonb_build_object(
        'titulo', v_livro.titulo,
        'isbn', v_livro.isbn,
        'titulo_anterior', v_anterior.titulo,
        'isbn_anterior', v_anterior.isbn
      )
    );
  end if;

  return v_livro;
end;
$$;

create or replace function public.definir_ativo_livro(p_livro_id uuid, p_ativo boolean)
returns public.livros
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_livro public.livros%rowtype;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem ativar ou desativar livros.'
      using errcode = '42501';
  end if;

  if p_livro_id is null or p_ativo is null then
    raise exception 'Livro e situação ativa/inativa são obrigatórios.' using errcode = '22023';
  end if;

  select * into v_livro
  from public.livros
  where id = p_livro_id
  for update;

  if not found then
    raise exception 'Livro não encontrado.' using errcode = 'P0002';
  end if;

  if v_livro.ativo = p_ativo then
    return v_livro;
  end if;

  if not p_ativo and exists (
    select 1
    from public.emprestimos emp
    join public.exemplares ex on ex.id = emp.exemplar_id
    where ex.livro_id = p_livro_id
      and emp.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
  ) then
    raise exception 'Não é possível desativar o livro enquanto houver solicitações ou empréstimos ativos vinculados a ele.'
      using errcode = 'P0001';
  end if;

  update public.livros
  set ativo = p_ativo, atualizado_em = now()
  where id = p_livro_id
  returning * into v_livro;

  perform private.registrar_acao_administrativa(
    auth.uid(),
    case when p_ativo then 'livro_reativado' else 'livro_desativado' end,
    'livro',
    v_livro.id,
    jsonb_build_object('titulo', v_livro.titulo, 'ativo', v_livro.ativo)
  );

  return v_livro;
end;
$$;

create or replace function public.cadastrar_exemplares(
  p_livro_id uuid,
  p_quantidade integer,
  p_observacoes text default null
)
returns setof public.exemplares
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_livro public.livros%rowtype;
  v_exemplar public.exemplares%rowtype;
  v_observacoes text := nullif(btrim(coalesce(p_observacoes, '')), '');
  v_codigo text;
  v_ids uuid[] := array[]::uuid[];
  v_i integer;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem cadastrar exemplares.'
      using errcode = '42501';
  end if;

  if p_livro_id is null then
    raise exception 'Informe o livro.' using errcode = '22023';
  end if;

  if p_quantidade is null or p_quantidade < 1 or p_quantidade > 100 then
    raise exception 'Informe uma quantidade entre 1 e 100 exemplares.' using errcode = '22023';
  end if;

  select * into v_livro
  from public.livros
  where id = p_livro_id
  for update;

  if not found then
    raise exception 'Livro não encontrado.' using errcode = 'P0002';
  end if;

  if not v_livro.ativo then
    raise exception 'Não é possível cadastrar exemplares em um livro desativado. Reative o livro primeiro.'
      using errcode = 'P0001';
  end if;

  for v_i in 1..p_quantidade loop
    v_codigo := 'EX-' || lpad(nextval('public.exemplares_codigo_seq')::text, 6, '0');

    insert into public.exemplares (livro_id, codigo, observacoes, ativo)
    values (p_livro_id, v_codigo, v_observacoes, true)
    returning * into v_exemplar;

    v_ids := array_append(v_ids, v_exemplar.id);
    return next v_exemplar;
  end loop;

  perform private.registrar_acao_administrativa(
    auth.uid(),
    'exemplares_cadastrados',
    'livro',
    p_livro_id,
    jsonb_build_object(
      'quantidade', p_quantidade,
      'exemplares_ids', to_jsonb(v_ids),
      'observacoes', v_observacoes
    )
  );

  return;
end;
$$;

create or replace function public.definir_ativo_exemplar(
  p_exemplar_id uuid,
  p_ativo boolean,
  p_observacao text default null
)
returns public.exemplares
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exemplar public.exemplares%rowtype;
  v_obs text := nullif(btrim(coalesce(p_observacao, '')), '');
  v_nova_obs text;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem ativar ou desativar exemplares.'
      using errcode = '42501';
  end if;

  if p_exemplar_id is null or p_ativo is null then
    raise exception 'Exemplar e situação ativa/inativa são obrigatórios.' using errcode = '22023';
  end if;

  select * into v_exemplar
  from public.exemplares
  where id = p_exemplar_id
  for update;

  if not found then
    raise exception 'Exemplar não encontrado.' using errcode = 'P0002';
  end if;

  if v_exemplar.ativo = p_ativo then
    return v_exemplar;
  end if;

  if not p_ativo then
    if v_obs is null then
      raise exception 'Informe o motivo da desativação do exemplar.' using errcode = '22023';
    end if;

    if exists (
      select 1
      from public.emprestimos emp
      where emp.exemplar_id = p_exemplar_id
        and emp.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
    ) then
      raise exception 'Não é possível desativar um exemplar com solicitação ou empréstimo ativo. Resolva a operação antes de desativá-lo.'
        using errcode = 'P0001';
    end if;

    v_nova_obs := case
      when v_exemplar.observacoes is null or btrim(v_exemplar.observacoes) = ''
        then v_obs
      else v_exemplar.observacoes || E'\n' || v_obs
    end;

    update public.exemplares
    set ativo = false, observacoes = v_nova_obs, atualizado_em = now()
    where id = p_exemplar_id
    returning * into v_exemplar;

    perform private.registrar_acao_administrativa(
      auth.uid(),
      'exemplar_desativado',
      'exemplar',
      v_exemplar.id,
      jsonb_build_object(
        'codigo', v_exemplar.codigo,
        'livro_id', v_exemplar.livro_id,
        'motivo', v_obs
      )
    );
  else
    -- Reativação preserva integralmente as observações anteriores (motivo do dano/perda).
    update public.exemplares
    set ativo = true, atualizado_em = now()
    where id = p_exemplar_id
    returning * into v_exemplar;

    perform private.registrar_acao_administrativa(
      auth.uid(),
      'exemplar_reativado',
      'exemplar',
      v_exemplar.id,
      jsonb_build_object(
        'codigo', v_exemplar.codigo,
        'livro_id', v_exemplar.livro_id
      )
    );
  end if;

  return v_exemplar;
end;
$$;
