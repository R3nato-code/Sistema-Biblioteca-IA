-- Row Level Security e privilégios mínimos.
-- Toda escrita de estado ocorre por RPC/Edge Function (SECURITY DEFINER);
-- anon/authenticated recebem somente SELECT nas tabelas e EXECUTE nas RPCs permitidas.

alter table public.perfis enable row level security;
alter table public.livros enable row level security;
alter table public.exemplares enable row level security;
alter table public.emprestimos enable row level security;
alter table public.historico_emprestimos enable row level security;
alter table public.feriados enable row level security;
alter table public.notificacoes enable row level security;
alter table public.convites_gestores enable row level security;
alter table public.historico_acoes enable row level security;

-- perfis: o próprio usuário e a gestão.
drop policy if exists perfis_select on public.perfis;
create policy perfis_select on public.perfis
  for select to authenticated
  using (id = (select auth.uid()) or private.usuario_eh_gestor());

-- livros: catálogo ativo é público; a gestão vê também os inativos.
drop policy if exists livros_select_publico on public.livros;
create policy livros_select_publico on public.livros
  for select to anon, authenticated
  using (ativo = true);

drop policy if exists livros_select_gestao on public.livros;
create policy livros_select_gestao on public.livros
  for select to authenticated
  using (private.usuario_eh_gestor());

-- exemplares: gestão vê todos; usuário vê apenas exemplares vinculados aos seus empréstimos.
drop policy if exists exemplares_select on public.exemplares;
create policy exemplares_select on public.exemplares
  for select to authenticated
  using (
    private.usuario_eh_gestor()
    or private.usuario_pode_ver_exemplar(id)
  );

-- emprestimos: dono e gestão.
drop policy if exists emprestimos_select on public.emprestimos;
create policy emprestimos_select on public.emprestimos
  for select to authenticated
  using (
    usuario_id = (select auth.uid())
    or private.usuario_eh_gestor()
  );

-- historico_emprestimos: visível a quem pode ver o empréstimo correspondente.
drop policy if exists historico_emprestimos_select on public.historico_emprestimos;
create policy historico_emprestimos_select on public.historico_emprestimos
  for select to authenticated
  using (private.usuario_pode_ver_emprestimo(emprestimo_id));

-- feriados: leitura pública (cálculo de prazos e exibição no calendário).
drop policy if exists feriados_select_publico on public.feriados;
create policy feriados_select_publico on public.feriados
  for select to anon, authenticated
  using (true);

-- notificacoes: somente o destinatário.
drop policy if exists notificacoes_select on public.notificacoes;
create policy notificacoes_select on public.notificacoes
  for select to authenticated
  using (usuario_id = (select auth.uid()));

-- convites_gestores: somente o administrador principal.
drop policy if exists convites_gestores_select on public.convites_gestores;
create policy convites_gestores_select on public.convites_gestores
  for select to authenticated
  using (private.usuario_eh_administrador_principal());

-- historico_acoes: somente a gestão.
drop policy if exists historico_acoes_select on public.historico_acoes;
create policy historico_acoes_select on public.historico_acoes
  for select to authenticated
  using (private.usuario_eh_gestor());

-- ---------------------------------------------------------------------------
-- Privilégios
-- ---------------------------------------------------------------------------

-- Funções: remove EXECUTE padrão de PUBLIC e dos papéis do cliente.
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

-- Helpers privados usados em políticas RLS são executáveis por authenticated.
grant usage on schema private to authenticated, service_role;
grant execute on function private.usuario_eh_gestor() to authenticated;
grant execute on function private.usuario_eh_administrador() to authenticated;
grant execute on function private.usuario_eh_administrador_principal() to authenticated;
grant execute on function private.usuario_pode_ver_emprestimo(uuid) to authenticated;
grant execute on function private.usuario_pode_ver_exemplar(uuid) to authenticated;

-- Tabelas e sequences: sem escrita direta para anon/authenticated.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

grant select on public.livros, public.feriados to anon;
grant select on all tables in schema public to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- RPCs de catálogo e cálculo de prazos: públicas (dados não sensíveis).
grant execute on function public.consultar_catalogo(text, text, integer, integer) to anon, authenticated;
grant execute on function public.listar_exemplares_disponiveis(uuid) to anon, authenticated;
grant execute on function public.calcular_prazo_retirada(timestamptz) to anon, authenticated;
grant execute on function public.calcular_prazo_devolucao(timestamptz) to anon, authenticated;

-- RPCs operacionais e administrativas: somente usuários autenticados.
grant execute on function public.solicitar_emprestimo(uuid) to authenticated;
grant execute on function public.cancelar_solicitacao(uuid) to authenticated;
grant execute on function public.confirmar_retirada(uuid) to authenticated;
grant execute on function public.registrar_devolucao(uuid, boolean, text) to authenticated;
grant execute on function public.atualizar_meu_perfil(text, text) to authenticated;
grant execute on function public.marcar_notificacao_lida(uuid) to authenticated;
grant execute on function public.marcar_todas_notificacoes_lidas() to authenticated;
grant execute on function public.salvar_livro(uuid, jsonb) to authenticated;
grant execute on function public.definir_ativo_livro(uuid, boolean) to authenticated;
grant execute on function public.cadastrar_exemplares(uuid, integer, text) to authenticated;
grant execute on function public.definir_ativo_exemplar(uuid, boolean, text) to authenticated;
grant execute on function public.relatorio_geral() to authenticated;
grant execute on function public.alterar_funcao_usuario(uuid, text) to authenticated;
grant execute on function public.definir_bloqueio_usuario(uuid, boolean) to authenticated;
grant execute on function public.cadastrar_fechamento_excepcional(date, text) to authenticated;
grant execute on function public.remover_fechamento_excepcional(uuid) to authenticated;
grant execute on function public.criar_convite_gestor(text) to authenticated;
grant execute on function public.conceder_acesso_gestor(uuid, text) to authenticated;

-- Rotinas automáticas, fila de e-mail, sincronização e exclusão: apenas servidor.
grant execute on function public.expirar_solicitacoes() to service_role;
grant execute on function public.identificar_emprestimos_atrasados() to service_role;
grant execute on function public.gerar_lembretes_devolucao() to service_role;
grant execute on function public.reivindicar_notificacoes_email(integer) to service_role;
grant execute on function public.registrar_resultado_email(uuid, boolean, text) to service_role;
grant execute on function public.sincronizar_feriados(jsonb, integer[]) to service_role;
grant execute on function public.concluir_exclusao_conta(uuid) to service_role;

-- Novos objetos criados por migrations futuras não herdam EXECUTE para PUBLIC.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from public, anon, authenticated;
alter default privileges in schema public revoke all on sequences from public, anon, authenticated;
