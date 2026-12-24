import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookMarked,
  CalendarClock,
  CheckCircle2,
  Info,
  Lock,
} from 'lucide-react';
import { CapaLivro } from '@/componentes/CapaLivro';
import { Carregando } from '@/componentes/Carregando';
import { MensagemErro } from '@/componentes/MensagemErro';
import { Modal } from '@/componentes/Modal';
import { useAuth } from '@/contextos/AuthContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { listarExemplaresDisponiveis, obterLivro } from '@/servicos/catalogo';
import { solicitarEmprestimo } from '@/servicos/emprestimos';
import type { ExemplarDisponivel, Livro } from '@/tipos';
import { rotuloCategoria } from '@/utilitarios/texto';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaLivroDetalhe() {
  const { id = '' } = useParams();
  const navegar = useNavigate();
  const { sessao, perfil } = useAuth();
  const { avisar } = useAviso();

  const [livro, setLivro] = useState<Livro | null>(null);
  const [exemplares, setExemplares] = useState<ExemplarDisponivel[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroSolicitacao, setErroSolicitacao] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!id) return;
    setCarregando(true);
    setErro(null);
    try {
      const [dadosLivro, disponiveis] = await Promise.all([
        obterLivro(id),
        listarExemplaresDisponiveis(id),
      ]);
      setLivro(dadosLivro);
      setExemplares(disponiveis);
      setSelecionado((atual) =>
        atual && disponiveis.some((e) => e.id === atual) ? atual : disponiveis[0]?.id ?? null,
      );
    } catch (e) {
      setErro(traduzirErro(e));
      setLivro(null);
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function confirmarSolicitacao() {
    if (!selecionado) return;
    setEnviando(true);
    setErroSolicitacao(null);
    try {
      await solicitarEmprestimo(selecionado);
      setModalAberto(false);
      avisar('Solicitação realizada! Retire o exemplar em até dois dias úteis.', 'sucesso');
      navegar('/minha-area');
    } catch (e) {
      setErroSolicitacao(traduzirErro(e));
      void carregar();
    } finally {
      setEnviando(false);
    }
  }

  const exemplarSelecionado = exemplares.find((e) => e.id === selecionado) ?? null;
  const bloqueado = Boolean(perfil?.bloqueado);

  return (
    <div className="pagina-detalhe">
      <Link to="/" className="link-sutil link-voltar">
        <ArrowLeft size={16} aria-hidden="true" /> Voltar ao catálogo
      </Link>

      {carregando && <Carregando texto="Carregando livro…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível carregar este livro"
          mensagem={erro}
          aoTentarNovamente={() => void carregar()}
        />
      )}

      {!carregando && !erro && livro && (
        <>
          <div className="detalhe-topo card">
            <div className="detalhe-capa">
              <CapaLivro titulo={livro.titulo} autor={livro.autor} imagemUrl={livro.imagem_url} />
            </div>

            <div className="detalhe-info">
              <span className="chip chip-estatico">{rotuloCategoria(livro.categoria)}</span>
              <h1>{livro.titulo}</h1>
              <p className="detalhe-autor">{livro.autor}</p>

              <dl className="detalhe-meta">
                {livro.editora && (
                  <div>
                    <dt>Editora</dt>
                    <dd>{livro.editora}</dd>
                  </div>
                )}
                {livro.ano_publicacao && (
                  <div>
                    <dt>Ano de publicação</dt>
                    <dd>{livro.ano_publicacao}</dd>
                  </div>
                )}
                {livro.numero_paginas && (
                  <div>
                    <dt>Número de páginas</dt>
                    <dd>
                      {livro.numero_paginas}{' '}
                      {livro.numero_paginas === 1 ? 'página' : 'páginas'}
                    </dd>
                  </div>
                )}
                {livro.isbn && (
                  <div>
                    <dt>ISBN</dt>
                    <dd>{livro.isbn}</dd>
                  </div>
                )}
                <div>
                  <dt>Situação do livro</dt>
                  <dd>{livro.ativo ? 'Ativo no acervo' : 'Desativado'}</dd>
                </div>
              </dl>

              {livro.descricao && (
                <div className="detalhe-descricao">
                  <h2>Sobre a obra</h2>
                  <p>{livro.descricao}</p>
                </div>
              )}
            </div>
          </div>

          <section className="detalhe-emprestimo card" aria-labelledby="titulo-emprestimo">
            <div className="secao-cabecalho">
              <div>
                <h2 id="titulo-emprestimo">Exemplares disponíveis</h2>
                <p className="secao-descricao">
                  {exemplares.length === 0
                    ? 'Nenhum exemplar disponível para retirada no momento.'
                    : `Escolha um dos ${exemplares.length} ${exemplares.length === 1 ? 'exemplar disponível' : 'exemplares disponíveis'}. A reserva é feita automaticamente ao confirmar.`}
                </p>
              </div>
            </div>

            {!sessao ? (
              <div className="alerta alerta-info">
                <Info size={20} aria-hidden="true" />
                <div className="alerta-corpo">
                  <strong>Entre para solicitar este livro</strong>
                  <p>
                    Você precisa estar autenticado para reservar um exemplar e acompanhar seus
                    prazos.
                  </p>
                  <Link
                    to={`/login?destino=${encodeURIComponent(`/livro/${livro.id}`)}`}
                    className="btn btn-primario btn-pequeno"
                  >
                    Entrar e solicitar
                  </Link>
                </div>
              </div>
            ) : bloqueado ? (
              <div className="alerta alerta-ambar">
                <Lock size={20} aria-hidden="true" />
                <div className="alerta-corpo">
                  <strong>Sua conta está bloqueada para novas solicitações</strong>
                  <p>
                    Você ainda pode consultar seus empréstimos e histórico. Procure a equipe da
                    biblioteca para mais informações.
                  </p>
                </div>
              </div>
            ) : exemplares.length === 0 ? (
              <div className="alerta alerta-neutro">
                <BookMarked size={20} aria-hidden="true" />
                <div className="alerta-corpo">
                  <strong>Sem exemplares disponíveis agora</strong>
                  <p>
                    Todos os exemplares estão reservados ou emprestados. Volte mais tarde para
                    conferir a disponibilidade.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <fieldset className="lista-exemplares">
                  <legend className="sr-only">Escolha um exemplar</legend>
                  {exemplares.map((exemplar) => {
                    const ativo = selecionado === exemplar.id;
                    return (
                      <label
                        key={exemplar.id}
                        className={`exemplar-opcao ${ativo ? 'exemplar-ativo' : ''}`}
                      >
                        <input
                          type="radio"
                          name="exemplar"
                          value={exemplar.id}
                          checked={ativo}
                          onChange={() => setSelecionado(exemplar.id)}
                        />
                        <span className="exemplar-codigo">{exemplar.codigo}</span>
                        <span className="exemplar-situacao">
                          <CheckCircle2 size={15} aria-hidden="true" /> Disponível
                        </span>
                        {exemplar.observacoes && (
                          <span className="exemplar-obs">{exemplar.observacoes}</span>
                        )}
                      </label>
                    );
                  })}
                </fieldset>

                <div className="detalhe-acoes">
                  <button
                    type="button"
                    className="btn btn-primario btn-grande"
                    disabled={!exemplarSelecionado}
                    onClick={() => {
                      setErroSolicitacao(null);
                      setModalAberto(true);
                    }}
                  >
                    Solicitar empréstimo
                  </button>
                  <p className="nota-prazo">
                    <CalendarClock size={16} aria-hidden="true" />
                    Prazo de retirada: 2 dias úteis, no horário de funcionamento da biblioteca. Você
                    pode manter apenas uma solicitação ou empréstimo ativo por vez.
                  </p>
                </div>
              </>
            )}
          </section>

          <Modal
            aberto={modalAberto}
            titulo="Confirmar solicitação"
            descricao="Ao confirmar, o exemplar ficará reservado no seu nome até o prazo de retirada."
            onFechar={() => {
              if (!enviando) setModalAberto(false);
            }}
            rodape={
              <>
                <button
                  type="button"
                  className="btn btn-secundario"
                  onClick={() => setModalAberto(false)}
                  disabled={enviando}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={() => void confirmarSolicitacao()}
                  disabled={enviando || !exemplarSelecionado}
                >
                  {enviando ? 'Reservando…' : 'Confirmar solicitação'}
                </button>
              </>
            }
          >
            {exemplarSelecionado && (
              <div className="resumo-solicitacao">
                <div>
                  <span className="resumo-rotulo">Livro</span>
                  <strong>{livro.titulo}</strong>
                  <span>{livro.autor}</span>
                </div>
                <div>
                  <span className="resumo-rotulo">Exemplar escolhido</span>
                  <strong>{exemplarSelecionado.codigo}</strong>
                </div>
              </div>
            )}

            <ul className="lista-orientacoes">
              <li>A reserva é automática e não exige aprovação prévia.</li>
              <li>
                A retirada deve ser feita na biblioteca em até <strong>dois dias úteis</strong>,
                durante o horário de funcionamento.
              </li>
              <li>
                Se o prazo expirar, a solicitação é cancelada automaticamente e o exemplar é
                liberado.
              </li>
              <li>
                Após a retirada, o prazo de devolução é de <strong>sete dias corridos</strong>.
              </li>
            </ul>

            {erroSolicitacao && (
              <div className="alerta alerta-erro" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <div className="alerta-corpo">
                  <p>{erroSolicitacao}</p>
                </div>
              </div>
            )}
          </Modal>
        </>
      )}
    </div>
  );
}
