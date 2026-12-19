import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutAuth } from '@/componentes/LayoutAuth';
import { Carregando } from '@/componentes/Carregando';
import { supabase } from '@/servicos/supabase';
import { useAuth } from '@/contextos/AuthContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { traduzirErro } from '@/utilitarios/erros';

/**
 * Ponto de retorno do OAuth (Google), confirmação de e-mail e recuperação de senha.
 * O Supabase Auth processa o retorno automaticamente; aqui apenas aguardamos a sessão.
 */
export function PaginaAuthCallback() {
  const { sessao, carregando } = useAuth();
  const { avisar } = useAviso();
  const navegar = useNavigate();
  const [erro, setErro] = useState<string | null>(null);
  const processouOtp = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const erroDescricao = params.get('error_description') || params.get('error');
    if (erroDescricao) {
      setErro(erroDescricao);
      return;
    }

    const tokenHash = params.get('token_hash');
    const tipo = params.get('type');
    if (tokenHash && tipo && !processouOtp.current) {
      processouOtp.current = true;
      supabase.auth
        .verifyOtp({ token_hash: tokenHash, type: tipo as 'signup' | 'recovery' | 'email' })
        .then(({ error }) => {
          if (error) setErro(traduzirErro(error));
        })
        .catch((e) => setErro(traduzirErro(e)));
    }
  }, []);

  useEffect(() => {
    if (sessao) {
      // Se o retorno for de recuperação de senha, encaminha para a tela de nova senha.
      const params = new URLSearchParams(window.location.search);
      if (params.get('type') === 'recovery') {
        navegar('/redefinir-senha', { replace: true });
        return;
      }
      avisar('Acesso confirmado. Bem-vindo(a)!', 'sucesso');
      navegar('/', { replace: true });
    }
  }, [sessao, navegar, avisar]);

  useEffect(() => {
    if (carregando || sessao || erro) return;
    const temporizador = window.setTimeout(() => {
      setErro(
        'Não foi possível concluir a autenticação. O link pode ter expirado. Tente entrar novamente.',
      );
    }, 2500);
    return () => window.clearTimeout(temporizador);
  }, [carregando, sessao, erro]);

  return (
    <LayoutAuth>
      {erro ? (
        <div className="auth-sucesso">
          <h1>Não foi possível confirmar o acesso</h1>
          <p>{erro}</p>
          <Link to="/login" className="btn btn-primario btn-bloco">
            Ir para o login
          </Link>
        </div>
      ) : (
        <Carregando texto="Confirmando seu acesso…" />
      )}
    </LayoutAuth>
  );
}
