import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck, Send } from 'lucide-react';
import { LayoutAuth } from '@/componentes/LayoutAuth';
import { useAuth } from '@/contextos/AuthContexto';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaRecuperarSenha() {
  const { recuperarSenha } = useAuth();
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErro('Informe um e-mail válido.');
      return;
    }
    setEnviando(true);
    try {
      await recuperarSenha(email);
      setEnviado(true);
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <LayoutAuth>
      {enviado ? (
        <div className="auth-sucesso">
          <span className="auth-sucesso-icone" aria-hidden="true">
            <MailCheck size={34} />
          </span>
          <h1>Verifique seu e-mail</h1>
          <p>
            Se existir uma conta cadastrada com <strong>{email}</strong>, enviaremos um link para
            redefinir a senha. O link tem validade limitada e só pode ser usado uma vez.
          </p>
          <div className="alerta alerta-info">
            <p>
              Entrou com o Google? A senha é administrada pelo próprio Google — use o botão
              “Continuar com Google” na tela de login.
            </p>
          </div>
          <Link to="/login" className="btn btn-primario btn-bloco">
            Voltar ao login
          </Link>
        </div>
      ) : (
        <>
          <div className="auth-cabecalho">
            <span className="sobrescrito">Recuperação de acesso</span>
            <h1>Esqueceu sua senha?</h1>
            <p>Informe o e-mail cadastrado e enviaremos um link para criar uma nova senha.</p>
          </div>

          {erro && (
            <div className="alerta alerta-erro" role="alert">
              <p>{erro}</p>
            </div>
          )}

          <form className="formulario" onSubmit={submeter} noValidate>
            <div className="campo">
              <label htmlFor="rec-email">E-mail</label>
              <input
                id="rec-email"
                type="email"
                autoComplete="email"
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primario btn-bloco" disabled={enviando}>
              {enviando ? 'Enviando…' : (
                <>
                  <Send size={17} aria-hidden="true" /> Enviar link de recuperação
                </>
              )}
            </button>
          </form>

          <p className="auth-rodape">
            <Link to="/login" className="link-sutil">
              <ArrowLeft size={15} aria-hidden="true" /> Voltar ao login
            </Link>
          </p>
        </>
      )}
    </LayoutAuth>
  );
}
