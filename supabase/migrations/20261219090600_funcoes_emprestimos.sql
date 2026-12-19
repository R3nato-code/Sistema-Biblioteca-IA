-- Operações transacionais de empréstimos e rotinas automáticas de manutenção.

create or replace function public.solicitar_emprestimo(p_exemplar_id uuid)
returns public.emprestimos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_perfil public.perfis%rowtype;
  v_exemplar public.exemplares%rowtype;
  v_livro public.livros%rowtype;
  v_situacao_ativa text;
  v_agora timestamptz := now();
  v_retirar_ate timestamptz;
  v_emprestimo public.emprestimos%rowtype;
begin
  if v_usuario_id is null then
    raise exception 'É necessário estar autenticado para solicitar um empréstimo.'
      using errcode = '42501';
  end if;

  if p_exemplar_id is null then
    raise exception 'Exemplar não informado.' using errcode = '22023';
  end if;

  -- Serializa solicitações do mesmo usuário.
  select * into v_perfil
  from public.perfis
  where id = v_usuario_id
  for update;

  if not found then
    raise exception 'Perfil não encontrado. Complete seu cadastro antes de solicitar empréstimos.'
      using errcode = 'P0002';
  end if;

  if v_perfil.bloqueado then
    raise exception 'Sua conta está bloqueada para novas solicitações de empréstimo. Procure a biblioteca para mais informações.'
      using errcode = 'P0001';
  end if;

  select e.situacao into v_situacao_ativa
  from public.emprestimos e
  where e.usuario_id = v_usuario_id
    and e.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
  limit 1;

  if v_situacao_ativa is not null then
    if v_situacao_ativa = 'atrasado' then
      raise exception 'Você possui um empréstimo em atraso e não pode realizar novas solicitações até regularizar a devolução.'
        using errcode = 'P0001';
    else
      raise exception 'Você já possui uma solicitação ou empréstimo ativo. É permitida apenas uma operação ativa por vez.'
        using errcode = 'P0001';
    end if;
  end if;

  -- Serializa reservas do mesmo exemplar e impede desativação concorrente do livro.
  select * into v_exemplar
  from public.exemplares
  where id = p_exemplar_id
  for update;

  if not found then
    raise exception 'Exemplar não encontrado.' using errcode = 'P0002';
  end if;

  select * into v_livro
  from public.livros
  where id = v_exemplar.livro_id
  for share;

  if not found then
    raise exception 'Livro não encontrado.' using errcode = 'P0002';
  end if;

  if not v_livro.ativo then
    raise exception 'O livro selecionado não está disponível para empréstimo.' using errcode = 'P0001';
  end if;

  if not v_exemplar.ativo then
    raise exception 'O exemplar selecionado não está disponível para empréstimo.' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.emprestimos e
    where e.exemplar_id = v_exemplar.id
      and e.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
  ) then
    raise exception 'Este exemplar já foi reservado ou está emprestado. Escolha outro exemplar disponível.'
      using errcode = 'P0001';
  end if;

  v_retirar_ate := public.calcular_prazo_retirada(v_agora);

  begin
    insert into public.emprestimos (
      usuario_id,
      exemplar_id,
      situacao,
      solicitado_em,
      retirar_ate,
      criado_em,
      atualizado_em
    )
    values (
      v_usuario_id,
      v_exemplar.id,
      'aguardando_retirada',
      v_agora,
      v_retirar_ate,
      v_agora,
      v_agora
    )
    returning * into v_emprestimo;
  exception
    when unique_violation then
      raise exception 'Não foi possível concluir a solicitação: você ou o exemplar já possui uma operação ativa.'
        using errcode = 'P0001';
  end;

  perform private.registrar_historico_emprestimo(
    v_emprestimo.id,
    v_usuario_id,
    'solicitacao_criada',
    jsonb_build_object(
      'situacao', 'aguardando_retirada',
      'solicitado_em', v_agora,
      'retirar_ate', v_retirar_ate,
      'exemplar_id', v_exemplar.id,
      'codigo_exemplar', v_exemplar.codigo,
      'livro_id', v_livro.id,
      'titulo_livro', v_livro.titulo
    )
  );

  perform private.criar_notificacao(
    v_usuario_id,
    'solicitacao_realizada',
    'Solicitação realizada',
    format(
      'Sua solicitação do livro "%s" (exemplar %s) foi registrada. Retire o exemplar até %s, às 17h, no horário de funcionamento da biblioteca.',
      v_livro.titulo,
      v_exemplar.codigo,
      to_char(v_retirar_ate at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')
    ),
    v_emprestimo.id,
    'emprestimo',
    true
  );

  perform private.notificar_gestores(
    'Nova solicitação de empréstimo',
    format(
      '%s solicitou o livro "%s" (exemplar %s).',
      v_perfil.nome,
      v_livro.titulo,
      v_exemplar.codigo
    ),
    v_emprestimo.id,
    'emprestimo'
  );

  return v_emprestimo;
end;
$$;

create or replace function public.cancelar_solicitacao(p_emprestimo_id uuid)
returns public.emprestimos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_emp public.emprestimos%rowtype;
  v_agora timestamptz := now();
  v_motivo text := 'Cancelada pelo usuário.';
  v_titulo text;
  v_codigo text;
begin
  if v_usuario_id is null then
    raise exception 'É necessário estar autenticado para cancelar uma solicitação.'
      using errcode = '42501';
  end if;

  if p_emprestimo_id is null then
    raise exception 'Solicitação não informada.' using errcode = '22023';
  end if;

  select * into v_emp
  from public.emprestimos
  where id = p_emprestimo_id
  for update;

  if not found then
    raise exception 'Solicitação não encontrada.' using errcode = 'P0002';
  end if;

  if v_emp.usuario_id <> v_usuario_id then
    raise exception 'Você não tem permissão para cancelar esta solicitação.' using errcode = '42501';
  end if;

  if v_emp.situacao = 'cancelado' then
    raise exception 'Esta solicitação já foi cancelada.' using errcode = 'P0001';
  end if;

  if v_emp.situacao <> 'aguardando_retirada' then
    raise exception 'Somente solicitações aguardando retirada podem ser canceladas pelo usuário.'
      using errcode = 'P0001';
  end if;

  select l.titulo, e.codigo
  into v_titulo, v_codigo
  from public.exemplares e
  join public.livros l on l.id = e.livro_id
  where e.id = v_emp.exemplar_id;

  update public.emprestimos
  set
    situacao = 'cancelado',
    cancelado_em = v_agora,
    motivo_cancelamento = v_motivo,
    atualizado_em = v_agora
  where id = v_emp.id
  returning * into v_emp;

  perform private.registrar_historico_emprestimo(
    v_emp.id,
    v_usuario_id,
    'solicitacao_cancelada',
    jsonb_build_object(
      'situacao', 'cancelado',
      'cancelado_em', v_agora,
      'motivo_cancelamento', v_motivo,
      'origem', 'manual'
    )
  );

  perform private.criar_notificacao(
    v_usuario_id,
    'solicitacao_cancelada',
    'Solicitação cancelada',
    format(
      'Sua solicitação do livro "%s" (exemplar %s) foi cancelada. O exemplar foi liberado.',
      coalesce(v_titulo, 'não informado'),
      coalesce(v_codigo, '—')
    ),
    v_emp.id,
    'emprestimo',
    true
  );

  return v_emp;
end;
$$;

create or replace function public.confirmar_retirada(p_emprestimo_id uuid)
returns public.emprestimos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_responsavel_id uuid := auth.uid();
  v_emp public.emprestimos%rowtype;
  v_exemplar public.exemplares%rowtype;
  v_livro public.livros%rowtype;
  v_agora timestamptz := now();
  v_devolver_ate date;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem confirmar retiradas.'
      using errcode = '42501';
  end if;

  if p_emprestimo_id is null then
    raise exception 'Solicitação não informada.' using errcode = '22023';
  end if;

  select * into v_emp
  from public.emprestimos
  where id = p_emprestimo_id
  for update;

  if not found then
    raise exception 'Solicitação não encontrada.' using errcode = 'P0002';
  end if;

  if v_emp.situacao <> 'aguardando_retirada' then
    raise exception 'Somente solicitações aguardando retirada podem ter a retirada confirmada.'
      using errcode = 'P0001';
  end if;

  if v_agora > v_emp.retirar_ate then
    raise exception 'O prazo para retirada desta solicitação expirou em %.',
      to_char(v_emp.retirar_ate at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI')
      using errcode = 'P0001';
  end if;

  select * into v_exemplar
  from public.exemplares
  where id = v_emp.exemplar_id
  for update;

  if not found then
    raise exception 'Exemplar não encontrado.' using errcode = 'P0002';
  end if;

  if not v_exemplar.ativo then
    raise exception 'O exemplar não está ativo e não pode ser entregue.' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.emprestimos e
    where e.exemplar_id = v_emp.exemplar_id
      and e.id <> v_emp.id
      and e.situacao in ('aguardando_retirada', 'emprestado', 'atrasado')
  ) then
    raise exception 'O exemplar não está mais reservado para esta solicitação.' using errcode = 'P0001';
  end if;

  select * into v_livro
  from public.livros
  where id = v_exemplar.livro_id;

  if not found then
    raise exception 'Livro não encontrado.' using errcode = 'P0002';
  end if;

  v_devolver_ate := public.calcular_prazo_devolucao(v_agora);

  update public.emprestimos
  set
    situacao = 'emprestado',
    retirado_em = v_agora,
    devolver_ate = v_devolver_ate,
    atualizado_em = v_agora
  where id = v_emp.id
  returning * into v_emp;

  perform private.registrar_historico_emprestimo(
    v_emp.id,
    v_responsavel_id,
    'retirada_confirmada',
    jsonb_build_object(
      'situacao', 'emprestado',
      'retirado_em', v_agora,
      'devolver_ate', v_devolver_ate,
      'retirar_ate', v_emp.retirar_ate,
      'exemplar_id', v_exemplar.id,
      'codigo_exemplar', v_exemplar.codigo,
      'livro_id', v_livro.id,
      'titulo_livro', v_livro.titulo
    )
  );

  perform private.criar_notificacao(
    v_emp.usuario_id,
    'retirada_confirmada',
    'Retirada confirmada',
    format(
      'A retirada do livro "%s" (exemplar %s) foi confirmada. A devolução deve ser feita até %s, às 17h.',
      v_livro.titulo,
      v_exemplar.codigo,
      to_char(v_devolver_ate, 'DD/MM/YYYY')
    ),
    v_emp.id,
    'emprestimo',
    true
  );

  return v_emp;
end;
$$;

create or replace function public.registrar_devolucao(
  p_emprestimo_id uuid,
  p_exemplar_danificado boolean,
  p_observacao text default null
)
returns public.emprestimos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_responsavel_id uuid := auth.uid();
  v_emp public.emprestimos%rowtype;
  v_exemplar public.exemplares%rowtype;
  v_livro public.livros%rowtype;
  v_agora timestamptz := now();
  v_danificado boolean := coalesce(p_exemplar_danificado, false);
  v_obs text := nullif(btrim(coalesce(p_observacao, '')), '');
  v_nova_obs text;
  v_estava_atrasado boolean;
begin
  if not private.usuario_eh_gestor() then
    raise exception 'Apenas gestores ou administradores podem registrar devoluções.'
      using errcode = '42501';
  end if;

  if p_emprestimo_id is null then
    raise exception 'Empréstimo não informado.' using errcode = '22023';
  end if;

  if v_danificado and (v_obs is null or char_length(v_obs) < 3) then
    raise exception 'Informe uma observação sobre o dano ao exemplar (mínimo de 3 caracteres).'
      using errcode = '22023';
  end if;

  select * into v_emp
  from public.emprestimos
  where id = p_emprestimo_id
  for update;

  if not found then
    raise exception 'Empréstimo não encontrado.' using errcode = 'P0002';
  end if;

  if v_emp.situacao not in ('emprestado', 'atrasado') then
    if v_emp.situacao = 'aguardando_retirada' then
      raise exception 'Esta solicitação ainda não foi retirada. Cancele-a em vez de registrar devolução.'
        using errcode = 'P0001';
    end if;
    raise exception 'Somente empréstimos em andamento podem ter a devolução registrada.'
      using errcode = 'P0001';
  end if;

  select * into v_exemplar
  from public.exemplares
  where id = v_emp.exemplar_id
  for update;

  if not found then
    raise exception 'Exemplar não encontrado.' using errcode = 'P0002';
  end if;

  select * into v_livro
  from public.livros
  where id = v_exemplar.livro_id;

  if not found then
    raise exception 'Livro não encontrado.' using errcode = 'P0002';
  end if;

  v_estava_atrasado := v_emp.situacao = 'atrasado'
    or v_agora > ((v_emp.devolver_ate + time '17:00') at time zone 'America/Sao_Paulo');

  update public.emprestimos
  set
    situacao = 'devolvido',
    devolvido_em = v_agora,
    atualizado_em = v_agora
  where id = v_emp.id
  returning * into v_emp;

  if v_danificado then
    v_nova_obs := case
      when v_exemplar.observacoes is null or btrim(v_exemplar.observacoes) = ''
        then 'Devolvido com dano: ' || v_obs
      else v_exemplar.observacoes || E'\n' || 'Devolvido com dano: ' || v_obs
    end;

    update public.exemplares
    set
      ativo = false,
      observacoes = v_nova_obs,
      atualizado_em = v_agora
    where id = v_exemplar.id
    returning * into v_exemplar;

    perform private.registrar_acao_administrativa(
      v_responsavel_id,
      'exemplar_desativado_por_dano',
      'exemplar',
      v_exemplar.id,
      jsonb_build_object(
        'codigo', v_exemplar.codigo,
        'livro_id', v_exemplar.livro_id,
        'emprestimo_id', v_emp.id,
        'motivo', v_obs
      )
    );
  end if;

  perform private.registrar_historico_emprestimo(
    v_emp.id,
    v_responsavel_id,
    'devolucao_registrada',
    jsonb_build_object(
      'situacao', 'devolvido',
      'situacao_anterior', case when v_estava_atrasado then 'atrasado' else 'emprestado' end,
      'devolvido_em', v_agora,
      'devolver_ate', v_emp.devolver_ate,
      'exemplar_danificado', v_danificado,
      'observacao', v_obs,
      'atrasado', v_estava_atrasado,
      'exemplar_id', v_exemplar.id,
      'codigo_exemplar', v_exemplar.codigo,
      'livro_id', v_livro.id,
      'titulo_livro', v_livro.titulo
    )
  );

  perform private.criar_notificacao(
    v_emp.usuario_id,
    'devolucao_registrada',
    'Devolução registrada',
    case
      when v_danificado then format(
        'A devolução do livro "%s" (exemplar %s) foi registrada. O exemplar foi identificado como danificado e será retirado de circulação.',
        v_livro.titulo,
        v_exemplar.codigo
      )
      else format(
        'A devolução do livro "%s" (exemplar %s) foi registrada. Obrigado!',
        v_livro.titulo,
        v_exemplar.codigo
      )
    end,
    v_emp.id,
    'emprestimo',
    true
  );

  return v_emp;
end;
$$;

-- Cancela solicitações cujo prazo de retirada (limite às 17h) já passou.
create or replace function public.expirar_solicitacoes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg record;
  v_emp public.emprestimos%rowtype;
  v_agora timestamptz := now();
  v_motivo text := 'Solicitação expirada automaticamente por não retirada até o prazo limite.';
  v_titulo text;
  v_codigo text;
  v_total integer := 0;
begin
  for v_reg in
    select *
    from public.emprestimos
    where situacao = 'aguardando_retirada'
      and retirar_ate < v_agora
    order by retirar_ate
    for update skip locked
  loop
    update public.emprestimos
    set
      situacao = 'cancelado',
      cancelado_em = v_agora,
      motivo_cancelamento = v_motivo,
      atualizado_em = v_agora
    where id = v_reg.id
    returning * into v_emp;

    select l.titulo, e.codigo
    into v_titulo, v_codigo
    from public.exemplares e
    join public.livros l on l.id = e.livro_id
    where e.id = v_emp.exemplar_id;

    perform private.registrar_historico_emprestimo(
      v_emp.id,
      null,
      'solicitacao_expirada',
      jsonb_build_object(
        'situacao', 'cancelado',
        'cancelado_em', v_agora,
        'motivo_cancelamento', v_motivo,
        'retirar_ate', v_emp.retirar_ate,
        'origem', 'automatica'
      )
    );

    perform private.criar_notificacao(
      v_emp.usuario_id,
      'solicitacao_expirada',
      'Solicitação expirada',
      format(
        'Sua solicitação do livro "%s" (exemplar %s) expirou porque a retirada não foi feita até %s, às 17h. O exemplar foi liberado.',
        coalesce(v_titulo, 'não informado'),
        coalesce(v_codigo, '—'),
        to_char(v_emp.retirar_ate at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')
      ),
      v_emp.id,
      'emprestimo',
      true
    );

    v_total := v_total + 1;
  end loop;

  return v_total;
end;
$$;

-- Marca como atrasado somente após o fechamento (17h) do dia de vencimento.
create or replace function public.identificar_emprestimos_atrasados()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg record;
  v_emp public.emprestimos%rowtype;
  v_agora timestamptz := now();
  v_titulo text;
  v_codigo text;
  v_prazo_limite timestamptz;
  v_total integer := 0;
begin
  for v_reg in
    select emp.*
    from public.emprestimos emp
    where emp.situacao = 'emprestado'
      and v_agora > ((emp.devolver_ate + time '17:00') at time zone 'America/Sao_Paulo')
    order by emp.devolver_ate, emp.id
    for update of emp skip locked
  loop
    v_prazo_limite := (v_reg.devolver_ate + time '17:00') at time zone 'America/Sao_Paulo';

    update public.emprestimos
    set
      situacao = 'atrasado',
      atualizado_em = v_agora
    where id = v_reg.id
    returning * into v_emp;

    select l.titulo, e.codigo
    into v_titulo, v_codigo
    from public.exemplares e
    join public.livros l on l.id = e.livro_id
    where e.id = v_emp.exemplar_id;

    perform private.registrar_historico_emprestimo(
      v_emp.id,
      null,
      'atraso_identificado',
      jsonb_build_object(
        'situacao', 'atrasado',
        'situacao_anterior', 'emprestado',
        'devolver_ate', v_emp.devolver_ate,
        'prazo_limite', v_prazo_limite,
        'identificado_em', v_agora
      )
    );

    perform private.criar_notificacao(
      v_emp.usuario_id,
      'emprestimo_atrasado',
      'Empréstimo em atraso',
      format(
        'O empréstimo do livro "%s" (exemplar %s) está em atraso. O prazo de devolução era %s, às 17h. Novas solicitações ficam bloqueadas até a regularização.',
        coalesce(v_titulo, 'não informado'),
        coalesce(v_codigo, '—'),
        to_char(v_emp.devolver_ate, 'DD/MM/YYYY')
      ),
      v_emp.id,
      'emprestimo',
      true
    );

    v_total := v_total + 1;
  end loop;

  return v_total;
end;
$$;

-- Gera lembretes um dia antes e no dia do vencimento (idempotente pelo índice único de notificações).
create or replace function public.gerar_lembretes_devolucao()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agora timestamptz := now();
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_reg record;
  v_id uuid;
  v_total integer := 0;
begin
  for v_reg in
    select
      emp.id as emprestimo_id,
      emp.usuario_id,
      emp.devolver_ate,
      l.titulo,
      e.codigo
    from public.emprestimos emp
    join public.exemplares e on e.id = emp.exemplar_id
    join public.livros l on l.id = e.livro_id
    where emp.situacao = 'emprestado'
      and emp.devolver_ate in (v_hoje, v_hoje + 1)
    order by emp.devolver_ate, emp.id
  loop
    if v_reg.devolver_ate = v_hoje + 1 then
      v_id := private.criar_notificacao(
        v_reg.usuario_id,
        'lembrete_um_dia_antes',
        'Lembrete de devolução',
        format(
          'O empréstimo do livro "%s" (exemplar %s) vence amanhã (%s), às 17h. Faça a devolução no horário de funcionamento da biblioteca.',
          v_reg.titulo,
          v_reg.codigo,
          to_char(v_reg.devolver_ate, 'DD/MM/YYYY')
        ),
        v_reg.emprestimo_id,
        'emprestimo',
        true
      );
    else
      v_id := private.criar_notificacao(
        v_reg.usuario_id,
        'lembrete_vencimento',
        'Devolução vence hoje',
        format(
          'O empréstimo do livro "%s" (exemplar %s) vence hoje (%s), às 17h. Faça a devolução no horário de funcionamento da biblioteca.',
          v_reg.titulo,
          v_reg.codigo,
          to_char(v_reg.devolver_ate, 'DD/MM/YYYY')
        ),
        v_reg.emprestimo_id,
        'emprestimo',
        true
      );
    end if;

    if v_id is not null then
      v_total := v_total + 1;
    end if;
  end loop;

  return v_total;
end;
$$;
