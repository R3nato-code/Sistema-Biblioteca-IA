-- Criação automática de perfil após cadastro em auth.users (e-mail/senha ou Google)
-- e proteção de imutabilidade dos históricos.

create or replace function private.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nome text;
  v_telefone text;
begin
  v_nome := coalesce(
    nullif(btrim(coalesce(v_meta ->> 'nome', '')), ''),
    nullif(btrim(coalesce(v_meta ->> 'full_name', '')), ''),
    nullif(btrim(coalesce(v_meta ->> 'name', '')), ''),
    nullif(btrim(split_part(coalesce(new.email, ''), '@', 1)), '')
  );

  if v_nome is null or char_length(v_nome) < 2 then
    v_nome := 'Usuário';
  end if;
  v_nome := left(v_nome, 150);

  v_telefone := nullif(btrim(coalesce(v_meta ->> 'telefone', v_meta ->> 'phone', '')), '');
  if v_telefone is not null and char_length(v_telefone) not between 8 and 30 then
    v_telefone := null;
  end if;

  insert into public.perfis (id, nome, telefone, funcao, bloqueado)
  values (new.id, v_nome, v_telefone, 'usuario', false)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.criar_perfil_novo_usuario();

-- Backfill de usuários já existentes em auth.users (ex.: conta criada antes das migrations).
with base as (
  select
    u.id,
    coalesce(
      nullif(btrim(coalesce(u.raw_user_meta_data ->> 'nome', '')), ''),
      nullif(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''),
      nullif(btrim(coalesce(u.raw_user_meta_data ->> 'name', '')), ''),
      nullif(btrim(split_part(coalesce(u.email, ''), '@', 1)), ''),
      'Usuário'
    ) as nome_bruto,
    nullif(
      btrim(coalesce(u.raw_user_meta_data ->> 'telefone', u.raw_user_meta_data ->> 'phone', '')),
      ''
    ) as telefone_bruto
  from auth.users u
  where not exists (
    select 1 from public.perfis p where p.id = u.id
  )
)
insert into public.perfis (id, nome, telefone, funcao, bloqueado)
select
  b.id,
  left(case when char_length(b.nome_bruto) >= 2 then b.nome_bruto else 'Usuário' end, 150),
  case
    when b.telefone_bruto is not null and char_length(b.telefone_bruto) between 8 and 30
      then b.telefone_bruto
    else null
  end,
  'usuario',
  false
from base b
on conflict (id) do nothing;

-- Imutabilidade dos históricos: nenhuma alteração/exclusão é permitida pela aplicação.
create or replace function private.bloquear_alteracao_historico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'O histórico é imutável e não pode ser alterado ou excluído (tabela %).', tg_table_name
    using errcode = '42501';
end;
$$;

drop trigger if exists historico_emprestimos_imutavel on public.historico_emprestimos;
create trigger historico_emprestimos_imutavel
  before update or delete on public.historico_emprestimos
  for each row
  execute function private.bloquear_alteracao_historico();

drop trigger if exists historico_emprestimos_sem_truncate on public.historico_emprestimos;
create trigger historico_emprestimos_sem_truncate
  before truncate on public.historico_emprestimos
  for each statement
  execute function private.bloquear_alteracao_historico();

drop trigger if exists historico_acoes_imutavel on public.historico_acoes;
create trigger historico_acoes_imutavel
  before update or delete on public.historico_acoes
  for each row
  execute function private.bloquear_alteracao_historico();

drop trigger if exists historico_acoes_sem_truncate on public.historico_acoes;
create trigger historico_acoes_sem_truncate
  before truncate on public.historico_acoes
  for each statement
  execute function private.bloquear_alteracao_historico();
