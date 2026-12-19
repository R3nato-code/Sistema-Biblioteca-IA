import { supabase } from './supabase';
import type { Perfil, Funcao } from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

/**
 * Perfil do usuário autenticado.
 * O perfil é criado automaticamente pelo banco (trigger em auth.users) com função inicial `usuario`.
 */
export async function buscarPerfil(usuarioId: string): Promise<Perfil | null> {
  const { data, error } = await supabase
    .from('perfis')
    .select('*')
    .eq('id', usuarioId)
    .maybeSingle();

  if (error) throw new Error(traduzirErro(error));
  return (data as Perfil | null) ?? null;
}

/**
 * O usuário só pode alterar o próprio nome e telefone (requisitos.md, seção 4.4).
 * A RPC ignora qualquer outro campo e identifica o usuário pela sessão.
 */
export async function atualizarMeuPerfil(dados: {
  nome: string;
  telefone: string | null;
}): Promise<Perfil> {
  const { data, error } = await supabase.rpc('atualizar_meu_perfil', {
    p_nome: dados.nome.trim(),
    p_telefone: dados.telefone?.trim() || null,
  });
  if (error) throw new Error(traduzirErro(error));

  const registro = Array.isArray(data) ? data[0] : data;
  if (!registro) throw new Error('Não foi possível atualizar o perfil.');
  return registro as Perfil;
}

/**
 * Solicita a exclusão (anonimização) da própria conta.
 * A validação de vínculos ativos e a preservação do histórico ocorrem no servidor.
 */
export async function solicitarExclusaoConta(): Promise<void> {
  const { data, error } = await supabase.functions.invoke('excluir-conta', {
    method: 'POST',
  });
  if (error) {
    let detalhe = error.message;
    try {
      const corpo = await (error as { context?: Response }).context?.json?.();
      if (corpo?.erro || corpo?.error || corpo?.mensagem) {
        detalhe = corpo.erro ?? corpo.error ?? corpo.mensagem;
      }
    } catch {
      /* mantém a mensagem original */
    }
    throw new Error(traduzirErro(detalhe));
  }
  if (data?.erro || data?.error) {
    throw new Error(String(data.erro ?? data.error));
  }
}

/* ------------------------------------------------------------------ */
/* Gestão de usuários (gestor / administrador principal)               */
/* ------------------------------------------------------------------ */

export async function listarPerfis(busca?: string): Promise<Perfil[]> {
  let consulta = supabase.from('perfis').select('*').order('nome', { ascending: true });
  if (busca?.trim()) {
    const termo = busca.trim().replace(/[%,]/g, ' ');
    consulta = consulta.or(`nome.ilike.%${termo}%,telefone.ilike.%${termo}%`);
  }
  const { data, error } = await consulta;
  if (error) throw new Error(traduzirErro(error));
  return (data as Perfil[]) ?? [];
}

/**
 * Administrador principal altera a função de acesso de um usuário.
 * A validação de permissão e a proteção do último administrador acontecem no servidor.
 */
export async function alterarFuncaoUsuario(usuarioId: string, funcao: Funcao): Promise<void> {
  const { error } = await supabase.rpc('alterar_funcao_usuario', {
    p_usuario_id: usuarioId,
    p_funcao: funcao,
  });
  if (error) throw new Error(traduzirErro(error));
}

/** Bloqueio/desbloqueio de usuário (requisitos.md, seção 3.5). */
export async function definirBloqueioUsuario(usuarioId: string, bloqueado: boolean): Promise<void> {
  const { error } = await supabase.rpc('definir_bloqueio_usuario', {
    p_usuario_id: usuarioId,
    p_bloqueado: bloqueado,
  });
  if (error) throw new Error(traduzirErro(error));
}
