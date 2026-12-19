import { supabase } from './supabase';
import type { Emprestimo, SituacaoEmprestimo } from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

/**
 * Toda alteração de situação é feita exclusivamente por funções do banco
 * (requisitos.md, seções 7 e 16). O front-end nunca atualiza `situacao` diretamente.
 */
const CAMPOS_EMPrestimo = `
  *,
  exemplares (
    id, livro_id, codigo, observacoes, ativo, criado_em,
    livros (id, titulo, autor, categoria, imagem_url)
  ),
  perfis (id, nome, funcao)
`;

/** Cria uma solicitação reservando o exemplar escolhido (RPC `solicitar_emprestimo`). */
export async function solicitarEmprestimo(exemplarId: string): Promise<void> {
  const { error } = await supabase.rpc('solicitar_emprestimo', {
    p_exemplar_id: exemplarId,
  });
  if (error) throw new Error(traduzirErro(error));
}

/** Cancela a própria solicitação antes da retirada (RPC `cancelar_solicitacao`). */
export async function cancelarSolicitacao(emprestimoId: string): Promise<void> {
  const { error } = await supabase.rpc('cancelar_solicitacao', {
    p_emprestimo_id: emprestimoId,
  });
  if (error) throw new Error(traduzirErro(error));
}

/** Empréstimos do próprio usuário (RLS restringe ao próprio histórico). */
export async function listarMeusEmprestimos(limite = 100): Promise<Emprestimo[]> {
  const { data, error } = await supabase
    .from('emprestimos')
    .select(CAMPOS_EMPrestimo)
    .order('solicitado_em', { ascending: false })
    .limit(limite);

  if (error) throw new Error(traduzirErro(error));
  return (data as unknown as Emprestimo[]) ?? [];
}

/** Consulta administrativa de empréstimos por situação (gestor/administrador). */
export async function listarEmprestimosAdmin(
  situacoes: SituacaoEmprestimo[],
  limite = 200,
): Promise<Emprestimo[]> {
  let consulta = supabase
    .from('emprestimos')
    .select(CAMPOS_EMPrestimo)
    .in('situacao', situacoes)
    .limit(limite);

  const ordem = situacoes.includes('aguardando_retirada')
    ? 'retirar_ate'
    : situacoes.includes('devolvido') || situacoes.includes('cancelado')
      ? 'atualizado_em'
      : 'devolver_ate';

  consulta = consulta.order(ordem, { ascending: situacoes.includes('aguardando_retirada') });

  const { data, error } = await consulta;
  if (error) throw new Error(traduzirErro(error));
  return (data as unknown as Emprestimo[]) ?? [];
}

/** Confirma a retirada física do exemplar (RPC `confirmar_retirada`). */
export async function confirmarRetirada(emprestimoId: string): Promise<void> {
  const { error } = await supabase.rpc('confirmar_retirada', {
    p_emprestimo_id: emprestimoId,
  });
  if (error) throw new Error(traduzirErro(error));
}

/**
 * Registra a devolução (RPC `registrar_devolucao`).
 * Quando o exemplar está danificado, o servidor também o desativa com observação.
 */
export async function registrarDevolucao(
  emprestimoId: string,
  opcoes: { danificado?: boolean; observacao?: string } = {},
): Promise<void> {
  const { error } = await supabase.rpc('registrar_devolucao', {
    p_emprestimo_id: emprestimoId,
    p_exemplar_danificado: Boolean(opcoes.danificado),
    p_observacao: opcoes.observacao?.trim() || null,
  });
  if (error) throw new Error(traduzirErro(error));
}
