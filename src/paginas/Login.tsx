import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { LayoutAuth } from '@/componentes/LayoutAuth';
import { IconeGoogle } from '@/componentes/IconeGoogle';
import { useAuth } from '@/contextos/AuthContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { traduzirErro } from '@/utilitarios/erros';

function destinoSeguro(): string {
  const params = new URLSearchParams(window.location.search);
  const destino = params.get('destino');
  if (destino && destino.startsWith('/') && !destino.startsWith('//')) return destino;
  return '/';
}

export function PaginaLogin() {
  const { sessao, carregando, entrar, entrarComGoogle } = useAuth();
  const { avisar } = useAviso();
  const navegar = useNavigate();
  const local = useLocation();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!carregando && sessao) {
    return <Navigate to={destinoSeguro()} replace />;
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    if (!email.trim() || !senha) {
      setErro('Informe seu e-mail e sua senha.');
      return;
    }
    setEnviando(true);
    try {
      await entrar(email, senha);
      avisar('Bem-vindo(a) de volta!', 'sucesso');
      navegar(destinoSeguro(), { replace: true });
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviando(false);
    }
  }

  async function comGoogle() {
    setErro(null);
    try {
      await entrarComGoogle();
    } catch (e) {
      setErro(traduzirErro(e));
    }
  }

  return (
    <LayoutAuth>
      <div className="auth-cabecalho">
        <span className="sobrescrito">Acesso ao sistema</span>
        <h1>Entrar na sua conta</h1>
        <p>Use seu e-mail e senha ou entre com o Google.</p>
      </div>

      {local.search.includes('destino=') && (
        <p className="dica">Faça login para continuar de onde parou.</p>
      )}

      {erro && (
        <div className="alerta alerta-erro" role="alert">
          <p>{erro}</p>
        </div>
      )}

      <button type="button" className="btn btn-google btn-bloco" onClick={comGoogle}>
        <IconeGoogle /> Continuar com Google
      </button>

      <div className="divisor">
        <span>ou com e-mail e senha</span>
      </div>

      <form className="formulario" onSubmit={submeter} noValidate>
        <div className="campo">
          <label htmlFor="login-email">E-mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="campo">
          <div className="campo-rotulo-linha">
            <label htmlFor="login-senha">Senha</label>
            <Link to="/recuperar-senha" className="link-sutil link-pequeno">
              Esqueceu a senha?
            </Link>
          </div>
          <div className="campo-com-icone">
            <input
              id="login-senha"
              type={mostrarSenha ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Sua senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
            <button
              type="button"
              className="icone-botao"
              onClick={() => setMostrarSenha((v) => !v)}
              aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {mostrarSenha ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primario btn-bloco" disabled={enviando || carregando}>
          {enviando ? 'Entrando…' : (
            <>
              <LogIn size={18} aria-hidden="true" /> Entrar
            </>
          )}
        </button>
      </form>

      <p className="auth-rodape">
        Ainda não tem conta? <Link to="/cadastro">Cadastre-se gratuitamente</Link>
      </p>
    </LayoutAuth>
  );
}
