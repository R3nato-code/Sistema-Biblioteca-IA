-- Configuração inicial do back-end da Biblioteca IA.
-- Cria o schema privado de funções internas, habilita as extensões necessárias
-- e restringe a criação de objetos no schema public pelas roles da API.

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;
revoke all on schema private from service_role;

revoke create on schema public from public;
revoke create on schema public from anon;
revoke create on schema public from authenticated;
revoke create on schema public from service_role;

-- Busca textual eficiente no catálogo (ILIKE com índices GIN trigram).
create extension if not exists pg_trgm with schema extensions;

-- Agendamento das rotinas automáticas (expiração, atrasos, lembretes, e-mails e feriados).
create extension if not exists pg_cron;

-- Chamadas HTTP assíncronas do banco para as Edge Functions (cron -> Edge Functions).
create extension if not exists pg_net with schema extensions;
