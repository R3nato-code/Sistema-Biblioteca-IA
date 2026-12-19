import { supabase } from './supabase';
import { traduzirErro } from '@/utilitarios/erros';

/**
 * Assistente de IA (Google Gemini) por meio da Edge Function `assistente-ia`.
 * O servidor autentica o usuário, aplica as permissões e executa apenas ferramentas
 * de consulta autorizadas. Cada pergunta é tratada de forma independente.
 */
export async function perguntarAssistente(pergunta: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('assistente-ia', {
    body: { pergunta: pergunta.trim() },
  });

  if (error) {
    let detalhe = traduzirErro(error);
    try {
      const corpo = await (error as { context?: Response }).context?.json?.();
      if (corpo?.erro || corpo?.error || corpo?.mensagem) {
        detalhe = String(corpo.erro ?? corpo.error ?? corpo.mensagem);
      }
    } catch {
      /* mantém a mensagem padrão */
    }
    throw new Error(detalhe);
  }

  if (data?.erro || data?.error) {
    throw new Error(String(data.erro ?? data.error));
  }

  const resposta =
    data?.resposta ?? data?.resposta_texto ?? data?.texto ?? data?.message ?? data?.content;
  if (!resposta || typeof resposta !== 'string') {
    throw new Error('O assistente não retornou uma resposta. Tente reformular a pergunta.');
  }
  return resposta;
}
