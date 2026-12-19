import {
  createServiceClient,
  escapeHtml,
  isServiceRequest,
} from '../_shared/auth.ts';
import { handleOptions, jsonResponse, methodNotAllowed } from '../_shared/cors.ts';

interface NotificacaoFila {
  id: string;
  email: string;
  nome: string;
  titulo: string;
  mensagem: string;
  tipo: string;
  tentativas: number;
}

function normalizarRemetente(valor: string): string {
  return valor.replace(/[\r\n]+/g, ' ').trim();
}

function montarHtml(nome: string, titulo: string, mensagem: string): string {
  const nomeSeguro = escapeHtml(nome || 'usuário');
  const tituloSeguro = escapeHtml(titulo);
  const mensagemSegura = escapeHtml(mensagem).replaceAll('\n', '<br />');

  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:10px;padding:28px;border:1px solid #e5e7eb;">
            <tr>
              <td style="font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#2563eb;font-weight:bold;padding-bottom:12px;">
                Biblioteca IA
              </td>
            </tr>
            <tr>
              <td style="font-size:20px;font-weight:bold;padding-bottom:12px;color:#111827;">
                ${tituloSeguro}
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.6;padding-bottom:16px;">
                Olá, ${nomeSeguro}!<br /><br />
                ${mensagemSegura}
              </td>
            </tr>
            <tr>
              <td style="font-size:12px;line-height:1.5;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:14px;">
                Esta é uma mensagem automática do sistema da biblioteca. Por favor, não responda a este e-mail.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function enviarEmail(
  apiKey: string,
  remetente: string,
  notificacao: NotificacaoFila,
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const assunto = `${notificacao.titulo.replace(/[\r\n]+/g, ' ')} - Biblioteca IA`;
  const html = montarHtml(notificacao.nome, notificacao.titulo, notificacao.mensagem);
  const text = `Olá, ${notificacao.nome || 'usuário'}!\n\n${notificacao.mensagem}\n\nMensagem automática do sistema da biblioteca.`;

  try {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: remetente,
        to: [notificacao.email],
        subject: assunto,
        html,
        text,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!resposta.ok) {
      const corpo = (await resposta.text()).slice(0, 500);
      return {
        ok: false,
        erro: `Resend HTTP ${resposta.status}: ${corpo || resposta.statusText}`,
      };
    }

    return { ok: true };
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : 'Erro desconhecido ao enviar e-mail.';
    return { ok: false, erro: mensagem };
  }
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return methodNotAllowed();

  if (!isServiceRequest(req)) {
    return jsonResponse({ erro: 'Não autorizado.' }, 401);
  }

  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
  const remetenteBruto = Deno.env.get('EMAIL_FROM')?.trim();
  if (!apiKey || !remetenteBruto) {
    return jsonResponse(
      {
        erro: 'Serviço de e-mail não configurado. Defina RESEND_API_KEY e EMAIL_FROM nas secrets das Edge Functions.',
      },
      503,
    );
  }
  const remetente = normalizarRemetente(remetenteBruto);

  let limite = 20;
  try {
    const texto = await req.text();
    if (texto.trim() !== '') {
      const corpo = JSON.parse(texto);
      if (typeof corpo?.limite === 'number' && Number.isFinite(corpo.limite)) {
        limite = Math.min(Math.max(Math.trunc(corpo.limite), 1), 50);
      }
    }
  } catch {
    // Corpo vazio ou inválido: usa o limite padrão.
  }

  try {
    const service = createServiceClient();
    const { data, error } = await service.rpc('reivindicar_notificacoes_email', {
      p_limite: limite,
    });

    if (error) {
      console.error('Erro ao reivindicar notificações de e-mail:', error.message);
      return jsonResponse({ erro: 'Não foi possível ler a fila de e-mails.' }, 500);
    }

    const fila = (Array.isArray(data) ? data : []) as NotificacaoFila[];
    let enviadas = 0;
    let falhas = 0;

    for (const notificacao of fila) {
      const resultado = await enviarEmail(apiKey, remetente, notificacao);

      const { error: erroRegistro } = await service.rpc('registrar_resultado_email', {
        p_notificacao_id: notificacao.id,
        p_sucesso: resultado.ok,
        p_erro: resultado.ok ? null : resultado.erro,
      });

      if (erroRegistro) {
        console.error('Erro ao registrar resultado do e-mail:', erroRegistro.message);
      }

      if (resultado.ok) {
        enviadas += 1;
      } else {
        falhas += 1;
        console.warn('Falha no envio de notificação:', notificacao.id, resultado.erro);
      }
    }

    return jsonResponse({
      processadas: fila.length,
      enviadas,
      falhas,
    });
  } catch (error) {
    console.error('Erro inesperado em notificacoes:', error);
    return jsonResponse({ erro: 'Erro interno ao processar a fila de e-mails.' }, 500);
  }
});
