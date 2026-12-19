-- Corrige a lista de funções aceitas por alterar_funcao_usuario para refletir
-- exatamente o domínio do sistema: usuario, gestor e administrador_principal.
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

  if v_funcao is null or v_funcao not in ('usuario', 'gestor', 'administrador_principal') then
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
