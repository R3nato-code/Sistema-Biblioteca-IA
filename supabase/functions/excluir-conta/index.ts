import {
  authenticateRequest,
  createServiceClient,
} from '../_shared/auth.ts';
import { handleOptions, jsonResponse, methodNotAllowed } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return methodNotAllowed();

  try {
    const auth = await authenticateRequest(req);
    if (!auth) {
      return jsonResponse({ erro: 'É necessário estar autenticado para excluir a conta.' }, 401);
    }

    const service = createServiceClient();
    const { error: rpcError } = await service.rpc('concluir_exclusao_conta', {
      p_usuario_id: auth.user.id,
    });

    if (rpcError) {
      const message = rpcError.message || 'Não foi possível excluir a conta.';
      const status = rpcError.code === 'P0001' ? 409
        : rpcError.code === 'P0002' ? 404
        : rpcError.code === '42501' ? 403
        : 400;
      return jsonResponse({ erro: message }, status);
    }

    // Anonimiza o e-mail no Auth de forma determinística e bloqueia novas sessões.
    const emailAnonimizado = `usuario-excluido-${auth.user.id}@excluido.invalid`;
    const { error: authError } = await service.auth.admin.updateUserById(auth.user.id, {
      email: emailAnonimizado,
      email_confirm: true,
      user_metadata: {},
      ban_duration: '876000h',
    });

    if (authError) {
      console.error('Falha ao finalizar anonimização no Auth:', authError.message);
      return jsonResponse(
        {
          erro: 'Os dados do perfil foram anonimizados, mas não foi possível finalizar o encerramento da conta. Tente novamente.',
        },
        500,
      );
    }

    return jsonResponse({ ok: true, sucesso: true });
  } catch (error) {
    console.error('Erro inesperado em excluir-conta:', error);
    return jsonResponse({ erro: 'Erro interno ao excluir a conta.' }, 500);
  }
});
