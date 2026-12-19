import { useCallback, useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { Carregando } from '@/componentes/Carregando';
import { MensagemErro } from '@/componentes/MensagemErro';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { obterRelatorioGeral } from '@/servicos/admin';
import type { RelatorioGeral } from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaRelatoriosAdmin() {
  const [relatorio, setRelatorio] = useState<RelatorioGeral | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      setRelatorio(await obterRelatorioGeral());
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const totalEmprestimos =
    relatorio?.emprestimos.aguardando_retirada !== undefined
      ? relatorio.emprestimos.aguardando_retirada +
        relatorio.emprestimos.emprestado +
        relatorio.emprestimos.atrasado +
        relatorio.emprestimos.devolvido +
        relatorio.emprestimos.cancelado
      : 0;

  return (
    <div className="admin-conteudo">
      <div className="admin-topo-acoes">
        <div>
          <h2>Relatórios administrativos</h2>
          <p className="texto-sutil">
            Indicadores calculados a partir dos dados reais do acervo e dos empréstimos.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secundario btn-pequeno"
          onClick={() => void carregar()}
          disabled={carregando}
        >
          <RefreshCw size={15} aria-hidden="true" /> Atualizar
        </button>
      </div>

      {carregando && !relatorio && <Carregando texto="Gerando relatórios…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível gerar os relatórios"
          mensagem={erro}
          aoTentarNovamente={() => void carregar()}
        />
      )}

      {relatorio && (
        <>
          <section className="card" aria-labelledby="rel-acervo">
            <h3 id="rel-acervo" className="secao-titulo">
              <BarChart3 size={18} aria-hidden="true" /> Acervo
            </h3>
            <div className="grade-relatorios">
              <Indicador rotulo="Livros cadastrados (ativos)" valor={relatorio.total_livros_ativos} />
              <Indicador rotulo="Livros desativados" valor={relatorio.total_livros_inativos} />
              <Indicador rotulo="Exemplares ativos" valor={relatorio.total_exemplares_ativos} />
              <Indicador rotulo="Exemplares desativados" valor={relatorio.total_exemplares_inativos} />
              <Indicador
                rotulo="Exemplares disponíveis"
                valor={relatorio.total_exemplares_disponiveis}
              />
              <Indicador
                rotulo="Exemplares indisponíveis"
                valor={relatorio.total_exemplares_indisponiveis}
              />
            </div>
          </section>

          <section className="card" aria-labelledby="rel-emprestimos">
            <h3 id="rel-emprestimos" className="secao-titulo">
              Empréstimos e solicitações
            </h3>
            <div className="grade-relatorios">
              <Indicador rotulo="Aguardando retirada" valor={relatorio.emprestimos.aguardando_retirada} />
              <Indicador rotulo="Empréstimos ativos" valor={relatorio.emprestimos.emprestado} />
              <Indicador rotulo="Empréstimos atrasados" valor={relatorio.emprestimos.atrasado} />
              <Indicador rotulo="Devolvidos" valor={relatorio.emprestimos.devolvido} />
              <Indicador rotulo="Cancelados" valor={relatorio.emprestimos.cancelado} />
              <Indicador rotulo="Total de registros" valor={totalEmprestimos} />
            </div>
          </section>

          <section className="card" aria-labelledby="rel-ranking">
            <h3 id="rel-ranking" className="secao-titulo">
              Livros mais emprestados
            </h3>
            {relatorio.mais_emprestados.length === 0 ? (
              <EstadoVazio
                titulo="Sem dados para o ranking"
                descricao="O ranking será exibido quando houver empréstimos registrados."
              />
            ) : (
              <div className="tabela-envoltorio">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Título</th>
                      <th scope="col">Autor</th>
                      <th scope="col">Empréstimos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {relatorio.mais_emprestados.map((livro, indice) => (
                      <tr key={`${livro.livro_id}-${indice}`}>
                        <td>{indice + 1}º</td>
                        <td>
                          <strong>{livro.titulo}</strong>
                        </td>
                        <td>{livro.autor}</td>
                        <td>
                          <span className="badge badge-verde-claro">{livro.total_emprestimos}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="nota-rodape">
            Indicadores de exemplares disponíveis/indisponíveis dependem do retorno completo da
            função <code>relatorio_geral</code> no servidor. Valores ausentes são exibidos como “—”.
          </p>
        </>
      )}
    </div>
  );
}

function Indicador({ rotulo, valor }: { rotulo: string; valor?: number }) {
  return (
    <div className="indicador">
      <span className="indicador-rotulo">{rotulo}</span>
      <strong className="indicador-valor">{valor === undefined ? '—' : valor}</strong>
    </div>
  );
}
