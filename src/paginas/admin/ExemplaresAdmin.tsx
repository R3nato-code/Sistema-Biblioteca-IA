import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Library, PackagePlus, Power, PowerOff } from 'lucide-react';
import { Carregando } from '@/componentes/Carregando';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { MensagemErro } from '@/componentes/MensagemErro';
import { Modal } from '@/componentes/Modal';
import { useAviso } from '@/contextos/AvisoContexto';
import {
  cadastrarExemplares,
  definirAtivoExemplar,
  listarExemplares,
  listarLivrosAdmin,
} from '@/servicos/admin';
import type { ExemplarDetalhado, Livro } from '@/tipos';
import { formatarData } from '@/utilitarios/datas';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaExemplaresAdmin() {
  const { avisar } = useAviso();

  const [livros, setLivros] = useState<Livro[]>([]);
  const [livroId, setLivroId] = useState('');
  const [carregandoLivros, setCarregandoLivros] = useState(true);
  const [erroLivros, setErroLivros] = useState<string | null>(null);

  const [exemplares, setExemplares] = useState<ExemplarDetalhado[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [modalCadastro, setModalCadastro] = useState(false);
  const [quantidade, setQuantidade] = useState('1');
  const [observacoesCadastro, setObservacoesCadastro] = useState('');
  const [erroCadastro, setErroCadastro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [exemplarStatus, setExemplarStatus] = useState<ExemplarDetalhado | null>(null);
  const [motivo, setMotivo] = useState('');
  const [erroStatus, setErroStatus] = useState<string | null>(null);
  const [processandoStatus, setProcessandoStatus] = useState(false);

  const carregarLivros = useCallback(async () => {
    setCarregandoLivros(true);
    setErroLivros(null);
    try {
      const lista = await listarLivrosAdmin();
      setLivros(lista);
      setLivroId((atual) => atual || lista[0]?.id || '');
    } catch (e) {
      setErroLivros(traduzirErro(e));
    } finally {
      setCarregandoLivros(false);
    }
  }, []);

  useEffect(() => {
    void carregarLivros();
  }, [carregarLivros]);

  const carregarExemplares = useCallback(async (id: string) => {
    if (!id) {
      setExemplares([]);
      return;
    }
    setCarregando(true);
    setErro(null);
    try {
      setExemplares(await listarExemplares(id));
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregarExemplares(livroId);
  }, [livroId, carregarExemplares]);

  const livroSelecionado = livros.find((l) => l.id === livroId) ?? null;

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault();
    setErroCadastro(null);
    const qtd = Number.parseInt(quantidade, 10);
    if (!livroId) {
      setErroCadastro('Selecione um livro.');
      return;
    }
    if (!Number.isFinite(qtd) || qtd < 1 || qtd > 100) {
      setErroCadastro('Informe uma quantidade entre 1 e 100 exemplares.');
      return;
    }
    if (livroSelecionado && !livroSelecionado.ativo) {
      setErroCadastro('O livro selecionado está desativado. Reative-o antes de cadastrar exemplares.');
      return;
    }

    setSalvando(true);
    try {
      const criados = await cadastrarExemplares(livroId, qtd, observacoesCadastro);
      const total = criados.length || qtd;
      avisar(
        `${total} ${total === 1 ? 'exemplar cadastrado' : 'exemplares cadastrados'} com códigos automáticos.`,
        'sucesso',
      );
      setModalCadastro(false);
      setQuantidade('1');
      setObservacoesCadastro('');
      await carregarExemplares(livroId);
    } catch (e) {
      setErroCadastro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  async function alterarStatus() {
    if (!exemplarStatus) return;
    const desativando = exemplarStatus.ativo;
    if (desativando && motivo.trim().length < 3) {
      setErroStatus('Informe o motivo da desativação (perda, dano, etc.).');
      return;
    }
    setProcessandoStatus(true);
    setErroStatus(null);
    try {
      await definirAtivoExemplar(
        exemplarStatus.id,
        !desativando,
        desativando ? motivo : undefined,
      );
      avisar(
        desativando
          ? 'Exemplar desativado. O histórico de empréstimos foi preservado.'
          : 'Exemplar reativado e disponível novamente.',
        'sucesso',
      );
      setExemplarStatus(null);
      setMotivo('');
      await carregarExemplares(livroId);
    } catch (e) {
      setErroStatus(traduzirErro(e));
    } finally {
      setProcessandoStatus(false);
    }
  }

  return (
    <div className="admin-conteudo">
      <div className="admin-topo-acoes">
        <div>
          <h2>Exemplares físicos</h2>
          <p className="texto-sutil">
            Cada exemplar tem código único gerado automaticamente. Exemplares não são excluídos,
            apenas desativados com observação.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primario"
          onClick={() => {
            setErroCadastro(null);
            setModalCadastro(true);
          }}
          disabled={!livroId}
        >
          <PackagePlus size={17} aria-hidden="true" /> Cadastrar exemplares
        </button>
      </div>

      {carregandoLivros && <Carregando texto="Carregando livros…" />}

      {!carregandoLivros && erroLivros && (
        <MensagemErro
          titulo="Não foi possível carregar os livros"
          mensagem={erroLivros}
          aoTentarNovamente={() => void carregarLivros()}
        />
      )}

      {!carregandoLivros && !erroLivros && livros.length === 0 && (
        <EstadoVazio
          icone={<Library size={28} />}
          titulo="Nenhum livro cadastrado"
          descricao="Cadastre um livro primeiro para poder adicionar exemplares."
          acao={
            <Link to="/admin/livros?novo=1" className="btn btn-primario">
              Cadastrar livro
            </Link>
          }
        />
      )}

      {!carregandoLivros && !erroLivros && livros.length > 0 && (
        <>
          <div className="card filtro-livro">
            <div className="campo">
              <label htmlFor="exemplar-livro">Livro</label>
              <select
                id="exemplar-livro"
                value={livroId}
                onChange={(e) => setLivroId(e.target.value)}
              >
                {livros.map((livro) => (
                  <option key={livro.id} value={livro.id}>
                    {livro.titulo} — {livro.autor}
                    {livro.ativo ? '' : ' (desativado)'}
                  </option>
                ))}
              </select>
            </div>
            {livroSelecionado && (
              <div className="filtro-livro-info">
                <span
                  className={`badge ${livroSelecionado.ativo ? 'badge-verde' : 'badge-neutro'}`}
                >
                  {livroSelecionado.ativo ? 'Livro ativo' : 'Livro desativado'}
                </span>
                <span className="texto-sutil">
                  {exemplares.length} {exemplares.length === 1 ? 'exemplar cadastrado' : 'exemplares cadastrados'}
                </span>
              </div>
            )}
          </div>

          {carregando && <Carregando texto="Carregando exemplares…" />}

          {!carregando && erro && (
            <MensagemErro
              titulo="Não foi possível carregar os exemplares"
              mensagem={erro}
              aoTentarNovamente={() => void carregarExemplares(livroId)}
            />
          )}

          {!carregando && !erro && exemplares.length === 0 && (
            <EstadoVazio
              icone={<Library size={28} />}
              titulo="Este livro ainda não possui exemplares"
              descricao="Cadastre um ou vários exemplares de uma vez. Os códigos são gerados automaticamente pelo sistema."
              acao={
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={() => {
                    setErroCadastro(null);
                    setModalCadastro(true);
                  }}
                >
                  <PackagePlus size={17} aria-hidden="true" /> Cadastrar exemplares
                </button>
              }
            />
          )}

          {!carregando && !erro && exemplares.length > 0 && (
            <div className="tabela-envoltorio card">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Código</th>
                    <th scope="col">Situação</th>
                    <th scope="col">Observações</th>
                    <th scope="col">Cadastrado em</th>
                    <th scope="col">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {exemplares.map((exemplar) => (
                    <tr key={exemplar.id} className={exemplar.ativo ? '' : 'linha-inativa'}>
                      <td className="celula-mono">
                        <strong>{exemplar.codigo}</strong>
                      </td>
                      <td>
                        <span
                          className={`badge ${exemplar.ativo ? 'badge-verde' : 'badge-vermelho'}`}
                        >
                          {exemplar.ativo ? 'Ativo' : 'Desativado'}
                        </span>
                      </td>
                      <td>{exemplar.observacoes || '—'}</td>
                      <td>{formatarData(exemplar.criado_em)}</td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn-pequeno ${
                            exemplar.ativo ? 'btn-perigo-contorno' : 'btn-secundario'
                          }`}
                          onClick={() => {
                            setErroStatus(null);
                            setMotivo('');
                            setExemplarStatus(exemplar);
                          }}
                        >
                          {exemplar.ativo ? (
                            <>
                              <PowerOff size={15} aria-hidden="true" /> Desativar
                            </>
                          ) : (
                            <>
                              <Power size={15} aria-hidden="true" /> Reativar
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Modal
        aberto={modalCadastro}
        titulo="Cadastrar exemplares"
        descricao={
          livroSelecionado
            ? `Livro: ${livroSelecionado.titulo} — ${livroSelecionado.autor}`
            : undefined
        }
        onFechar={() => {
          if (!salvando) setModalCadastro(false);
        }}
      >
        <form className="formulario" onSubmit={cadastrar} noValidate>
          {erroCadastro && (
            <div className="alerta alerta-erro" role="alert">
              <div className="alerta-corpo">
                <p>{erroCadastro}</p>
              </div>
            </div>
          )}

          <div className="campo">
            <label htmlFor="exemplar-quantidade">Quantidade de exemplares</label>
            <input
              id="exemplar-quantidade"
              type="number"
              min={1}
              max={100}
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              required
            />
            <small className="campo-ajuda">
              Cadastre 1 unidade individualmente ou várias de uma vez (até 100). Cada unidade
              recebe um código sequencial único, como EX-000001, que nunca é reutilizado.
            </small>
          </div>

          <div className="campo">
            <label htmlFor="exemplar-observacoes">Observações (opcional)</label>
            <textarea
              id="exemplar-observacoes"
              rows={2}
              placeholder="Ex.: edição de bolso, pequeno desgaste na capa…"
              value={observacoesCadastro}
              onChange={(e) => setObservacoesCadastro(e.target.value)}
            />
          </div>

          <div className="formulario-acoes">
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setModalCadastro(false)}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primario" disabled={salvando}>
              {salvando ? 'Cadastrando…' : 'Cadastrar exemplares'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        aberto={Boolean(exemplarStatus)}
        titulo={exemplarStatus?.ativo ? 'Desativar exemplar' : 'Reativar exemplar'}
        descricao={
          exemplarStatus
            ? `Exemplar ${exemplarStatus.codigo} — ${exemplarStatus.livros?.titulo ?? ''}`
            : undefined
        }
        onFechar={() => {
          if (!processandoStatus) setExemplarStatus(null);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setExemplarStatus(null)}
              disabled={processandoStatus}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={exemplarStatus?.ativo ? 'btn btn-perigo' : 'btn btn-primario'}
              onClick={() => void alterarStatus()}
              disabled={processandoStatus}
            >
              {processandoStatus
                ? 'Processando…'
                : exemplarStatus?.ativo
                  ? 'Desativar exemplar'
                  : 'Reativar exemplar'}
            </button>
          </>
        }
      >
        {exemplarStatus?.ativo ? (
          <>
            <ul className="lista-orientacoes">
              <li>O exemplar deixará de aparecer como disponível e não poderá ser emprestado.</li>
              <li>O histórico de empréstimos é preservado.</li>
              <li>Um exemplar emprestado não pode ser desativado sem a resolução do empréstimo.</li>
            </ul>
            <div className="campo">
              <label htmlFor="exemplar-motivo">Motivo da desativação *</label>
              <textarea
                id="exemplar-motivo"
                rows={3}
                placeholder="Ex.: exemplar perdido pelo leitor; capa danificada na devolução…"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                required
              />
            </div>
          </>
        ) : (
          <p>O exemplar voltará a ficar disponível para empréstimo caso o livro esteja ativo.</p>
        )}
        {erroStatus && (
          <div className="alerta alerta-erro" role="alert">
            <div className="alerta-corpo">
              <p>{erroStatus}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
