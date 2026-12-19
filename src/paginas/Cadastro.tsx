import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, UserPlus } from 'lucide-react';
import { LayoutAuth } from '@/componentes/LayoutAuth';
import { IconeGoogle } from '@/componentes/IconeGoogle';
import { useAuth } from '@/contextos/AuthContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { traduzirErro } from '@/utilitarios/erros';

const SENHA_MINIMA = 6;

export function PaginaCadastro() {
  const { sessao, carregando, cadastrar, entrarComGoogle } = useAuth();
  const { avisar } = useAviso();
  const navegar = useNavigate();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aguardandoEmail, setAguardandoEmail] = useState(false);

  if (!carregando && sessao && !aguardandoEmail) {
    return <Navigate to="/" replace />;
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);

    if (nome.trim().length < 3) {
      setErro('Informe seu nome completo.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErro('Informe um e-mail válido.');
      return;
    }
    if (senha.length < SENHA_MINIMA) {
      setErro(`A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.`);
      return;
    }
    if (senha !== confirmacao) {
      setErro('As senhas informadas não coincidem.');
      return;
    }

    setEnviando(true);
    try {
      const { precisaConfirmar } = await cadastrar({ nome, email, senha, telefone });
      if (precisaConfirmar) {
        setAguardandoEmail(true);
      } else {
        avisar('Conta criada com sucesso. Bem-vindo(a)!', 'sucesso');
        navegar('/', { replace: true });
      }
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

  if (aguardandoEmail) {
    return (
      <LayoutAuth>
        <div className="auth-sucesso">
          <span className="auth-sucesso-icone" aria-hidden="true">
            <CheckCircle2 size={34} />
          </span>
          <h1>Confirme seu e-mail</h1>
          <p>
            Enviamos um link de confirmação para <strong>{email}</strong>. Abra o link da mensagem
            para ativar sua conta. Se não encontrar, verifique a pasta de spam.
          </p>
          <Link to="/login" className="btn btn-primario btn-bloco">
            Ir para o login
          </Link>
          <button
            type="button"
            className="btn btn-fantasma btn-bloco"
            onClick={() => setAguardandoEmail(false)}
          >
            Voltar ao cadastro
          </button>
        </div>
      </LayoutAuth>
    );
  }

  return (
    <LayoutAuth>
      <div className="auth-cabecalho">
        <span className="sobrescrito">Novo leitor</span>
        <h1>Criar sua conta</h1>
        <p>O cadastro é gratuito e dá acesso ao catálogo, solicitações e ao assistente de IA.</p>
      </div>

      {erro && (
        <div className="alerta alerta-erro" role="alert">
          <p>{erro}</p>
        </div>
      )}

      <button type="button" className="btn btn-google btn-bloco" onClick={comGoogle}>
        <IconeGoogle /> Cadastrar com Google
      </button>

      <div className="divisor">
        <span>ou com e-mail e senha</span>
      </div>

      <form className="formulario" onSubmit={submeter} noValidate>
        <div className="campo">
          <label htmlFor="cad-nome">Nome completo</label>
          <input
            id="cad-nome"
            type="text"
            autoComplete="name"
            placeholder="Maria da Silva"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
          />
        </div>

        <div className="formulario-linha">
          <div className="campo">
            <label htmlFor="cad-email">E-mail</label>
            <input
              id="cad-email"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="campo">
            <label htmlFor="cad-telefone">
              Telefone <span className="opcional">(opcional)</span>
            </label>
            <input
              id="cad-telefone"
              type="tel"
              autoComplete="tel"
              placeholder="(42) 99999-0000"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />
          </div>
        </div>

        <div className="formulario-linha">
          <div className="campo">
            <label htmlFor="cad-senha">Senha</label>
            <div className="campo-com-icone">
              <input
                id="cad-senha"
                type={mostrarSenha ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder={`Mínimo de ${SENHA_MINIMA} caracteres`}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                minLength={SENHA_MINIMA}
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
          <div className="campo">
            <label htmlFor="cad-confirmacao">Confirmar senha</label>
            <input
              id="cad-confirmacao"
              type={mostrarSenha ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repita a senha"
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              minLength={SENHA_MINIMA}
              required
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primario btn-bloco" disabled={enviando || carregando}>
          {enviando ? 'Criando conta…' : (
            <>
              <UserPlus size={18} aria-hidden="true" /> Criar conta
            </>
          )}
        </button>
      </form>

      <p className="auth-rodape">
        Já possui conta? <Link to="/login">Entrar</Link>
      </p>
      <p className="auth-nota">
        Ao criar a conta você concorda em fornecer informações verdadeiras. Seus dados pessoais são
        usados apenas para a gestão da biblioteca e protegidos conforme a legislação aplicável.
      </p>
    </LayoutAuth>
  );
}
