/** Tradução e normalização de erros para mensagens em português do Brasil. */

interface ErroSupabase {
  message?: string;
  details?: string;
  hint?: string;
  code?: string;
}

const MENSAGENS_POR_CODIGO: Record<string, string> = {
  '42P01': 'A estrutura do banco de dados ainda não foi criada. Execute as migrations do Supabase.',
  '42883': 'Esta operação ainda não está disponível no servidor.',
  PGRST202:
    'A função necessária ainda não foi publicada no banco de dados. Verifique as migrations do Supabase.',
  PGRST205:
    'A tabela necessária ainda não foi publicada no banco de dados. Verifique as migrations do Supabase.',
  '42501': 'Você não tem permissão para executar esta operação.',
  '23505': 'Já existe um registro com estas informações.',
  '23503': 'Este registro está vinculado a outras operações e não pode ser alterado agora.',
  '23514': 'Os dados informados não atendem às regras da biblioteca.',
  '22P02': 'Algum dado informado é inválido.',
  'PGRST116': 'Registro não encontrado.',
};

export function traduzirErro(erro: unknown): string {
  if (!erro) return 'Ocorreu um erro inesperado. Tente novamente.';
  if (typeof erro === 'string') return erro;

  const e = erro as ErroSupabase;
  const codigo = e.code ?? '';

  if (codigo && MENSAGENS_POR_CODIGO[codigo]) {
    return MENSAGENS_POR_CODIGO[codigo];
  }

  const mensagem = e.message ?? '';

  if (/failed to fetch|networkerror|network request failed/i.test(mensagem)) {
    return 'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.';
  }
  if (/jwt|token|session/i.test(mensagem)) {
    return 'Sua sessão expirou. Entre novamente para continuar.';
  }
  if (/invalid login credentials/i.test(mensagem)) {
    return 'E-mail ou senha incorretos.';
  }
  if (/email not confirmed/i.test(mensagem)) {
    return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
  }
  if (/user already registered/i.test(mensagem)) {
    return 'Este e-mail já possui uma conta. Tente entrar.';
  }
  if (/password should be at least/i.test(mensagem)) {
    return 'A senha não atende ao tamanho mínimo exigido.';
  }
  if (/rate limit|too many requests/i.test(mensagem)) {
    return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
  }
  if (/row-level security|permission denied/i.test(mensagem)) {
    return 'Você não tem permissão para acessar estes dados.';
  }

  // Mensagens de negócio lançadas por funções do banco já vêm em português.
  return mensagem || 'Não foi possível concluir a operação. Tente novamente.';
}
