import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { LayoutAuth } from '@/componentes/LayoutAuth';
import { Carregando } from '@/componentes/Carregando';
import { useAuth } from '@/contextos/AuthContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { traduzirErro } from '@/utilitarios/erros';

const SENHA_MINIMA = 6;

export function PaginaRedefinirSenha() {
  const { sessao, carregando, redefinirSenha } = useAuth();
  const { avisar } = useAviso();
  const navegar = useNavigate();

  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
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
      await redefinirSenha(senha);
      avisar('Senha atualizada com sucesso.', 'sucesso');
      navegar('/', { replace: true });
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) {
    return (
      <LayoutAuth>
        <Carregando texto="Validando o link de recuperação…" />
      </LayoutAuth>
    );
  }

  if (!sessao) {
    return (
      <LayoutAuth>
        <div className="auth-sucesso">
          <h1>Link inválido ou expirado</h1>
          <p>
            O link de recuperação não é mais válido. Solicite um novo link para redefinir sua senha.
          </p>
          <Link to="/recuperar-senha" className="btn btn-primario btn-bloco">
            Solicitar novo link
          </Link>
          <Link to="/login" className="btn btn-fantasma btn-bloco">
            Voltar ao login
          </Link>
        </div>
      </LayoutAuth>
    );
  }

  return (
    <LayoutAuth>
      <div className="auth-cabecalho">
        <span className="sobrescrito">Segurança da conta</span>
        <h1>Criar nova senha</h1>
        <p>Escolha uma senha forte, com pelo menos {SENHA_MINIMA} caracteres.</p>
      </div>

      {erro && (
        <div className="alerta alerta-erro" role="alert">
          <p>{erro}</p>
        </div>
      )}

      <form className="formulario" onSubmit={submeter} noValidate>
        <div className="campo">
          <label htmlFor="red-senha">Nova senha</label>
          <input
            id="red-senha"
            type="password"
            autoComplete="new-password"
            placeholder={`Mínimo de ${SENHA_MINIMA} caracteres`}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            minLength={SENHA_MINIMA}
            required
          />
        </div>
        <div className="campo">
          <label htmlFor="red-confirmacao">Confirmar nova senha</label>
          <input
            id="red-confirmacao"
            type="password"
            autoComplete="new-password"
            placeholder="Repita a nova senha"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            minLength={SENHA_MINIMA}
            required
          />
        </div>
        <button type="submit" className="btn btn-primario btn-bloco" disabled={enviando}>
          {enviando ? 'Salvando…' : (
            <>
              <KeyRound size={17} aria-hidden="true" /> Salvar nova senha
            </>
          )}
        </button>
      </form>
    </LayoutAuth>
  );
}
