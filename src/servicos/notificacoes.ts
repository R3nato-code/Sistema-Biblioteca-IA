import { supabase } from './supabase';
import type { Notificacao } from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

/** Notificações internas do próprio usuário (RLS restringe ao destinatário). */
export async function listarMinhasNotificacoes(limite = 60): Promise<Notificacao[]> {
  const { data, error } = await supabase
    .from('notificacoes')
    .select('*')
    .order('criado_em', { ascending: false })
    .limit(limite);

  if (error) throw new Error(traduzirErro(error));
  return (data as Notificacao[]) ?? [];
}

export async function marcarNotificacaoComoLida(id: string): Promise<void> {
  const { error } = await supabase.rpc('marcar_notificacao_lida', {
    p_notificacao_id: id,
  });
  if (error) throw new Error(traduzirErro(error));
}

export async function marcarTodasComoLidas(): Promise<void> {
  const { error } = await supabase.rpc('marcar_todas_notificacoes_lidas');
  if (error) throw new Error(traduzirErro(error));
}
