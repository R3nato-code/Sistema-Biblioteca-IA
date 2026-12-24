/**
 * Tipos compartilhados do domínio da biblioteca.
 * Espelham o modelo definido em requisitos.md (seção 12).
 */

export type Funcao = 'usuario' | 'gestor' | 'administrador_principal';

export type SituacaoEmprestimo =
  | 'aguardando_retirada'
  | 'emprestado'
  | 'atrasado'
  | 'devolvido'
  | 'cancelado';

export interface Perfil {
  id: string;
  nome: string;
  telefone: string | null;
  funcao: Funcao;
  /** Campo previsto pela regra de bloqueio (seção 3.5). Pode não existir até o back-end publicá-lo. */
  bloqueado?: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface Livro {
  id: string;
  titulo: string;
  autor: string;
  isbn: string | null;
  editora: string | null;
  ano_publicacao: number | null;
  numero_paginas: number | null;
  categoria: string;
  descricao: string | null;
  imagem_url: string | null;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface Exemplar {
  id: string;
  livro_id: string;
  codigo: string;
  observacoes: string | null;
  ativo: boolean;
  criado_em: string;
}

export interface ExemplarDetalhado extends Exemplar {
  livros?: Pick<Livro, 'id' | 'titulo' | 'autor' | 'categoria' | 'imagem_url'> | null;
}

export interface Emprestimo {
  id: string;
  usuario_id: string;
  exemplar_id: string;
  situacao: SituacaoEmprestimo;
  solicitado_em: string;
  retirar_ate: string | null;
  retirado_em: string | null;
  devolver_ate: string | null;
  devolvido_em: string | null;
  cancelado_em: string | null;
  motivo_cancelamento: string | null;
  criado_em: string;
  atualizado_em: string;
  exemplares?: ExemplarDetalhado | null;
  perfis?: Pick<Perfil, 'id' | 'nome' | 'funcao'> | null;
}

export interface Notificacao {
  id: string;
  usuario_id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  referencia_id: string | null;
  referencia_tipo: string | null;
  lida: boolean;
  criado_em: string;
}

export interface ItemCatalogo {
  id: string;
  titulo: string;
  autor: string;
  isbn: string | null;
  editora: string | null;
  ano_publicacao: number | null;
  numero_paginas: number | null;
  categoria: string;
  descricao: string | null;
  imagem_url: string | null;
  exemplares_disponiveis: number;
  exemplares_total: number;
  ativo: boolean;
}

export interface ResultadoCatalogo {
  itens: ItemCatalogo[];
  total: number;
  categorias: string[];
}

export interface FiltroCatalogo {
  busca?: string;
  categoria?: string;
  pagina?: number;
  tamanho?: number;
}

export interface ExemplarDisponivel {
  id: string;
  codigo: string;
  observacoes: string | null;
}

export interface ResumoEmprestimos {
  aguardando_retirada: number;
  emprestado: number;
  atrasado: number;
  devolvido: number;
  cancelado: number;
}

export interface LivroMaisEmprestado {
  livro_id: string;
  titulo: string;
  autor: string;
  total_emprestimos: number;
}

export interface RelatorioGeral {
  total_livros_ativos: number;
  total_livros_inativos: number;
  total_exemplares_ativos: number;
  total_exemplares_inativos: number;
  total_exemplares_disponiveis?: number;
  total_exemplares_indisponiveis?: number;
  emprestimos: ResumoEmprestimos;
  mais_emprestados: LivroMaisEmprestado[];
}

export const SITUACOES: Record<SituacaoEmprestimo, string> = {
  aguardando_retirada: 'Aguardando retirada',
  emprestado: 'Emprestado',
  atrasado: 'Atrasado',
  devolvido: 'Devolvido',
  cancelado: 'Cancelado',
};

export const FUNCOES: Record<Funcao, string> = {
  usuario: 'Usuário',
  gestor: 'Gestor',
  administrador_principal: 'Administrador principal',
};

export interface NovoLivro {
  titulo: string;
  autor: string;
  categoria: string;
  numero_paginas: number;
  isbn?: string | null;
  editora?: string | null;
  ano_publicacao?: number | null;
  descricao?: string | null;
  imagem_url?: string | null;
}
