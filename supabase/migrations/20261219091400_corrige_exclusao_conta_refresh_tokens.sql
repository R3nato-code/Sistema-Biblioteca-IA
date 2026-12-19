-- Correção: auth.refresh_tokens.user_id é character varying no Supabase.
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

  delete from auth.refresh_tokens rt where rt.user_id = p_usuario_id::text;
  delete from auth.sessions s where s.user_id = p_usuario_id;
end;
$$;
