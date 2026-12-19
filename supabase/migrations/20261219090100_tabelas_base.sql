-- Tabelas base do sistema.
-- Todas as datas/horas são armazenadas em TIMESTAMPTZ (instantes em UTC no PostgreSQL,
-- exibidos e calculados no fuso America/Sao_Paulo).
-- Relacionamentos históricos utilizam ON DELETE RESTRICT para preservar registros.

create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete restrict,
  nome text not null
    check (char_length(btrim(nome)) between 2 and 150),
  telefone text null
    check (telefone is null or char_length(btrim(telefone)) between 8 and 30),
  funcao text not null default 'usuario'
    check (funcao in ('usuario', 'gestor', 'administrador_principal')),
  bloqueado boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.perfis is
  'Perfis de acesso dos usuários. Criado automaticamente por trigger em auth.users com função inicial usuario.';
comment on column public.perfis.bloqueado is
  'Bloqueio administrativo: impede novas solicitações de empréstimo, preservando acesso e histórico.';

create table if not exists public.livros (
  id uuid primary key default gen_random_uuid(),
  titulo text not null
    check (char_length(btrim(titulo)) between 1 and 300),
  autor text not null
    check (char_length(btrim(autor)) between 1 and 200),
  isbn text null
    check (isbn is null or char_length(btrim(isbn)) between 1 and 32),
  editora text null
    check (editora is null or char_length(btrim(editora)) between 1 and 150),
  ano_publicacao smallint null
    check (ano_publicacao is null or ano_publicacao between 1000 and 2100),
  categoria text not null
    check (char_length(btrim(categoria)) between 1 and 100),
  descricao text null,
  imagem_url text null
    check (imagem_url is null or char_length(btrim(imagem_url)) between 1 and 2048),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.livros is
  'Registro bibliográfico das obras. Nunca é excluído pela aplicação, apenas desativado/reativado.';

create sequence if not exists public.exemplares_codigo_seq
  as bigint
  start with 1
  increment by 1
  minvalue 1
  no maxvalue
  cache 1;

create table if not exists public.exemplares (
  id uuid primary key default gen_random_uuid(),
  livro_id uuid not null references public.livros (id) on delete restrict,
  codigo text not null
    constraint exemplares_codigo_key unique
    check (char_length(btrim(codigo)) between 1 and 40),
  observacoes text null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.exemplares is
  'Unidades físicas de um livro. Códigos são gerados pelo servidor (EX-000001...) e nunca reutilizados.';

create table if not exists public.emprestimos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete restrict,
  exemplar_id uuid not null references public.exemplares (id) on delete restrict,
  situacao text not null default 'aguardando_retirada'
    check (situacao in ('aguardando_retirada', 'emprestado', 'atrasado', 'devolvido', 'cancelado')),
  solicitado_em timestamptz not null default now(),
  retirar_ate timestamptz not null,
  retirado_em timestamptz null,
  devolver_ate date null,
  devolvido_em timestamptz null,
  cancelado_em timestamptz null,
  motivo_cancelamento text null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint emprestimos_datas_por_situacao check (
    (
      situacao = 'aguardando_retirada'
      and retirado_em is null
      and devolver_ate is null
      and devolvido_em is null
      and cancelado_em is null
      and motivo_cancelamento is null
    )
    or (
      situacao in ('emprestado', 'atrasado')
      and retirado_em is not null
      and devolver_ate is not null
      and devolvido_em is null
      and cancelado_em is null
      and motivo_cancelamento is null
    )
    or (
      situacao = 'devolvido'
      and retirado_em is not null
      and devolver_ate is not null
      and devolvido_em is not null
      and cancelado_em is null
      and motivo_cancelamento is null
    )
    or (
      situacao = 'cancelado'
      and retirado_em is null
      and devolver_ate is null
      and devolvido_em is null
      and cancelado_em is not null
      and motivo_cancelamento is not null
      and char_length(btrim(motivo_cancelamento)) > 0
    )
  ),
  constraint emprestimos_datas_coerentes check (
    (retirado_em is null or retirado_em >= solicitado_em)
    and (devolvido_em is null or retirado_em is null or devolvido_em >= retirado_em)
    and (cancelado_em is null or cancelado_em >= solicitado_em)
  )
);

comment on table public.emprestimos is
  'Solicitações, retiradas, devoluções e cancelamentos. Situação alterada exclusivamente por RPC/rotinas do servidor.';
comment on column public.emprestimos.devolver_ate is
  'Data efetiva de vencimento (limite às 17h no fuso America/Sao_Paulo). Sete dias corridos contando a retirada, ajustada para o próximo dia útil.';

create table if not exists public.historico_emprestimos (
  id uuid primary key default gen_random_uuid(),
  emprestimo_id uuid not null references public.emprestimos (id) on delete restrict,
  responsavel_id uuid null references public.perfis (id) on delete restrict,
  acao text not null check (char_length(btrim(acao)) between 1 and 80),
  detalhes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

comment on table public.historico_emprestimos is
  'Eventos imutáveis do ciclo de vida dos empréstimos. UPDATE/DELETE bloqueados por trigger.';

create table if not exists public.feriados (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  nome text not null check (char_length(btrim(nome)) between 1 and 200),
  abrangencia text not null
    check (abrangencia in ('nacional', 'estadual', 'municipal', 'excepcional')),
  uf text null check (uf is null or char_length(uf) = 2),
  municipio text null check (municipio is null or char_length(btrim(municipio)) between 1 and 120),
  origem text not null default 'manual' check (char_length(btrim(origem)) between 1 and 60),
  criado_em timestamptz not null default now(),
  constraint feriados_abrangencia_coerente check (
    (abrangencia = 'nacional' and uf is null and municipio is null)
    or (abrangencia = 'estadual' and uf is not null and municipio is null)
    or (abrangencia = 'municipal' and uf is not null and municipio is not null)
    or (abrangencia = 'excepcional')
  )
);

comment on table public.feriados is
  'Feriados aplicáveis (nacionais, estaduais do PR, municipais de Ponta Grossa) e fechamentos excepcionais.';

create table if not exists public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete restrict,
  tipo text not null check (char_length(btrim(tipo)) between 1 and 80),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 200),
  mensagem text not null check (char_length(btrim(mensagem)) between 1 and 2000),
  referencia_id uuid null,
  referencia_tipo text null check (referencia_tipo is null or char_length(btrim(referencia_tipo)) between 1 and 60),
  lida boolean not null default false,
  criado_em timestamptz not null default now(),
  -- Controle interno da fila de e-mails (não utilizado diretamente pelo front-end).
  enviar_email boolean not null default false,
  email_status text not null default 'nao_aplicavel'
    check (email_status in ('nao_aplicavel', 'pendente', 'enviando', 'enviado', 'erro', 'falhou')),
  email_tentativas integer not null default 0 check (email_tentativas >= 0),
  email_tentado_em timestamptz null,
  email_enviado_em timestamptz null,
  email_erro text null
);

comment on table public.notificacoes is
  'Notificações internas de usuários e gestores, com fila de envio de e-mail para notificações destinadas a usuários.';

create table if not exists public.convites_gestores (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  criado_por uuid not null references public.perfis (id) on delete restrict,
  token_hash text not null unique check (char_length(token_hash) = 64),
  expira_em timestamptz not null,
  utilizado_em timestamptz null,
  utilizado_por uuid null references public.perfis (id) on delete restrict,
  criado_em timestamptz not null default now()
);

comment on table public.convites_gestores is
  'Convites administrativos para novos gestores. Armazena apenas o hash SHA-256 do token (nunca o token em texto puro).';

create table if not exists public.historico_acoes (
  id uuid primary key default gen_random_uuid(),
  responsavel_id uuid null references public.perfis (id) on delete restrict,
  acao text not null check (char_length(btrim(acao)) between 1 and 80),
  entidade text not null check (char_length(btrim(entidade)) between 1 and 80),
  entidade_id uuid null,
  detalhes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

comment on table public.historico_acoes is
  'Auditoria imutável de ações administrativas importantes (livros, exemplares, funções, bloqueios, convites e fechamentos).';
