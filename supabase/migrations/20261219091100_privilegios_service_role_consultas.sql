-- Edge Functions usando service_role também executam consultas de catálogo e relatórios.
grant execute on function public.consultar_catalogo(text, text, integer, integer) to service_role;
grant execute on function public.listar_exemplares_disponiveis(uuid) to service_role;
grant execute on function public.relatorio_geral() to service_role;
grant execute on function public.calcular_prazo_retirada(timestamptz) to service_role;
grant execute on function public.calcular_prazo_devolucao(timestamptz) to service_role;
