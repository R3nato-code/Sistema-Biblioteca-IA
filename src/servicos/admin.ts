import { supabase } from './supabase';
import type {
  Exemplar,
  ExemplarDetalhado,
  Livro,
  LivroMaisEmprestado,
  NovoLivro,
  RelatorioGeral,
  ResumoEmprestimos,
} from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

function numero(valor: unknown, padrao = 0): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : padrao;
}

function limparLivro(dados: NovoLivro): NovoLivro {
  return {
    titulo: dados.titulo.trim(),
    autor: dados.autor.trim(),
    categoria: dados.categoria.trim(),
    numero_paginas: Number(dados.numero_paginas),
    isbn: dados.isbn?.trim() || null,
    editora: dados.editora?.trim() || null,
    ano_publicacao:
      dados.ano_publicacao === null || dados.ano_publicacao === undefined
        ? null
        : Number(dados.ano_publicacao),
    descricao: dados.descricao?.trim() || null,
    imagem_url: dados.imagem_url?.trim() || null,
  };
}

/* ----------------------------- Livros ----------------------------- */

export async function listarLivrosAdmin(busca?: string): Promise<Livro[]> {
  let consulta = supabase.from('livros').select('*').order('titulo', { ascending: true });
  if (busca?.trim()) {
    const termo = busca.trim().replace(/[%,]/g, ' ');
    consulta = consulta.or(
      `titulo.ilike.%${termo}%,autor.ilike.%${termo}%,categoria.ilike.%${termo}%`,
    );
  }
  const { data, error } = await consulta;
  if (error) throw new Error(traduzirErro(error));
  return (data as Livro[]) ?? [];
}

function extrairRegistro(data: unknown): Record<string, unknown> | null {
  if (Array.isArray(data)) return (data[0] as Record<string, unknown>) ?? null;
  if (data && typeof data === 'object') return data as Record<string, unknown>;
  return null;
}

/** Toda alteração de estado do catálogo passa por RPC (Regra de Ouro — docs/arquitetura.md). */
export async function criarLivro(dados: NovoLivro): Promise<Livro> {
  const { data, error } = await supabase.rpc('salvar_livro', {
    p_livro_id: null,
    p_dados: limparLivro(dados),
  });
  if (error) throw new Error(traduzirErro(error));
  const registro = extrairRegistro(data);
  if (!registro) throw new Error('Não foi possível cadastrar o livro.');
  return registro as unknown as Livro;
}

export async function atualizarLivro(id: string, dados: NovoLivro): Promise<Livro> {
  const { data, error } = await supabase.rpc('salvar_livro', {
    p_livro_id: id,
    p_dados: limparLivro(dados),
  });
  if (error) throw new Error(traduzirErro(error));
  const registro = extrairRegistro(data);
  if (!registro) throw new Error('Não foi possível atualizar o livro.');
  return registro as unknown as Livro;
}

/** Ativação/desativação de livro. A regra impede desativar com operações ativas. */
export async function definirAtivoLivro(id: string, ativo: boolean): Promise<void> {
  const { error } = await supabase.rpc('definir_ativo_livro', {
    p_livro_id: id,
    p_ativo: ativo,
  });
  if (error) throw new Error(traduzirErro(error));
}

/* --------------------------- Exemplares --------------------------- */

export async function listarExemplares(livroId?: string): Promise<ExemplarDetalhado[]> {
  let consulta = supabase
    .from('exemplares')
    .select('*, livros (id, titulo, autor, categoria, imagem_url)')
    .order('codigo', { ascending: true })
    .limit(300);
  if (livroId) consulta = consulta.eq('livro_id', livroId);
  const { data, error } = await consulta;
  if (error) throw new Error(traduzirErro(error));
  return (data as unknown as ExemplarDetalhado[]) ?? [];
}

/**
 * Cadastra um ou vários exemplares de uma vez.
 * A geração dos códigos únicos (EX-000001, ...) é responsabilidade do servidor.
 */
export async function cadastrarExemplares(
  livroId: string,
  quantidade: number,
  observacoes?: string,
): Promise<Exemplar[]> {
  const { data, error } = await supabase.rpc('cadastrar_exemplares', {
    p_livro_id: livroId,
    p_quantidade: quantidade,
    p_observacoes: observacoes?.trim() || null,
  });
  if (error) throw new Error(traduzirErro(error));
  return (Array.isArray(data) ? data : []) as Exemplar[];
}

/**
 * Desativa ou reativa um exemplar via RPC.
 * Na desativação, `observacao` registra o motivo; na reativação, o histórico é preservado.
 */
export async function definirAtivoExemplar(
  id: string,
  ativo: boolean,
  observacao?: string,
): Promise<void> {
  const { error } = await supabase.rpc('definir_ativo_exemplar', {
    p_exemplar_id: id,
    p_ativo: ativo,
    p_observacao: observacao?.trim() || null,
  });
  if (error) throw new Error(traduzirErro(error));
}

/* ------------------------- Capas (Storage) ------------------------ */

export async function enviarCapa(arquivo: File): Promise<string> {
  if (!arquivo.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem (JPG, PNG ou WebP).');
  }
  if (arquivo.size > 5 * 1024 * 1024) {
    throw new Error('A imagem deve ter no máximo 5 MB.');
  }
  const extensao = arquivo.name.split('.').pop()?.toLowerCase() || 'jpg';
  const caminho = `capas/${crypto.randomUUID()}.${extensao}`;
  const { error } = await supabase.storage.from('capas').upload(caminho, arquivo, {
    cacheControl: '3600',
    upsert: false,
  });
  if (error) {
    throw new Error(
      `Não foi possível enviar a imagem: ${traduzirErro(error)} Verifique se o bucket público "capas" foi criado.`,
    );
  }
  return supabase.storage.from('capas').getPublicUrl(caminho).data.publicUrl;
}

/* --------------------------- Relatórios --------------------------- */

/**
 * Resumo administrativo consolidado (RPC `relatorio_geral`).
 * Os números são calculados no banco a partir de dados reais.
 */
export async function obterRelatorioGeral(): Promise<RelatorioGeral> {
  const { data, error } = await supabase.rpc('relatorio_geral');
  if (error) throw new Error(traduzirErro(error));

  const bruto = (data ?? {}) as Record<string, unknown>;
  const emp = (bruto.emprestimos ?? {}) as Record<string, unknown>;
  const maisBrutos = Array.isArray(bruto.mais_emprestados) ? bruto.mais_emprestados : [];

  const resumo: ResumoEmprestimos = {
    aguardando_retirada: numero(emp.aguardando_retirada),
    emprestado: numero(emp.emprestado),
    atrasado: numero(emp.atrasado),
    devolvido: numero(emp.devolvido),
    cancelado: numero(emp.cancelado),
  };

  const maisEmprestados: LivroMaisEmprestado[] = maisBrutos.map((item) => {
    const r = item as Record<string, unknown>;
    return {
      livro_id: String(r.livro_id ?? r.id ?? ''),
      titulo: String(r.titulo ?? ''),
      autor: String(r.autor ?? ''),
      total_emprestimos: numero(r.total_emprestimos ?? r.total ?? r.quantidade),
    };
  });

  const dispBruto = bruto.total_exemplares_disponiveis ?? bruto.exemplares_disponiveis;
  const indispBruto = bruto.total_exemplares_indisponiveis ?? bruto.exemplares_indisponiveis;

  return {
    total_livros_ativos: numero(bruto.total_livros_ativos),
    total_livros_inativos: numero(bruto.total_livros_inativos),
    total_exemplares_ativos: numero(bruto.total_exemplares_ativos),
    total_exemplares_inativos: numero(bruto.total_exemplares_inativos),
    total_exemplares_disponiveis:
      dispBruto === undefined || dispBruto === null ? undefined : numero(dispBruto),
    total_exemplares_indisponiveis:
      indispBruto === undefined || indispBruto === null ? undefined : numero(indispBruto),
    emprestimos: resumo,
    mais_emprestados: maisEmprestados,
  };
}
