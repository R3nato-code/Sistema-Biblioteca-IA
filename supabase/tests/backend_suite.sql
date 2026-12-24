-- Suíte integrada de testes do back-end (executa em transação e faz rollback ao final).
-- Uso: npx supabase db query --remote --yes -f supabase/tests/backend_suite.sql
-- Ao final, a exceção com mensagem SUITE_OK aborta a transação e desfaz todos os dados de teste.
do $$
declare
  v_admin uuid := 'a0000000-0000-4000-8000-000000000001';
  v_gestor uuid := 'a0000000-0000-4000-8000-000000000002';
  v_user1 uuid := 'a0000000-0000-4000-8000-000000000003';
  v_user2 uuid := 'a0000000-0000-4000-8000-000000000004';
  v_novo_gestor uuid := 'a0000000-0000-4000-8000-000000000005';
  v_u record;
  v_log text := '';
  v_cnt bigint;
  v_livro public.livros%rowtype;
  v_ex_ids uuid[];
  v_ex1 uuid;
  v_ex2 uuid;
  v_emp public.emprestimos%rowtype;
  v_emp2 public.emprestimos%rowtype;
  v_emp3 public.emprestimos%rowtype;
  v_emp4 public.emprestimos%rowtype;
  v_emp5 public.emprestimos%rowtype;
  v_ex public.exemplares%rowtype;
  v_notif public.notificacoes%rowtype;
  v_json jsonb;
  v_token text;
  v_convite jsonb;
  v_hoje_sp date;
  v_feriado public.feriados%rowtype;
  v_count integer;
begin
  -- 0. Usuários de teste e trigger de criação de perfil.
  for v_u in
    select * from (values
      (v_admin, 'admin-teste@example.com', 'Admin Teste'),
      (v_gestor, 'gestor-teste@example.com', 'Gestor Teste'),
      (v_user1, 'user1-teste@example.com', 'Usuario Um'),
      (v_user2, 'user2-teste@example.com', 'Usuario Dois')
    ) as t(id, email, nome)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000'::uuid,
      v_u.id, 'authenticated', 'authenticated', v_u.email, '',
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('nome', v_u.nome), now(), now(), '', '', '', ''
    );
  end loop;

  select count(*) into v_cnt
  from public.perfis
  where id in (v_admin, v_gestor, v_user1, v_user2)
    and funcao = 'usuario' and bloqueado = false and nome <> 'Usuário excluído';
  if v_cnt <> 4 then
    raise exception 'FALHA 0: trigger de perfil não criou 4 perfis (obtido %)', v_cnt using errcode = 'ZZ999';
  end if;
  update public.perfis set funcao = 'administrador_principal' where id = v_admin;
  update public.perfis set funcao = 'gestor' where id = v_gestor;
  v_log := v_log || '[0 ok] ';

  -- 1. Prazos: segunda 21/12/2026 e sábado 19/12/2026.
  if public.calcular_prazo_retirada('2026-12-21 10:00:00-03') <> '2026-12-22 17:00:00-03'::timestamptz then
    raise exception 'FALHA 1a: retirada segunda 10h = %', public.calcular_prazo_retirada('2026-12-21 10:00:00-03') using errcode = 'ZZ999';
  end if;
  if public.calcular_prazo_retirada('2026-12-21 17:00:00-03') <> '2026-12-23 17:00:00-03'::timestamptz then
    raise exception 'FALHA 1b: retirada segunda 17h = %', public.calcular_prazo_retirada('2026-12-21 17:00:00-03') using errcode = 'ZZ999';
  end if;
  if public.calcular_prazo_retirada('2026-12-19 10:00:00-03') <> '2026-12-22 17:00:00-03'::timestamptz then
    raise exception 'FALHA 1c: retirada sábado = %', public.calcular_prazo_retirada('2026-12-19 10:00:00-03') using errcode = 'ZZ999';
  end if;
  if public.calcular_prazo_devolucao('2026-12-21 10:00:00-03') <> '2026-12-28'::date then
    raise exception 'FALHA 1d: devolução segunda = %', public.calcular_prazo_devolucao('2026-12-21 10:00:00-03') using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[1 prazos ok] ';

  -- 2. Catálogo/livros/exemplares e feriado excepcional.
  perform set_config('request.jwt.claim.sub', v_gestor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_gestor::text, 'role', 'authenticated')::text, true);

  v_livro := public.salvar_livro(null, jsonb_build_object(
    'titulo', 'Livro de Teste', 'autor', 'Autor Teste', 'categoria', 'Testes',
    'isbn', 'TESTE-ISBN-123', 'editora', 'Editora Teste', 'ano_publicacao', 2020,
    'numero_paginas', 320, 'descricao', 'Livro criado em teste'
  ));
  if v_livro.id is null or not v_livro.ativo or v_livro.numero_paginas <> 320 then
    raise exception 'FALHA 2a: salvar_livro não retornou livro ativo com páginas' using errcode = 'ZZ999';
  end if;
  begin
    perform public.salvar_livro(null, jsonb_build_object(
      'titulo', 'Outro Livro', 'autor', 'Outro Autor', 'categoria', 'Testes',
      'isbn', 'teste-isbn-123', 'numero_paginas', 200
    ));
    raise exception 'FALHA 2b: ISBN duplicado aceito' using errcode = 'ZZ999';
  exception
    when sqlstate '23505' then null;
  end;
  begin
    perform public.salvar_livro(null, jsonb_build_object(
      'titulo', 'Livro Sem Páginas', 'autor', 'Outro Autor', 'categoria', 'Testes'
    ));
    raise exception 'FALHA 2b2: número de páginas ausente aceito' using errcode = 'ZZ999';
  exception
    when sqlstate '22023' then null;
  end;
  begin
    perform public.salvar_livro(null, jsonb_build_object(
      'titulo', 'Livro Páginas Inválidas', 'autor', 'Outro Autor', 'categoria', 'Testes',
      'numero_paginas', 0
    ));
    raise exception 'FALHA 2b3: número de páginas inválido aceito' using errcode = 'ZZ999';
  exception
    when sqlstate '22023' then null;
  end;

  select array_agg(id order by codigo) into v_ex_ids
  from public.cadastrar_exemplares(v_livro.id, 2, 'Exemplares iniciais');
  if coalesce(array_length(v_ex_ids, 1), 0) <> 2 then
    raise exception 'FALHA 2c: cadastrar_exemplares não criou 2 exemplares' using errcode = 'ZZ999';
  end if;
  v_ex1 := v_ex_ids[1];
  v_ex2 := v_ex_ids[2];

  v_feriado := public.cadastrar_fechamento_excepcional('2026-12-22'::date, 'Fechamento de teste');
  if public.calcular_prazo_retirada('2026-12-21 10:00:00-03') <> '2026-12-23 17:00:00-03'::timestamptz then
    raise exception 'FALHA 2d: feriado não considerado no prazo de retirada' using errcode = 'ZZ999';
  end if;
  perform public.remover_fechamento_excepcional(v_feriado.id);
  if public.calcular_prazo_retirada('2026-12-21 10:00:00-03') <> '2026-12-22 17:00:00-03'::timestamptz then
    raise exception 'FALHA 2e: remoção do feriado não restaurou o prazo' using errcode = 'ZZ999';
  end if;

  v_json := public.consultar_catalogo(null, null, 1, 10);
  if (v_json ->> 'total')::int <> 1
     or (v_json -> 'itens' -> 0 ->> 'exemplares_disponiveis')::int <> 2
     or (v_json -> 'itens' -> 0 ->> 'numero_paginas')::int <> 320
     or not (v_json -> 'categorias') @> '["Testes"]'::jsonb then
    raise exception 'FALHA 2f: consultar_catalogo inesperado: %', v_json using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[2 catálogo ok] ';

  -- 3. Permissões e fluxo de solicitação/cancelamento.
  perform set_config('request.jwt.claim.sub', v_user1::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user1::text, 'role', 'authenticated')::text, true);
  begin
    perform public.salvar_livro(null, jsonb_build_object(
      'titulo', 'Proibido', 'autor', 'X', 'categoria', 'Y', 'numero_paginas', 100
    ));
    raise exception 'FALHA 3a: usuário comum salvou livro' using errcode = 'ZZ999';
  exception
    when sqlstate '42501' then null;
  end;

  v_emp := public.solicitar_emprestimo(v_ex1);
  if v_emp.situacao <> 'aguardando_retirada' or v_emp.retirar_ate <= v_emp.solicitado_em then
    raise exception 'FALHA 3b: solicitação inválida' using errcode = 'ZZ999';
  end if;
  select count(*) into v_cnt from public.notificacoes
  where usuario_id = v_user1 and tipo = 'solicitacao_realizada' and referencia_id = v_emp.id
    and enviar_email = true and lida = false;
  if v_cnt <> 1 then
    raise exception 'FALHA 3c: notificação de solicitação ausente' using errcode = 'ZZ999';
  end if;
  select count(*) into v_cnt from public.notificacoes
  where tipo = 'nova_solicitacao_gestor' and referencia_id = v_emp.id and enviar_email = false;
  if v_cnt < 2 then
    raise exception 'FALHA 3d: notificações internas de gestores insuficientes' using errcode = 'ZZ999';
  end if;
  begin
    perform public.solicitar_emprestimo(v_ex2);
    raise exception 'FALHA 3e: segunda solicitação ativa aceita' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;

  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  begin
    perform public.cancelar_solicitacao(v_emp.id);
    raise exception 'FALHA 3f: outro usuário cancelou solicitação' using errcode = 'ZZ999';
  exception
    when sqlstate '42501' then null;
  end;
  perform set_config('request.jwt.claim.sub', v_user1::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user1::text, 'role', 'authenticated')::text, true);
  v_emp := public.cancelar_solicitacao(v_emp.id);
  if v_emp.situacao <> 'cancelado' then
    raise exception 'FALHA 3g: cancelamento inválido' using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[3 solicitação/cancelamento ok] ';

  -- 4. Retirada, proteção contra desativação e devolução danificada.
  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  v_emp2 := public.solicitar_emprestimo(v_ex1);
  perform set_config('request.jwt.claim.sub', v_gestor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_gestor::text, 'role', 'authenticated')::text, true);
  v_emp2 := public.confirmar_retirada(v_emp2.id);
  if v_emp2.situacao <> 'emprestado' or v_emp2.devolver_ate is null then
    raise exception 'FALHA 4a: retirada inválida' using errcode = 'ZZ999';
  end if;
  begin
    perform public.definir_ativo_exemplar(v_ex1, false, 'Tentativa inválida');
    raise exception 'FALHA 4b: exemplar ativo desativado' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  begin
    perform public.definir_ativo_livro(v_livro.id, false);
    raise exception 'FALHA 4c: livro com operação ativa desativado' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  begin
    perform public.registrar_devolucao(v_emp2.id, true, '');
    raise exception 'FALHA 4d: devolução danificada sem observação aceita' using errcode = 'ZZ999';
  exception
    when sqlstate '22023' then null;
  end;
  v_emp2 := public.registrar_devolucao(v_emp2.id, true, 'Capa rasgada no teste');
  select * into v_ex from public.exemplares where id = v_ex1;
  if v_emp2.situacao <> 'devolvido' or v_ex.ativo
     or v_ex.observacoes not like '%Capa rasgada no teste%' then
    raise exception 'FALHA 4e: devolução danificada inválida' using errcode = 'ZZ999';
  end if;
  v_ex := public.definir_ativo_exemplar(v_ex1, true, null);
  if not v_ex.ativo or v_ex.observacoes not like '%Capa rasgada no teste%' then
    raise exception 'FALHA 4f: reativação não preservou observação' using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[4 retirada/devolução ok] ';

  -- 5. Bloqueio de usuário e expiração de solicitação.
  perform public.definir_bloqueio_usuario(v_user2, true);
  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  begin
    perform public.solicitar_emprestimo(v_ex2);
    raise exception 'FALHA 5a: usuário bloqueado solicitou' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  perform set_config('request.jwt.claim.sub', v_gestor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_gestor::text, 'role', 'authenticated')::text, true);
  perform public.definir_bloqueio_usuario(v_user2, false);
  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  v_emp3 := public.solicitar_emprestimo(v_ex2);
  update public.emprestimos set retirar_ate = now() - interval '2 minutes' where id = v_emp3.id;
  if public.expirar_solicitacoes() < 1 then
    raise exception 'FALHA 5b: solicitação não expirou' using errcode = 'ZZ999';
  end if;
  select * into v_emp3 from public.emprestimos where id = v_emp3.id;
  if v_emp3.situacao <> 'cancelado' or v_emp3.motivo_cancelamento is null then
    raise exception 'FALHA 5c: expiração inválida' using errcode = 'ZZ999';
  end if;
  if public.expirar_solicitacoes() <> 0 then
    raise exception 'FALHA 5d: expiração não idempotente' using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[5 bloqueio/expiração ok] ';

  -- 6. Atraso, bloqueio por atraso e devolução.
  v_emp4 := public.solicitar_emprestimo(v_ex2);
  perform set_config('request.jwt.claim.sub', v_gestor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_gestor::text, 'role', 'authenticated')::text, true);
  v_emp4 := public.confirmar_retirada(v_emp4.id);
  v_hoje_sp := (now() at time zone 'America/Sao_Paulo')::date;
  update public.emprestimos set devolver_ate = v_hoje_sp - 1 where id = v_emp4.id;
  if public.identificar_emprestimos_atrasados() < 1 then
    raise exception 'FALHA 6a: atraso não identificado' using errcode = 'ZZ999';
  end if;
  if public.identificar_emprestimos_atrasados() <> 0 then
    raise exception 'FALHA 6b: atraso não idempotente' using errcode = 'ZZ999';
  end if;
  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  begin
    perform public.solicitar_emprestimo(v_ex1);
    raise exception 'FALHA 6c: usuário com atraso solicitou' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  perform set_config('request.jwt.claim.sub', v_gestor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_gestor::text, 'role', 'authenticated')::text, true);
  v_emp4 := public.registrar_devolucao(v_emp4.id, false, null);
  if v_emp4.situacao <> 'devolvido' then
    raise exception 'FALHA 6d: devolução após atraso falhou' using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[6 atraso ok] ';

  -- 7. Lembretes idempotentes e fila de e-mails.
  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  v_emp5 := public.solicitar_emprestimo(v_ex1);
  perform set_config('request.jwt.claim.sub', v_gestor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_gestor::text, 'role', 'authenticated')::text, true);
  v_emp5 := public.confirmar_retirada(v_emp5.id);
  v_hoje_sp := (now() at time zone 'America/Sao_Paulo')::date;
  update public.emprestimos set devolver_ate = v_hoje_sp + 1 where id = v_emp5.id;
  if public.gerar_lembretes_devolucao() < 1 or public.gerar_lembretes_devolucao() <> 0 then
    raise exception 'FALHA 7a: lembrete de 1 dia não idempotente' using errcode = 'ZZ999';
  end if;
  update public.emprestimos set devolver_ate = v_hoje_sp where id = v_emp5.id;
  if public.gerar_lembretes_devolucao() < 1 or public.gerar_lembretes_devolucao() <> 0 then
    raise exception 'FALHA 7b: lembrete do dia não idempotente' using errcode = 'ZZ999';
  end if;

  select count(*) into v_cnt from public.reivindicar_notificacoes_email(50);
  if v_cnt < 1 then
    raise exception 'FALHA 7c: fila de e-mails vazia' using errcode = 'ZZ999';
  end if;
  select * into v_notif from public.notificacoes
  where enviar_email = true and email_status = 'enviando'
  order by email_tentado_em desc limit 1;
  perform public.registrar_resultado_email(v_notif.id, true, null);
  select * into v_notif from public.notificacoes where id = v_notif.id;
  if v_notif.email_status <> 'enviado' then
    raise exception 'FALHA 7d: resultado de e-mail não registrado' using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[7 lembretes/e-mails ok] ';

  -- 8. Perfil, notificações, relatório e administração/convite.
  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  perform public.atualizar_meu_perfil('Usuario Dois Atualizado', '(42) 99999-0000');
  select * into v_notif from public.notificacoes
  where usuario_id = v_user2 and lida = false order by criado_em desc limit 1;
  if v_notif.id is not null then
    v_notif := public.marcar_notificacao_lida(v_notif.id);
    if not v_notif.lida then
      raise exception 'FALHA 8a: notificação não marcada como lida' using errcode = 'ZZ999';
    end if;
  end if;
  perform public.marcar_todas_notificacoes_lidas();
  select count(*) into v_cnt from public.notificacoes where usuario_id = v_user2 and lida = false;
  if v_cnt <> 0 then
    raise exception 'FALHA 8b: notificações não lidas restantes' using errcode = 'ZZ999';
  end if;

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  v_json := public.relatorio_geral();
  if v_json is null or not (v_json ? 'emprestimos') or not (v_json ? 'mais_emprestados') then
    raise exception 'FALHA 8c: relatório geral incompleto' using errcode = 'ZZ999';
  end if;
  begin
    perform public.alterar_funcao_usuario(v_admin, 'gestor');
    raise exception 'FALHA 8d: admin alterou a própria função' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  begin
    perform public.criar_convite_gestor('user1-teste@example.com');
    raise exception 'FALHA 8e: convite para e-mail cadastrado aceito' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  v_convite := public.criar_convite_gestor('novo-gestor-teste@example.com');
  v_token := v_convite ->> 'token';
  if char_length(coalesce(v_token, '')) <> 64 then
    raise exception 'FALHA 8f: token de convite inválido' using errcode = 'ZZ999';
  end if;
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000'::uuid,
    v_novo_gestor, 'authenticated', 'authenticated', 'novo-gestor-teste@example.com', '',
    now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nome', 'Novo Gestor Teste'), now(), now(), '', '', '', ''
  );
  begin
    perform public.conceder_acesso_gestor(v_user2, v_token);
    raise exception 'FALHA 8g: convite concedido a e-mail diferente' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  v_json := to_jsonb(public.conceder_acesso_gestor(v_novo_gestor, v_token));
  if v_json ->> 'funcao' <> 'gestor' then
    raise exception 'FALHA 8h: função não promovida para gestor' using errcode = 'ZZ999';
  end if;
  begin
    perform public.conceder_acesso_gestor(v_novo_gestor, v_token);
    raise exception 'FALHA 8i: convite reutilizado' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  v_log := v_log || '[8 perfil/admin/convite ok] ';

  -- 9. Privilégios, RLS e imutabilidade dos históricos.
  if has_table_privilege('authenticated', 'public.livros', 'INSERT')
     or has_table_privilege('authenticated', 'public.emprestimos', 'UPDATE')
     or has_function_privilege('authenticated', 'public.expirar_solicitacoes()', 'EXECUTE')
     or has_function_privilege('anon', 'public.solicitar_emprestimo(uuid)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.solicitar_emprestimo(uuid)', 'EXECUTE') then
    raise exception 'FALHA 9a: privilégios inesperados' using errcode = 'ZZ999';
  end if;
  begin
    update public.historico_emprestimos set acao = 'alterado'
    where id = (select id from public.historico_emprestimos limit 1);
    raise exception 'FALHA 9b: histórico pôde ser alterado' using errcode = 'ZZ999';
  exception
    when sqlstate '42501' then null;
  end;
  perform set_config('request.jwt.claim.sub', v_user2::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user2::text, 'role', 'authenticated')::text, true);
  begin
    execute 'set local role authenticated';
    execute 'select count(*) from public.perfis' into v_cnt;
    if v_cnt <> 1 then
      raise exception 'FALHA 9c: RLS perfis retornou % linhas', v_cnt using errcode = 'ZZ999';
    end if;
    begin
      execute 'insert into public.livros (titulo, autor, categoria) values (''Hack'', ''X'', ''Y'')';
      raise exception 'FALHA 9d: usuário comum inseriu livro diretamente' using errcode = 'ZZ999';
    exception
      when sqlstate '42501' then null;
    end;
    execute 'reset role';
  exception
    when others then
      begin
        execute 'reset role';
      exception
        when others then null;
      end;
      raise;
  end;
  v_log := v_log || '[9 RLS/privilégios/histórico ok] ';

  -- 10. Exclusão de conta: bloqueia com operação ativa; anonimiza sem operação ativa.
  perform set_config('request.jwt.claim.sub', v_user1::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user1::text, 'role', 'authenticated')::text, true);
  v_emp := public.solicitar_emprestimo(v_ex2);
  begin
    perform public.concluir_exclusao_conta(v_user1);
    raise exception 'FALHA 10a: exclusão concluída com empréstimo ativo' using errcode = 'ZZ999';
  exception
    when sqlstate 'P0001' then null;
  end;
  perform public.cancelar_solicitacao(v_emp.id);
  perform public.concluir_exclusao_conta(v_user1);
  select count(*) into v_cnt from public.perfis
  where id = v_user1 and nome = 'Usuário excluído' and telefone is null
    and funcao = 'usuario' and bloqueado = true;
  if v_cnt <> 1 then
    raise exception 'FALHA 10b: perfil não foi anonimizado corretamente' using errcode = 'ZZ999';
  end if;
  select count(*) into v_cnt from public.historico_acoes
  where acao = 'conta_usuario_excluida' and entidade_id = v_user1;
  if v_cnt <> 1 then
    raise exception 'FALHA 10c: auditoria de exclusão ausente' using errcode = 'ZZ999';
  end if;
  select count(*) into v_cnt from public.notificacoes
  where mensagem like '%Usuario Um%' and usuario_id <> v_user1;
  if v_cnt <> 0 then
    raise exception 'FALHA 10d: nome antigo permaneceu em notificações de terceiros' using errcode = 'ZZ999';
  end if;
  v_log := v_log || '[10 exclusão de conta ok] ';

  raise exception 'SUITE_OK: %', v_log using errcode = 'P0001';
end;
$$;
