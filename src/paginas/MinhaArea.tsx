import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  XCircle,
} from 'lucide-react';
import { CapaLivro } from '@/componentes/CapaLivro';
import { Carregando } from '@/componentes/Carregando';
import { MensagemErro } from '@/componentes/MensagemErro';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { EtiquetaSituacao } from '@/componentes/EtiquetaSituacao';
import { Modal } from '@/componentes/Modal';
import { useAviso } from '@/contextos/AvisoContexto';
import { cancelarSolicitacao, listarMeusEmprestimos } from '@/servicos/emprestimos';
import type { Emprestimo, SituacaoEmprestimo } from '@/tipos';
import {
  descreverPrazo,
  descreverRetirada,
  formatarData,
  formatarDataHora,
} from '@/utilitarios/datas';
import { traduzirErro } from '@/utilitarios/erros';

const ATIVAS: SituacaoEmprestimo[] = ['aguardando_retirada', 'emprestado', 'atrasado'];

export function PaginaMinhaArea() {
  const { avisar } = useAviso();
  const [emprestimos, setEmprestimos] = useState<Emprestimo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [paraCancelar, setParaCancelar] = useState<Emprestimo | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [erroCancelamento, setErroCancelamento] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      setEmprestimos(await listarMeusEmprestimos());
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const ativo = useMemo(() => emprestimos.find((e) => ATIVAS.includes(e.situacao)) ?? null, [emprestimos]);
  const historico = useMemo(
    () => emprestimos.filter((e) => !ATIVAS.includes(e.situacao)),
    [emprestimos],
  );

  async function confirmarCancelamento() {
    if (!paraCancelar) return;
    setCancelando(true);
    setErroCancelamento(null);
    try {
      await cancelarSolicitacao(paraCancelar.id);
      setParaCancelar(null);
      avisar('Solicitação cancelada e exemplar liberado.', 'sucesso');
      await carregar();
    } catch (e) {
      setErroCancelamento(traduzirErro(e));
    } finally {
      setCancelando(false);
    }
  }

  return (
    <div className="pagina">
      <header className="pagina-cabecalho">
        <div>
          <span className="sobrescrito">Sua conta</span>
          <h1>Minha área</h1>
          <p>Acompanhe sua solicitação atual, os prazos e todo o seu histórico de empréstimos.</p>
        </div>
        <Link to="/" className="btn btn-secundario">
          <BookOpen size={17} aria-hidden="true" /> Ir ao catálogo
        </Link>
      </header>

      {carregando && <Carregando texto="Carregando seus empréstimos…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível carregar seus empréstimos"
          mensagem={erro}
          aoTentarNovamente={() => void carregar()}
        />
      )}

      {!carregando && !erro && (
        <>
          <section aria-labelledby="titulo-operacao-atual" className="secao">
            <h2 id="titulo-operacao-atual" className="secao-titulo">
              <Clock size={19} aria-hidden="true" /> Operação atual
            </h2>

            {!ativo ? (
              <EstadoVazio
                icone={<BookOpen size={28} />}
                titulo="Você não possui solicitação ou empréstimo ativo"
                descricao="Você pode ter uma operação ativa por vez. Escolha um livro disponível no catálogo para solicitar."
                acao={
                  <Link to="/" className="btn btn-primario">
                    Explorar o catálogo
                  </Link>
                }
              />
            ) : (
              <article className="card operacao-atual">
                <div className="operacao-capa">
                  <CapaLivro
                    titulo={ativo.exemplares?.livros?.titulo ?? 'Livro'}
                    autor={ativo.exemplares?.livros?.autor}
                    imagemUrl={ativo.exemplares?.livros?.imagem_url}
                    pequeno
                  />
                </div>

                <div className="operacao-conteudo">
                  <div className="operacao-topo">
                    <div>
                      <h3>{ativo.exemplares?.livros?.titulo ?? 'Livro não informado'}</h3>
                      <p className="operacao-autor">{ativo.exemplares?.livros?.autor}</p>
                    </div>
                    <EtiquetaSituacao situacao={ativo.situacao} />
                  </div>

                  <p className="operacao-codigo">
                    Exemplar: <strong>{ativo.exemplares?.codigo ?? '—'}</strong>
                  </p>

                  {ativo.situacao === 'aguardando_retirada' && (
                    <div className="alerta alerta-ambar">
                      <CalendarClock size={20} aria-hidden="true" />
                      <div className="alerta-corpo">
                        <strong>Sua solicitação está aguardando retirada</strong>
                        <p>
                          {descreverRetirada(ativo.retirar_ate)} — retire até{' '}
                          <strong>{formatarDataHora(ativo.retirar_ate)}</strong>, no horário de
                          funcionamento da biblioteca. Após esse prazo, a solicitação é cancelada
                          automaticamente.
                        </p>
                      </div>
                    </div>
                  )}

                  {(ativo.situacao === 'emprestado' || ativo.situacao === 'atrasado') && (
                    <PrazoDevolucao emprestimo={ativo} />
                  )}

                  <dl className="linha-do-tempo">
                    <div>
                      <dt>Solicitado em</dt>
                      <dd>{formatarDataHora(ativo.solicitado_em)}</dd>
                    </div>
                    {ativo.situacao === 'aguardando_retirada' ? (
                      <div>
                        <dt>Retirar até</dt>
                        <dd>{formatarDataHora(ativo.retirar_ate)}</dd>
                      </div>
                    ) : (
                      <div>
                        <dt>Retirado em</dt>
                        <dd>{formatarDataHora(ativo.retirado_em)}</dd>
                      </div>
                    )}
                    {ativo.devolver_ate && (
                      <div>
                        <dt>Devolver até</dt>
                        <dd>{formatarDataHora(ativo.devolver_ate)}</dd>
                      </div>
                    )}
                  </dl>

                  {ativo.situacao === 'aguardando_retirada' && (
                    <div className="operacao-acoes">
                      <button
                        type="button"
                        className="btn btn-perigo-contorno"
                        onClick={() => {
                          setErroCancelamento(null);
                          setParaCancelar(ativo);
                        }}
                      >
                        <XCircle size={17} aria-hidden="true" /> Cancelar solicitação
                      </button>
                      <p className="nota-prazo">
                        O cancelamento pode ser feito a qualquer momento antes da retirada.
                      </p>
                    </div>
                  )}

                  {ativo.situacao === 'atrasado' && (
                    <div className="alerta alerta-erro">
                      <AlertTriangle size={20} aria-hidden="true" />
                      <div className="alerta-corpo">
                        <strong>Empréstimo em atraso</strong>
                        <p>
                          Enquanto houver atraso, não é possível fazer novas solicitações. Devolva o
                          exemplar à biblioteca o quanto antes.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            )}
          </section>

          <section aria-labelledby="titulo-historico" className="secao">
            <h2 id="titulo-historico" className="secao-titulo">
              <History size={19} aria-hidden="true" /> Histórico de empréstimos
            </h2>

            {historico.length === 0 ? (
              <EstadoVazio
                titulo="Nenhum registro no histórico"
                descricao="Os empréstimos devolvidos e as solicitações canceladas aparecerão aqui."
              />
            ) : (
              <div className="tabela-envoltorio card">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Livro</th>
                      <th scope="col">Exemplar</th>
                      <th scope="col">Solicitado</th>
                      <th scope="col">Retirada</th>
                      <th scope="col">Devolução</th>
                      <th scope="col">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historico.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.exemplares?.livros?.titulo ?? '—'}</strong>
                          {item.motivo_cancelamento && (
                            <span className="celula-observacao">
                              Motivo: {item.motivo_cancelamento}
                            </span>
                          )}
                        </td>
                        <td className="celula-mono">{item.exemplares?.codigo ?? '—'}</td>
                        <td>{formatarDataHora(item.solicitado_em)}</td>
                        <td>{item.retirado_em ? formatarDataHora(item.retirado_em) : '—'}</td>
                        <td>
                          {item.devolvido_em
                            ? formatarDataHora(item.devolvido_em)
                            : item.cancelado_em
                              ? `Cancelado em ${formatarDataHora(item.cancelado_em)}`
                              : '—'}
                        </td>
                        <td>
                          <EtiquetaSituacao situacao={item.situacao} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <Modal
        aberto={Boolean(paraCancelar)}
        titulo="Cancelar solicitação"
        descricao="O exemplar reservado será liberado imediatamente para outros leitores."
        onFechar={() => {
          if (!cancelando) setParaCancelar(null);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setParaCancelar(null)}
              disabled={cancelando}
            >
              Manter solicitação
            </button>
            <button
              type="button"
              className="btn btn-perigo"
              onClick={() => void confirmarCancelamento()}
              disabled={cancelando}
            >
              {cancelando ? 'Cancelando…' : 'Confirmar cancelamento'}
            </button>
          </>
        }
      >
        {paraCancelar && (
          <div className="resumo-solicitacao">
            <div>
              <span className="resumo-rotulo">Livro</span>
              <strong>{paraCancelar.exemplares?.livros?.titulo ?? '—'}</strong>
              <span>Exemplar {paraCancelar.exemplares?.codigo ?? '—'}</span>
            </div>
          </div>
        )}
        <p>Tem certeza de que deseja cancelar esta solicitação? Esta ação não pode ser desfeita.</p>
        {erroCancelamento && (
          <div className="alerta alerta-erro" role="alert">
            <div className="alerta-corpo">
              <p>{erroCancelamento}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function PrazoDevolucao({ emprestimo }: { emprestimo: Emprestimo }) {
  const prazo = descreverPrazo(emprestimo.devolver_ate);
  const classe =
    prazo.tom === 'perigo'
      ? 'alerta alerta-erro'
      : prazo.tom === 'atencao'
        ? 'alerta alerta-ambar'
        : 'alerta alerta-info';

  return (
    <div className={classe}>
      {prazo.tom === 'perigo' ? (
        <AlertTriangle size={20} aria-hidden="true" />
      ) : prazo.tom === 'atencao' ? (
        <CalendarClock size={20} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={20} aria-hidden="true" />
      )}
      <div className="alerta-corpo">
        <strong>
          Devolver até {formatarData(emprestimo.devolver_ate)} — {prazo.texto}
        </strong>
        <p>
          {prazo.tom === 'perigo'
            ? 'O empréstimo está atrasado. Devolva o exemplar o quanto antes para regularizar sua situação.'
            : 'A devolução é registrada pelo gestor no recebimento físico do exemplar.'}
        </p>
      </div>
    </div>
  );
}
