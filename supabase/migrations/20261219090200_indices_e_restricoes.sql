-- Índices, restrições únicas parciais e índices de busca textual.

-- Regra crítica: no máximo uma operação ativa por usuário.
create unique index if not exists emprestimo_ativo_por_usuario
  on public.emprestimos (usuario_id)
  where situacao in ('aguardando_retirada', 'emprestado', 'atrasado');

-- Regra crítica: no máximo uma operação ativa por exemplar.
create unique index if not exists emprestimo_ativo_por_exemplar
  on public.emprestimos (exemplar_id)
  where situacao in ('aguardando_retirada', 'emprestado', 'atrasado');

-- ISBN único quando informado (comparação sem diferenciar maiúsculas/espaços nas bordas).
create unique index if not exists livros_isbn_unico
  on public.livros (lower(btrim(isbn)))
  where isbn is not null;

-- Chaves estrangeiras e consultas operacionais.
create index if not exists emprestimos_usuario_id_idx
  on public.emprestimos (usuario_id);
create index if not exists emprestimos_exemplar_id_idx
  on public.emprestimos (exemplar_id);
create index if not exists emprestimos_situacao_idx
  on public.emprestimos (situacao);
create index if not exists emprestimos_solicitado_em_idx
  on public.emprestimos (solicitado_em desc);
create index if not exists emprestimos_retirar_ate_pendentes_idx
  on public.emprestimos (retirar_ate)
  where situacao = 'aguardando_retirada';
create index if not exists emprestimos_devolver_ate_ativos_idx
  on public.emprestimos (devolver_ate)
  where situacao in ('emprestado', 'atrasado');

create index if not exists exemplares_livro_id_idx
  on public.exemplares (livro_id);
create index if not exists exemplares_livro_ativo_idx
  on public.exemplares (livro_id)
  where ativo;

create index if not exists historico_emprestimos_emprestimo_id_idx
  on public.historico_emprestimos (emprestimo_id, criado_em);
create index if not exists historico_emprestimos_responsavel_id_idx
  on public.historico_emprestimos (responsavel_id);

create index if not exists historico_acoes_entidade_idx
  on public.historico_acoes (entidade, entidade_id);
create index if not exists historico_acoes_responsavel_id_idx
  on public.historico_acoes (responsavel_id);
create index if not exists historico_acoes_criado_em_idx
  on public.historico_acoes (criado_em desc);

create index if not exists notificacoes_usuario_criado_em_idx
  on public.notificacoes (usuario_id, criado_em desc);
create index if not exists notificacoes_nao_lidas_idx
  on public.notificacoes (usuario_id)
  where not lida;
create index if not exists notificacoes_fila_email_idx
  on public.notificacoes (criado_em)
  where enviar_email and email_status in ('pendente', 'erro', 'enviando');

-- Evita duplicidade de eventos notificados para a mesma referência.
create unique index if not exists notificacoes_evento_unico
  on public.notificacoes (usuario_id, tipo, referencia_id)
  where referencia_id is not null;

create index if not exists convites_gestores_email_idx
  on public.convites_gestores (lower(btrim(email)));
create index if not exists convites_gestores_expira_em_idx
  on public.convites_gestores (expira_em)
  where utilizado_em is null;

create index if not exists feriados_data_idx
  on public.feriados (data);
create index if not exists perfis_funcao_idx
  on public.perfis (funcao);

-- Evita duplicidade da mesma ocorrência de feriado/fechamento.
create unique index if not exists feriados_ocorrencia_unica
  on public.feriados (
    data,
    lower(btrim(nome)),
    abrangencia,
    coalesce(uf, ''),
    coalesce(municipio, '')
  );

-- Busca textual case-insensitive no catálogo e na gestão de usuários.
create index if not exists livros_titulo_trgm_idx
  on public.livros using gin (titulo extensions.gin_trgm_ops);
create index if not exists livros_autor_trgm_idx
  on public.livros using gin (autor extensions.gin_trgm_ops);
create index if not exists livros_categoria_trgm_idx
  on public.livros using gin (categoria extensions.gin_trgm_ops);
create index if not exists livros_isbn_trgm_idx
  on public.livros using gin (isbn extensions.gin_trgm_ops);
create index if not exists livros_titulo_ordenacao_idx
  on public.livros (titulo);

create index if not exists perfis_nome_trgm_idx
  on public.perfis using gin (nome extensions.gin_trgm_ops);
create index if not exists perfis_telefone_trgm_idx
  on public.perfis using gin (telefone extensions.gin_trgm_ops);
