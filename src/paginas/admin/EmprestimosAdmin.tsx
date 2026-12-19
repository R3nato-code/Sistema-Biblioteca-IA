import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  History,
  Search,
  Undo2,
} from 'lucide-react';
import { Carregando } from '@/componentes/Carregando';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { EtiquetaSituacao } from '@/componentes/EtiquetaSituacao';
import { MensagemErro } from '@/componentes/MensagemErro';
import { Modal } from '@/componentes/Modal';
import { useAviso } from '@/contextos/AvisoContexto';
import {
  confirmarRetirada,
  listarEmprestimosAdmin,
  registrarDevolucao,
} from '@/servicos/emprestimos';
import type { Emprestimo, SituacaoEmprestimo } from '@/tipos';
import {
  descreverPrazo,
  descreverRetirada,
  formatarData,
  formatarDataHora,
} from '@/utilitarios/datas';
import { traduzirErro } from '@/utilitarios/erros';

type Aba = 'aguardando' | 'ativos' | 'atrasados' | 'historico';

const ABAS: { chave: Aba; rotulo: string; situacoes: SituacaoEmprestimo[]; icone: typeof ClipboardList }[] = [
  { chave: 'aguardando', rotulo: 'Aguardando retirada', situacoes: ['aguardando_retirada'], icone: ClipboardList },
  { chave: 'ativos', rotulo: 'Em andamento', situacoes: ['emprestado', 'atrasado'], icone: CalendarCheck },
  { chave: 'atrasados', rotulo: 'Atrasados', situacoes: ['atrasado'], icone: AlertTriangle },
  { chave: 'historico', rotulo: 'Histórico', situacoes: ['devolvido', 'cancelado'], icone: History },
];

function abaValida(valor: string | null): Aba {
  return ABAS.some((a) => a.chave === valor) ? (valor as Aba) : 'aguardando';
}

export function PaginaEmprestimosAdmin() {
  const { avisar } = useAviso();
  const [params, setParams] = useSearchParams();
  const aba = abaValida(params.get('aba'));
  const configuracao = ABAS.find((a) => a.chave === aba) ?? ABAS[0];

  const [emprestimos, setEmprestimos] = useState<Emprestimo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');

  const [retirada, setRetirada] = useState<Emprestimo | null>(null);
  const [devolucao, setDevolucao] = useState<Emprestimo | null>(null);
  const [processando, setProcessando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [danificado, setDanificado] = useState(false);
  const [observacao, setObservacao] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      setEmprestimos(await listarEmprestimosAdmin(configuracao.situacoes));
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setCarregando(false);
    }
  }, [configuracao.situacoes]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return emprestimos;
    return emprestimos.filter((item) => {
      const alvo = [
        item.perfis?.nome,
        item.exemplares?.livros?.titulo,
        item.exemplares?.livros?.autor,
        item.exemplares?.codigo,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return alvo.includes(termo);
    });
  }, [emprestimos, busca]);

  function trocarAba(nova: Aba) {
    const proximos = new URLSearchParams(params);
    proximos.set('aba', nova);
    setParams(proximos, { replace: true });
  }

  async function lidarConfirmarRetirada() {
    if (!retirada) return;
    setProcessando(true);
    setErroAcao(null);
    try {
      await confirmarRetirada(retirada.id);
      avisar('Retirada confirmada. O prazo de devolução foi calculado.', 'sucesso');
      setRetirada(null);
      await carregar();
    } catch (e) {
      setErroAcao(traduzirErro(e));
    } finally {
      setProcessando(false);
    }
  }

  async function lidarRegistrarDevolucao() {
    if (!devolucao) return;
    if (danificado && observacao.trim().length < 3) {
      setErroAcao('Descreva o dano identificado no exemplar.');
      return;
    }
    setProcessando(true);
    setErroAcao(null);
    try {
      await registrarDevolucao(devolucao.id, { danificado, observacao });
      avisar(
        danificado
          ? 'Devolução registrada. O exemplar foi desativado com observação de dano.'
          : 'Devolução registrada e exemplar liberado.',
        'sucesso',
      );
      setDevolucao(null);
      setDanificado(false);
      setObservacao('');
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
          <h2>Empréstimos e solicitações</h2>
          <p className="texto-sutil">
            Confirme retiradas, registre devoluções e acompanhe atrasos. As transições de situação
            são executadas exclusivamente pelo servidor.
          </p>
        </div>
      </div>

      <div className="abas abas-secundarias" role="tablist" aria-label="Filtrar empréstimos">
        {ABAS.map((item) => {
          const Icone = item.icone;
          return (
            <button
              key={item.chave}
              type="button"
              role="tab"
              aria-selected={aba === item.chave}
              className={`aba ${aba === item.chave ? 'aba-ativa' : ''}`}
              onClick={() => trocarAba(item.chave)}
            >
              <Icone size={16} aria-hidden="true" />
              {item.rotulo}
            </button>
          );
        })}
      </div>

      <div className="card filtro-emprestimos">
        <Search size={18} aria-hidden="true" />
        <label htmlFor="busca-emprestimos" className="sr-only">
          Buscar por leitor, livro ou código do exemplar
        </label>
        <input
          id="busca-emprestimos"
          type="search"
          placeholder="Buscar por leitor, livro ou código do exemplar…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {carregando && <Carregando texto="Carregando empréstimos…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível carregar os empréstimos"
          mensagem={erro}
          aoTentarNovamente={() => void carregar()}
        />
      )}

      {!carregando && !erro && filtrados.length === 0 && (
        <EstadoVazio
          icone={<CheckCircle2 size={28} />}
          titulo={
            busca
              ? 'Nenhum resultado para a busca'
              : `Nenhum registro em “${configuracao.rotulo}”`
          }
          descricao={
            busca
              ? 'Tente outro nome, título ou código.'
              : 'Quando houver registros nesta situação, eles aparecerão aqui.'
          }
          acao={
            busca ? (
              <button type="button" className="btn btn-secundario" onClick={() => setBusca('')}>
                Limpar busca
              </button>
            ) : undefined
          }
        />
      )}

      {!carregando && !erro && filtrados.length > 0 && (
        <div className="tabela-envoltorio card">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Leitor</th>
                <th scope="col">Livro / Exemplar</th>
                <th scope="col">Situação</th>
                <th scope="col">Solicitado</th>
                <th scope="col">Prazo</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((item) => {
                const aguardando = item.situacao === 'aguardando_retirada';
                const prazo = descreverPrazo(item.devolver_ate);
                const prazoRetirada = aguardando ? descreverRetirada(item.retirar_ate) : '';
                const tom = aguardando
                  ? 'texto-sutil'
                  : prazo.tom === 'perigo'
                    ? 'texto-perigo'
                    : prazo.tom === 'atencao'
                      ? 'texto-atencao'
                      : '';

                return (
                  <tr key={item.id} className={item.situacao === 'atrasado' ? 'linha-atrasada' : ''}>
                    <td>
                      <strong>{item.perfis?.nome ?? '—'}</strong>
                      <span className="celula-observacao">
                        {item.motivo_cancelamento ? `Motivo: ${item.motivo_cancelamento}` : ''}
                      </span>
                    </td>
                    <td>
                      <strong>{item.exemplares?.livros?.titulo ?? '—'}</strong>
                      <span className="celula-observacao">
                        {item.exemplares?.livros?.autor}
                        {item.exemplares?.codigo ? ` · ${item.exemplares.codigo}` : ''}
                      </span>
                    </td>
                    <td>
                      <EtiquetaSituacao situacao={item.situacao} />
                    </td>
                    <td>{formatarDataHora(item.solicitado_em)}</td>
                    <td>
                      <span className={tom}>
                        {aguardando
                          ? `Retirar até ${formatarDataHora(item.retirar_ate)}`
                          : item.devolver_ate
                            ? `Devolver até ${formatarData(item.devolver_ate)}`
                            : '—'}
                      </span>
                      <span className="celula-observacao">
                        {aguardando ? prazoRetirada : prazo.texto}
                      </span>
                    </td>
                    <td>
                      {aguardando && (
                        <button
                          type="button"
                          className="btn btn-primario btn-pequeno"
                          onClick={() => {
                            setErroAcao(null);
                            setRetirada(item);
                          }}
                        >
                          <CheckCircle2 size={15} aria-hidden="true" /> Confirmar retirada
                        </button>
                      )}
                      {(item.situacao === 'emprestado' || item.situacao === 'atrasado') && (
                        <button
                          type="button"
                          className="btn btn-secundario btn-pequeno"
                          onClick={() => {
                            setErroAcao(null);
                            setDanificado(false);
                            setObservacao('');
                            setDevolucao(item);
                          }}
                        >
                          <Undo2 size={15} aria-hidden="true" /> Registrar devolução
                        </button>
                      )}
                      {(item.situacao === 'devolvido' || item.situacao === 'cancelado') && (
                        <span className="texto-sutil">
                          {item.devolvido_em
                            ? `Devolvido em ${formatarDataHora(item.devolvido_em)}`
                            : item.cancelado_em
                              ? `Cancelado em ${formatarDataHora(item.cancelado_em)}`
                              : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        aberto={Boolean(retirada)}
        titulo="Confirmar retirada"
        descricao="Confirme somente após a entrega física do exemplar ao leitor."
        onFechar={() => {
          if (!processando) setRetirada(null);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setRetirada(null)}
              disabled={processando}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primario"
              onClick={() => void lidarConfirmarRetirada()}
              disabled={processando}
            >
              {processando ? 'Confirmando…' : 'Confirmar retirada'}
            </button>
          </>
        }
      >
        {retirada && (
          <>
            <div className="resumo-solicitacao">
              <div>
                <span className="resumo-rotulo">Leitor</span>
                <strong>{retirada.perfis?.nome ?? '—'}</strong>
              </div>
              <div>
                <span className="resumo-rotulo">Livro</span>
                <strong>{retirada.exemplares?.livros?.titulo ?? '—'}</strong>
                <span>Exemplar {retirada.exemplares?.codigo ?? '—'}</span>
              </div>
            </div>
            <p>
              Prazo de retirada: <strong>{formatarDataHora(retirada.retirar_ate)}</strong>. Ao
              confirmar, a situação muda para <strong>emprestado</strong> e o vencimento de devolução
              é calculado em 7 dias corridos, ajustado para o próximo dia de funcionamento quando
              necessário.
            </p>
            {erroAcao && (
              <div className="alerta alerta-erro" role="alert">
                <div className="alerta-corpo">
                  <p>{erroAcao}</p>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>

      <Modal
        aberto={Boolean(devolucao)}
        titulo="Registrar devolução"
        descricao="O registro deve ser feito após o recebimento físico do exemplar."
        onFechar={() => {
          if (!processando) setDevolucao(null);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setDevolucao(null)}
              disabled={processando}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primario"
              onClick={() => void lidarRegistrarDevolucao()}
              disabled={processando}
            >
              {processando ? 'Registrando…' : 'Registrar devolução'}
            </button>
          </>
        }
      >
        {devolucao && (
          <>
            <div className="resumo-solicitacao">
              <div>
                <span className="resumo-rotulo">Leitor</span>
                <strong>{devolucao.perfis?.nome ?? '—'}</strong>
              </div>
              <div>
                <span className="resumo-rotulo">Livro</span>
                <strong>{devolucao.exemplares?.livros?.titulo ?? '—'}</strong>
                <span>Exemplar {devolucao.exemplares?.codigo ?? '—'}</span>
              </div>
              <div>
                <span className="resumo-rotulo">Vencimento</span>
                <strong>{formatarData(devolucao.devolver_ate)}</strong>
                <span>{descreverPrazo(devolucao.devolver_ate).texto}</span>
              </div>
            </div>

            <label className="checkbox-linha">
              <input
                type="checkbox"
                checked={danificado}
                onChange={(e) => setDanificado(e.target.checked)}
              />
              <span>O exemplar foi devolvido danificado ou está inutilizável</span>
            </label>

            {danificado && (
              <div className="alerta alerta-ambar">
                <AlertTriangle size={18} aria-hidden="true" />
                <div className="alerta-corpo">
                  <p>
                    O exemplar será desativado com a observação informada e não voltará à
                    disponibilidade. O histórico é preservado.
                  </p>
                </div>
              </div>
            )}

            <div className="campo">
              <label htmlFor="devolucao-observacao">
                Observação {danificado ? '*' : '(opcional)'}
              </label>
              <textarea
                id="devolucao-observacao"
                rows={3}
                placeholder={
                  danificado
                    ? 'Descreva o dano identificado…'
                    : 'Alguma observação sobre o estado do exemplar?'
                }
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
            </div>

            {erroAcao && (
              <div className="alerta alerta-erro" role="alert">
                <div className="alerta-corpo">
                  <p>{erroAcao}</p>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}
