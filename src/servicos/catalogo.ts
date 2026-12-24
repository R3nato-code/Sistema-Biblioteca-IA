import { supabase } from './supabase';
import type {
  ExemplarDisponivel,
  FiltroCatalogo,
  ItemCatalogo,
  Livro,
  ResultadoCatalogo,
} from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

function numero(valor: unknown, padrao = 0): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : padrao;
}

function normalizarItem(bruto: Record<string, unknown>): ItemCatalogo {
  return {
    id: String(bruto.id ?? bruto.livro_id ?? ''),
    titulo: String(bruto.titulo ?? ''),
    autor: String(bruto.autor ?? ''),
    isbn: (bruto.isbn as string | null) ?? null,
    editora: (bruto.editora as string | null) ?? null,
    ano_publicacao:
      bruto.ano_publicacao === null || bruto.ano_publicacao === undefined
        ? null
        : numero(bruto.ano_publicacao),
    numero_paginas:
      bruto.numero_paginas === null || bruto.numero_paginas === undefined
        ? null
        : numero(bruto.numero_paginas),
    categoria: String(bruto.categoria ?? ''),
    descricao: (bruto.descricao as string | null) ?? null,
    imagem_url: (bruto.imagem_url as string | null) ?? null,
    exemplares_disponiveis: numero(
      bruto.exemplares_disponiveis ?? bruto.disponiveis ?? bruto.quantidade_disponivel,
    ),
    exemplares_total: numero(
      bruto.exemplares_total ?? bruto.total_exemplares ?? bruto.quantidade_total,
    ),
    ativo: bruto.ativo === undefined ? true : Boolean(bruto.ativo),
  };
}

/**
 * Consulta o catálogo público por meio da função segura `consultar_catalogo`.
 * A função no servidor retorna apenas dados bibliográficos e a contagem de exemplares
 * disponíveis (calculada, nunca armazenada manualmente).
 */
export async function consultarCatalogo(filtro: FiltroCatalogo): Promise<ResultadoCatalogo> {
  const pagina = Math.max(1, filtro.pagina ?? 1);
  const tamanho = Math.min(48, Math.max(1, filtro.tamanho ?? 12));

  const { data, error } = await supabase.rpc('consultar_catalogo', {
    p_busca: filtro.busca?.trim() || null,
    p_categoria: filtro.categoria?.trim() || null,
    p_pagina: pagina,
    p_tamanho: tamanho,
  });

  if (error) throw new Error(traduzirErro(error));

  if (Array.isArray(data)) {
    const itens = data.map((item) => normalizarItem(item as Record<string, unknown>));
    return {
      itens,
      total: (pagina - 1) * tamanho + itens.length,
      categorias: Array.from(new Set(itens.map((i) => i.categoria).filter(Boolean))).sort(),
    };
  }

  const objeto = (data ?? {}) as Record<string, unknown>;
  const listaBruta = Array.isArray(objeto.itens)
    ? objeto.itens
    : Array.isArray(objeto.livros)
      ? objeto.livros
      : [];
  const itens = listaBruta.map((item) => normalizarItem(item as Record<string, unknown>));

  const categoriasBrutas = Array.isArray(objeto.categorias) ? objeto.categorias : [];
  const categorias = Array.from(
    new Set([
      ...categoriasBrutas.map((c) =>
        typeof c === 'string' ? c : String((c as Record<string, unknown>)?.categoria ?? ''),
      ),
      ...itens.map((i) => i.categoria),
    ]),
  )
    .filter(Boolean)
    .sort();

  return {
    itens,
    total: numero(objeto.total ?? objeto.total_registros, (pagina - 1) * tamanho + itens.length),
    categorias,
  };
}

/** Dados bibliográficos públicos de um livro (RLS permite leitura de livros ativos). */
export async function obterLivro(id: string): Promise<Livro> {
  const { data, error } = await supabase.from('livros').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(traduzirErro(error));
  if (!data) throw new Error('Livro não encontrado ou indisponível no catálogo.');
  return data as Livro;
}

/**
 * Lista os exemplares disponíveis de um livro.
 * A função no servidor considera livro ativo, exemplar ativo e ausência de operação ativa.
 */
export async function listarExemplaresDisponiveis(livroId: string): Promise<ExemplarDisponivel[]> {
  const { data, error } = await supabase.rpc('listar_exemplares_disponiveis', {
    p_livro_id: livroId,
  });
  if (error) throw new Error(traduzirErro(error));
  const lista = Array.isArray(data) ? data : [];
  return lista.map((item) => {
    const registro = item as Record<string, unknown>;
    return {
      id: String(registro.id ?? ''),
      codigo: String(registro.codigo ?? ''),
      observacoes: (registro.observacoes as string | null) ?? null,
    };
  });
}
