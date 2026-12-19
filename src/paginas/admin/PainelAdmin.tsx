import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  Clock,
  Library,
  ReceiptText,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { Carregando } from '@/componentes/Carregando';
import { MensagemErro } from '@/componentes/MensagemErro';
import { obterRelatorioGeral } from '@/servicos/admin';
import type { RelatorioGeral } from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaPainelAdmin() {
  const [relatorio, setRelatorio] = useState<RelatorioGeral | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    obterRelatorioGeral()
      .then((dados) => {
        if (ativo) setRelatorio(dados);
      })
      .catch((e) => {
        if (ativo) setErro(traduzirErro(e));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [recarga]);

  return (
    <div className="admin-conteudo">
      <div className="admin-topo-acoes">
        <h2>Visão geral</h2>
        <button
          type="button"
          className="btn btn-secundario btn-pequeno"
          onClick={() => setRecarga((n) => n + 1)}
          disabled={carregando}
        >
          <RefreshCw size={15} aria-hidden="true" /> Atualizar dados
        </button>
      </div>

      {carregando && !relatorio && <Carregando texto="Carregando indicadores…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível carregar os indicadores"
          mensagem={erro}
          aoTentarNovamente={() => setRecarga((n) => n + 1)}
        />
      )}

      {relatorio && (
        <>
          <div className="grade-estatisticas">
            <CardEstatistica
              rotulo="Livros ativos"
              valor={relatorio.total_livros_ativos}
              detalhe={`${relatorio.total_livros_inativos} desativados`}
              icone={<BookOpen size={20} />}
              para="/admin/livros"
            />
            <CardEstatistica
              rotulo="Exemplares ativos"
              valor={relatorio.total_exemplares_ativos}
              detalhe={`${relatorio.total_exemplares_inativos} desativados`}
              icone={<Library size={20} />}
              para="/admin/exemplares"
            />
            <CardEstatistica
              rotulo="Aguardando retirada"
              valor={relatorio.emprestimos.aguardando_retirada}
              detalhe="Solicitações reservadas"
              icone={<CalendarClock size={20} />}
              para="/admin/emprestimos?aba=aguardando"
              tom="ambar"
            />
            <CardEstatistica
              rotulo="Empréstimos ativos"
              valor={relatorio.emprestimos.emprestado}
              detalhe="Dentro do prazo"
              icone={<Clock size={20} />}
              para="/admin/emprestimos?aba=ativos"
              tom="verde"
            />
            <CardEstatistica
              rotulo="Em atraso"
              valor={relatorio.emprestimos.atrasado}
              detalhe="Requer acompanhamento"
              icone={<AlertTriangle size={20} />}
              para="/admin/emprestimos?aba=atrasados"
              tom="vermelho"
            />
            <CardEstatistica
              rotulo="Devolvidos"
              valor={relatorio.emprestimos.devolvido}
              detalhe={`${relatorio.emprestimos.cancelado} solicitações canceladas`}
              icone={<ReceiptText size={20} />}
              para="/admin/emprestimos?aba=historico"
            />
          </div>

          <div className="admin-grade-dupla">
            <section className="card">
              <div className="secao-cabecalho">
                <h2 className="secao-titulo">
                  <TrendingUp size={19} aria-hidden="true" /> Livros mais emprestados
                </h2>
                <Link to="/admin/relatorios" className="link-sutil link-pequeno">
                  Ver relatórios <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>

              {relatorio.mais_emprestados.length === 0 ? (
                <p className="texto-sutil">
                  Ainda não há empréstimos registrados para gerar o ranking.
                </p>
              ) : (
                <ol className="ranking">
                  {relatorio.mais_emprestados.slice(0, 5).map((item, indice) => (
                    <li key={`${item.livro_id}-${indice}`}>
                      <span className="ranking-posicao">{indice + 1}</span>
                      <div>
                        <strong>{item.titulo}</strong>
                        <span>{item.autor}</span>
                      </div>
                      <span className="badge badge-verde-claro">
                        {item.total_emprestimos} {item.total_emprestimos === 1 ? 'empréstimo' : 'empréstimos'}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="card">
              <div className="secao-cabecalho">
                <h2 className="secao-titulo">
                  <BarChart3 size={19} aria-hidden="true" /> Atalhos de gestão
                </h2>
              </div>
              <div className="atalhos">
                <Link to="/admin/livros?novo=1" className="atalho">
                  <BookOpen size={19} aria-hidden="true" />
                  <div>
                    <strong>Cadastrar livro</strong>
                    <span>Adicionar nova obra ao acervo</span>
                  </div>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/admin/exemplares" className="atalho">
                  <Library size={19} aria-hidden="true" />
                  <div>
                    <strong>Cadastrar exemplares</strong>
                    <span>Unidades individuais ou em lote</span>
                  </div>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/admin/emprestimos?aba=aguardando" className="atalho">
                  <CalendarClock size={19} aria-hidden="true" />
                  <div>
                    <strong>Confirmar retiradas</strong>
                    <span>Solicitações aguardando retirada</span>
                  </div>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/admin/emprestimos?aba=ativos" className="atalho">
                  <ReceiptText size={19} aria-hidden="true" />
                  <div>
                    <strong>Registrar devoluções</strong>
                    <span>Empréstimos em andamento</span>
                  </div>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

interface PropsCard {
  rotulo: string;
  valor: number;
  detalhe: string;
  icone: ReactNode;
  para: string;
  tom?: 'neutro' | 'ambar' | 'verde' | 'vermelho';
}

function CardEstatistica({ rotulo, valor, detalhe, icone, para, tom = 'neutro' }: PropsCard) {
  return (
    <Link to={para} className={`estatistica card estatistica-${tom}`}>
      <span className="estatistica-icone" aria-hidden="true">
        {icone}
      </span>
      <div>
        <span className="estatistica-rotulo">{rotulo}</span>
        <strong className="estatistica-valor">{valor}</strong>
        <span className="estatistica-detalhe">{detalhe}</span>
      </div>
    </Link>
  );
}
