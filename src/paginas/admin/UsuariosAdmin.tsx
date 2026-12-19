import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Lock, Search, ShieldCheck, Unlock, UserCog, Users } from 'lucide-react';
import { Carregando } from '@/componentes/Carregando';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { MensagemErro } from '@/componentes/MensagemErro';
import { Modal } from '@/componentes/Modal';
import { useAuth } from '@/contextos/AuthContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import {
  alterarFuncaoUsuario,
  definirBloqueioUsuario,
  listarPerfis,
} from '@/servicos/perfil';
import { FUNCOES, type Funcao, type Perfil } from '@/tipos';
import { formatarData } from '@/utilitarios/datas';
import { iniciais } from '@/utilitarios/texto';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaUsuariosAdmin() {
  const { perfil: meuPerfil, ehAdminPrincipal } = useAuth();
  const { avisar } = useAviso();

  const [buscaInput, setBuscaInput] = useState('');
  const [busca, setBusca] = useState('');
  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [usuarioFuncao, setUsuarioFuncao] = useState<Perfil | null>(null);
  const [novaFuncao, setNovaFuncao] = useState<Funcao>('usuario');
  const [usuarioBloqueio, setUsuarioBloqueio] = useState<Perfil | null>(null);
  const [processando, setProcessando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      setUsuarios(await listarPerfis(busca));
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setCarregando(false);
    }
  }, [busca]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function pesquisar(evento: FormEvent) {
    evento.preventDefault();
    setBusca(buscaInput.trim());
  }

  async function salvarFuncao() {
    if (!usuarioFuncao) return;
    setProcessando(true);
    setErroAcao(null);
    try {
      await alterarFuncaoUsuario(usuarioFuncao.id, novaFuncao);
      avisar(`Função de ${usuarioFuncao.nome} alterada para ${FUNCOES[novaFuncao]}.`, 'sucesso');
      setUsuarioFuncao(null);
      await carregar();
    } catch (e) {
      setErroAcao(traduzirErro(e));
    } finally {
      setProcessando(false);
    }
  }

  async function confirmarBloqueio() {
    if (!usuarioBloqueio) return;
    setProcessando(true);
    setErroAcao(null);
    try {
      const bloquear = !usuarioBloqueio.bloqueado;
      await definirBloqueioUsuario(usuarioBloqueio.id, bloquear);
      avisar(
        bloquear
          ? 'Usuário bloqueado para novas solicitações. O acesso à conta permanece.'
          : 'Usuário desbloqueado e apto a solicitar empréstimos.',
        'sucesso',
      );
      setUsuarioBloqueio(null);
      await carregar();
    } catch (e) {
      setErroAcao(traduzirErro(e));
    } finally {
      setProcessando(false);
    }
  }

  return (
    <div className="admin-conteudo">
      <div className="admin-topo-acoes">
        <div>
          <h2>Usuários</h2>
          <p className="texto-sutil">
            Consulte os leitores cadastrados. Gestores podem bloquear novas solicitações; apenas o
            administrador principal altera funções de acesso.
          </p>
        </div>
      </div>

      <form className="busca-admin card" onSubmit={pesquisar} role="search">
        <Search size={18} aria-hidden="true" />
        <label htmlFor="busca-usuarios" className="sr-only">
          Buscar usuários por nome ou telefone
        </label>
        <input
          id="busca-usuarios"
          type="search"
          placeholder="Buscar por nome ou telefone…"
          value={buscaInput}
          onChange={(e) => setBuscaInput(e.target.value)}
        />
        <button type="submit" className="btn btn-secundario btn-pequeno">
          Buscar
        </button>
      </form>

      {carregando && usuarios.length === 0 && <Carregando texto="Carregando usuários…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível carregar os usuários"
          mensagem={erro}
          aoTentarNovamente={() => void carregar()}
        />
      )}

      {!carregando && !erro && usuarios.length === 0 && (
        <EstadoVazio
          icone={<Users size={28} />}
          titulo={busca ? 'Nenhum usuário encontrado' : 'Nenhum usuário cadastrado'}
          descricao={
            busca
              ? 'Tente outro nome ou telefone.'
              : 'Os leitores aparecerão aqui após criarem a conta.'
          }
          acao={
            busca ? (
              <button
                type="button"
                className="btn btn-secundario"
                onClick={() => {
                  setBuscaInput('');
                  setBusca('');
                }}
              >
                Limpar busca
              </button>
            ) : undefined
          }
        />
      )}

      {!carregando && !erro && usuarios.length > 0 && (
        <div className="tabela-envoltorio card">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Leitor</th>
                <th scope="col">Telefone</th>
                <th scope="col">Função</th>
                <th scope="col">Situação</th>
                <th scope="col">Cadastro</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((usuario) => {
                const souEu = usuario.id === meuPerfil?.id;
                const bloqueado = Boolean(usuario.bloqueado);
                return (
                  <tr key={usuario.id}>
                    <td>
                      <div className="celula-usuario">
                        <span className="avatar" aria-hidden="true">
                          {iniciais(usuario.nome)}
                        </span>
                        <div>
                          <strong>{usuario.nome}</strong>
                          {souEu && <span className="celula-observacao">Você</span>}
                        </div>
                      </div>
                    </td>
                    <td>{usuario.telefone || '—'}</td>
                    <td>
                      <span
                        className={`badge ${
                          usuario.funcao === 'administrador_principal'
                            ? 'badge-verde'
                            : usuario.funcao === 'gestor'
                              ? 'badge-verde-claro'
                              : 'badge-neutro'
                        }`}
                      >
                        {FUNCOES[usuario.funcao]}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${bloqueado ? 'badge-vermelho' : 'badge-neutro'}`}>
                        {bloqueado ? 'Bloqueado' : 'Regular'}
                      </span>
                    </td>
                    <td>{formatarData(usuario.criado_em)}</td>
                    <td>
                      <div className="acoes-tabela">
                        {ehAdminPrincipal && !souEu && (
                          <button
                            type="button"
                            className="btn btn-secundario btn-pequeno"
                            onClick={() => {
                              setErroAcao(null);
                              setNovaFuncao(usuario.funcao);
                              setUsuarioFuncao(usuario);
                            }}
                          >
                            <UserCog size={15} aria-hidden="true" /> Função
                          </button>
                        )}
                        {!souEu && (
                          <button
                            type="button"
                            className={`btn btn-pequeno ${
                              bloqueado ? 'btn-secundario' : 'btn-perigo-contorno'
                            }`}
                            onClick={() => {
                              setErroAcao(null);
                              setUsuarioBloqueio(usuario);
                            }}
                          >
                            {bloqueado ? (
                              <>
                                <Unlock size={15} aria-hidden="true" /> Desbloquear
                              </>
                            ) : (
                              <>
                                <Lock size={15} aria-hidden="true" /> Bloquear
                              </>
                            )}
                          </button>
                        )}
                        {souEu && <span className="texto-sutil">—</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        aberto={Boolean(usuarioFuncao)}
        titulo="Alterar função de acesso"
        descricao={usuarioFuncao ? `${usuarioFuncao.nome}` : undefined}
        onFechar={() => {
          if (!processando) setUsuarioFuncao(null);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setUsuarioFuncao(null)}
              disabled={processando}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primario"
              onClick={() => void salvarFuncao()}
              disabled={processando || novaFuncao === usuarioFuncao?.funcao}
            >
              {processando ? 'Salvando…' : 'Salvar função'}
            </button>
          </>
        }
      >
        <div className="campo">
          <label htmlFor="nova-funcao">Função de acesso</label>
          <select
            id="nova-funcao"
            value={novaFuncao}
            onChange={(e) => setNovaFuncao(e.target.value as Funcao)}
          >
            <option value="usuario">Usuário</option>
            <option value="gestor">Gestor</option>
            <option value="administrador_principal">Administrador principal</option>
          </select>
        </div>
        <div className="alerta alerta-info">
          <ShieldCheck size={18} aria-hidden="true" />
          <div className="alerta-corpo">
            <p>
              O servidor valida a permissão do administrador principal e impede a autoelevação ou a
              remoção do último administrador. Os registros históricos são preservados.
            </p>
          </div>
        </div>
        {erroAcao && (
          <div className="alerta alerta-erro" role="alert">
            <div className="alerta-corpo">
              <p>{erroAcao}</p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        aberto={Boolean(usuarioBloqueio)}
        titulo={usuarioBloqueio?.bloqueado ? 'Desbloquear usuário' : 'Bloquear usuário'}
        descricao={usuarioBloqueio?.nome}
        onFechar={() => {
          if (!processando) setUsuarioBloqueio(null);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setUsuarioBloqueio(null)}
              disabled={processando}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={usuarioBloqueio?.bloqueado ? 'btn btn-primario' : 'btn btn-perigo'}
              onClick={() => void confirmarBloqueio()}
              disabled={processando}
            >
              {processando
                ? 'Processando…'
                : usuarioBloqueio?.bloqueado
                  ? 'Desbloquear usuário'
                  : 'Bloquear usuário'}
            </button>
          </>
        }
      >
        {usuarioBloqueio?.bloqueado ? (
          <p>
            O usuário voltará a poder realizar novas solicitações de empréstimo, desde que não tenha
            empréstimo ativo ou atrasado.
          </p>
        ) : (
          <ul className="lista-orientacoes">
            <li>O usuário continua podendo entrar na conta.</li>
            <li>Pode consultar seus empréstimos e seu histórico.</li>
            <li>Não poderá realizar novas solicitações de empréstimo.</li>
            <li>Nenhuma informação existente é apagada.</li>
          </ul>
        )}
        {erroAcao && (
          <div className="alerta alerta-erro" role="alert">
            <div className="alerta-corpo">
              <p>{erroAcao}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
