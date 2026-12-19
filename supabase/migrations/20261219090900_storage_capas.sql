-- Bucket público para capas de livros; leitura pública e escrita restrita à gestão.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capas',
  'capas',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists capas_select_publico on storage.objects;
create policy capas_select_publico on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'capas');

drop policy if exists capas_insert_gestao on storage.objects;
create policy capas_insert_gestao on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'capas'
    and private.usuario_eh_gestor()
  );

drop policy if exists capas_update_gestao on storage.objects;
create policy capas_update_gestao on storage.objects
  for update to authenticated
  using (
    bucket_id = 'capas'
    and private.usuario_eh_gestor()
  )
  with check (
    bucket_id = 'capas'
    and private.usuario_eh_gestor()
  );

drop policy if exists capas_delete_gestao on storage.objects;
create policy capas_delete_gestao on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'capas'
    and private.usuario_eh_gestor()
  );
