import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Save, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { Modal } from '@/componentes/Modal';
import { useAuth } from '@/contextos/AuthContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { atualizarMeuPerfil, solicitarExclusaoConta } from '@/servicos/perfil';
import { FUNCOES } from '@/tipos';
import { iniciais } from '@/utilitarios/texto';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaPerfil() {
  const { perfil, usuario, recarregarPerfil, sair } = useAuth();
  const { avisar } = useAviso();
  const navegar = useNavigate();

  const [nome, setNome] = useState(perfil?.nome ?? '');
  const [telefone, setTelefone] = useState(perfil?.telefone ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [modalExclusao, setModalExclusao] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);

  useEffect(() => {
    setNome(perfil?.nome ?? '');
    setTelefone(perfil?.telefone ?? '');
  }, [perfil]);

  if (!perfil) return null;

  const alterado = nome.trim() !== perfil.nome || (telefone.trim() || null) !== (perfil.telefone ?? null);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    if (nome.trim().length < 3) {
      setErro('Informe seu nome completo.');
      return;
    }
    setSalvando(true);
    try {
      await atualizarMeuPerfil({ nome, telefone });
      await recarregarPerfil();
      avisar('Perfil atualizado com sucesso.', 'sucesso');
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarExclusao() {
    setExcluindo(true);
    setErroExclusao(null);
    try {
      await solicitarExclusaoConta();
      setModalExclusao(false);
      try {
        await sair();
      } catch {
        /* a sessão será encerrada no servidor */
      }
      avisar('Sua conta foi removida e os dados pessoais foram anonimizados.', 'sucesso');
      navegar('/', { replace: true });
    } catch (e) {
      setErroExclusao(traduzirErro(e));
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <div className="pagina pagina-estreita">
      <header className="pagina-cabecalho">
        <div>
          <span className="sobrescrito">Conta</span>
          <h1>Meu perfil</h1>
          <p>Mantenha seus dados de contato atualizados para receber os avisos da biblioteca.</p>
        </div>
      </header>

      <section className="card perfil-resumo">
        <span className="avatar avatar-grande" aria-hidden="true">
          {iniciais(perfil.nome)}
        </span>
        <div>
          <strong>{perfil.nome}</strong>
          <span>{usuario?.email ?? '—'}</span>
          <span className="badge badge-verde-claro">{FUNCOES[perfil.funcao]}</span>
        </div>
      </section>

      <section className="card" aria-labelledby="titulo-dados">
        <div className="secao-cabecalho">
          <div>
            <h2 id="titulo-dados" className="secao-titulo">
              <UserRound size={19} aria-hidden="true" /> Dados pessoais
            </h2>
            <p className="secao-descricao">
              Você pode alterar apenas seu nome e telefone. E-mail e função de acesso são
              gerenciados pelo sistema.
            </p>
          </div>
        </div>

        {erro && (
          <div className="alerta alerta-erro" role="alert">
            <div className="alerta-corpo">
              <p>{erro}</p>
            </div>
          </div>
        )}

        <form className="formulario" onSubmit={salvar} noValidate>
          <div className="campo">
            <label htmlFor="perfil-nome">Nome completo</label>
            <input
              id="perfil-nome"
              type="text"
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />
          </div>

          <div className="formulario-linha">
            <div className="campo">
              <label htmlFor="perfil-email">E-mail</label>
              <input id="perfil-email" type="email" value={usuario?.email ?? ''} disabled readOnly />
              <small className="campo-ajuda">O e-mail de acesso não pode ser alterado aqui.</small>
            </div>
            <div className="campo">
              <label htmlFor="perfil-telefone">
                Telefone <span className="opcional">(opcional)</span>
              </label>
              <input
                id="perfil-telefone"
                type="tel"
                autoComplete="tel"
                placeholder="(42) 99999-0000"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primario" disabled={salvando || !alterado}>
            <Save size={17} aria-hidden="true" />
            {salvando ? 'Salvando…' : 'Salvar alterações'}
          </button>
        </form>
      </section>

      <section className="card perfil-seguranca" aria-labelledby="titulo-seguranca">
        <h2 id="titulo-seguranca" className="secao-titulo">
          <ShieldCheck size={19} aria-hidden="true" /> Segurança e privacidade
        </h2>
        <p>
          Para alterar sua senha, saia da conta e use a opção <strong>“Esqueceu a senha?”</strong> na
          tela de login. Se você entra com o Google, sua senha é administrada pelo próprio Google.
        </p>
        <p>
          A função de acesso é definida pela administração da biblioteca e não pode ser alterada
          pelo próprio usuário.
        </p>

        <div className="perfil-zona-perigo">
          <div>
            <strong>Excluir minha conta</strong>
            <p>
              Permitido apenas sem solicitações aguardando retirada e sem empréstimos ativos ou
              atrasados. O histórico administrativo é preservado com anonimização dos dados
              pessoais.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-perigo-contorno"
            onClick={() => {
              setErroExclusao(null);
              setModalExclusao(true);
            }}
          >
            <Trash2 size={17} aria-hidden="true" /> Solicitar exclusão
          </button>
        </div>
      </section>

      <Modal
        aberto={modalExclusao}
        titulo="Solicitar exclusão da conta"
        descricao="Esta ação é permanente e remove seu acesso ao sistema."
        onFechar={() => {
          if (!excluindo) setModalExclusao(false);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setModalExclusao(false)}
              disabled={excluindo}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-perigo"
              onClick={() => void confirmarExclusao()}
              disabled={excluindo}
            >
              {excluindo ? 'Processando…' : 'Excluir minha conta'}
            </button>
          </>
        }
      >
        <ul className="lista-orientacoes">
          <li>Não é possível excluir a conta com solicitação aguardando retirada ou empréstimo ativo/atrasado.</li>
          <li>Seus dados pessoais serão anonimizados conforme a legislação aplicável.</li>
          <li>Os registros históricos dos empréstimos são preservados para integridade da biblioteca.</li>
        </ul>
        {erroExclusao && (
          <div className="alerta alerta-erro" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <div className="alerta-corpo">
              <p>{erroExclusao}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
