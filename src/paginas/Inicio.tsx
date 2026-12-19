import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Library, Search, X } from 'lucide-react';
import { consultarCatalogo } from '@/servicos/catalogo';
import type { ItemCatalogo, ResultadoCatalogo } from '@/tipos';
import { CapaLivro } from '@/componentes/CapaLivro';
import { Carregando } from '@/componentes/Carregando';
import { MensagemErro } from '@/componentes/MensagemErro';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { rotuloCategoria } from '@/utilitarios/texto';
import { traduzirErro } from '@/utilitarios/erros';

const TAMANHO_PAGINA = 12;

export function PaginaInicio() {
  const [params, setParams] = useSearchParams();
  const busca = params.get('busca') ?? '';
  const categoria = params.get('categoria') ?? '';
  const pagina = Math.max(1, Number.parseInt(params.get('pagina') ?? '1', 10) || 1);

  const [texto, setTexto] = useState(busca);
  const [resultado, setResultado] = useState<ResultadoCatalogo | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    setTexto(busca);
  }, [busca]);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    consultarCatalogo({ busca, categoria, pagina, tamanho: TAMANHO_PAGINA })
      .then((res) => {
        if (ativo) setResultado(res);
      })
      .catch((e) => {
        if (ativo) {
          setErro(traduzirErro(e));
          setResultado(null);
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [busca, categoria, pagina, recarga]);

  function atualizarParametros(novos: { busca?: string; categoria?: string; pagina?: number }) {
    const proximos = new URLSearchParams(params);
    if (novos.busca !== undefined) {
      if (novos.busca.trim()) proximos.set('busca', novos.busca.trim());
      else proximos.delete('busca');
    }
    if (novos.categoria !== undefined) {
      if (novos.categoria) proximos.set('categoria', novos.categoria);
      else proximos.delete('categoria');
    }
    if (novos.pagina !== undefined) {
      if (novos.pagina > 1) proximos.set('pagina', String(novos.pagina));
      else proximos.delete('pagina');
    }
    setParams(proximos, { replace: true });
  }

  function pesquisar(evento: FormEvent) {
    evento.preventDefault();
    atualizarParametros({ busca: texto, pagina: 1 });
  }

  function limparFiltros() {
    setTexto('');
    setParams(new URLSearchParams(), { replace: true });
  }

  const totalPaginas = resultado
    ? Math.max(1, Math.ceil(resultado.total / TAMANHO_PAGINA))
    : 1;
  const temFiltro = Boolean(busca || categoria);

  return (
    <div className="pagina-catalogo">
      <section className="hero">
        <div className="hero-interno">
          <span className="sobrescrito sobrescrito-claro">
            <Library size={15} aria-hidden="true" /> Acervo da biblioteca
          </span>
          <h1>Encontre seu próximo livro</h1>
          <p>
            Pesquise por título, autor ou categoria e confira a disponibilidade dos exemplares em
            tempo real. Faça sua solicitação e retire na biblioteca em até dois dias úteis.
          </p>

          <form className="busca" onSubmit={pesquisar} role="search">
            <label htmlFor="busca-catalogo" className="sr-only">
              Pesquisar no catálogo
            </label>
            <Search size={20} aria-hidden="true" className="busca-icone" />
            <input
              id="busca-catalogo"
              type="search"
              placeholder="Título, autor ou assunto…"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
            <button type="submit" className="btn btn-claro">
              Pesquisar
            </button>
          </form>
        </div>
      </section>

      <div className="catalogo-corpo">
        {resultado && resultado.categorias.length > 0 && (
          <div className="filtros" role="group" aria-label="Filtrar por categoria">
            <button
              type="button"
              className={`chip ${!categoria ? 'chip-ativo' : ''}`}
              onClick={() => atualizarParametros({ categoria: '', pagina: 1 })}
            >
              Todas
            </button>
            {resultado.categorias.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${categoria === cat ? 'chip-ativo' : ''}`}
                onClick={() => atualizarParametros({ categoria: cat, pagina: 1 })}
              >
                {rotuloCategoria(cat)}
              </button>
            ))}
          </div>
        )}

        <div className="catalogo-cabecalho">
          <div>
            {busca && (
              <p className="resultado-info">
                Resultados para <strong>“{busca}”</strong>
                {resultado && ` — ${resultado.total} ${resultado.total === 1 ? 'título' : 'títulos'}`}
              </p>
            )}
            {!busca && resultado && (
              <p className="resultado-info">
                {resultado.total} {resultado.total === 1 ? 'título disponível' : 'títulos no acervo'}
                {categoria && ` em ${rotuloCategoria(categoria)}`}
              </p>
            )}
          </div>
          {temFiltro && (
            <button type="button" className="btn btn-fantasma btn-pequeno" onClick={limparFiltros}>
              <X size={15} aria-hidden="true" /> Limpar filtros
            </button>
          )}
        </div>

        {carregando && (
          <>
            <div className="grade-livros" aria-hidden="true">
              {Array.from({ length: 8 }).map((_, indice) => (
                <div key={indice} className="livro-card esqueleto-card">
                  <div className="esqueleto esqueleto-capa" />
                  <div className="esqueleto esqueleto-linha esqueleto-linha-curta" />
                  <div className="esqueleto esqueleto-linha" />
                  <div className="esqueleto esqueleto-linha esqueleto-linha-media" />
                </div>
              ))}
            </div>
            <div className="sr-only">
              <Carregando texto="Carregando catálogo…" />
            </div>
          </>
        )}

        {!carregando && erro && (
          <MensagemErro
            titulo="Não foi possível carregar o catálogo"
            mensagem={erro}
            aoTentarNovamente={() => setRecarga((n) => n + 1)}
          />
        )}

        {!carregando && !erro && resultado && resultado.itens.length === 0 && (
          <EstadoVazio
            icone={<BookOpen size={28} />}
            titulo="Nenhum livro encontrado"
            descricao={
              temFiltro
                ? 'Tente ajustar os termos da busca ou selecionar outra categoria.'
                : 'O acervo ainda não possui livros cadastrados ou o catálogo não está publicado.'
            }
            acao={
              temFiltro ? (
                <button type="button" className="btn btn-secundario" onClick={limparFiltros}>
                  Limpar filtros
                </button>
              ) : undefined
            }
          />
        )}

        {!carregando && !erro && resultado && resultado.itens.length > 0 && (
          <>
            <div className="grade-livros">
              {resultado.itens.map((livro) => (
                <CardLivro key={livro.id} livro={livro} />
              ))}
            </div>

            {totalPaginas > 1 && (
              <nav className="paginacao" aria-label="Paginação do catálogo">
                <button
                  type="button"
                  className="btn btn-secundario btn-pequeno"
                  disabled={pagina <= 1}
                  onClick={() => atualizarParametros({ pagina: pagina - 1 })}
                >
                  Anterior
                </button>
                <span>
                  Página {pagina} de {totalPaginas}
                </span>
                <button
                  type="button"
                  className="btn btn-secundario btn-pequeno"
                  disabled={pagina >= totalPaginas}
                  onClick={() => atualizarParametros({ pagina: pagina + 1 })}
                >
                  Próxima
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function CardLivro({ livro }: { livro: ItemCatalogo }) {
  const disponivel = livro.exemplares_disponiveis > 0;
  return (
    <Link to={`/livro/${livro.id}`} className="livro-card">
      <CapaLivro titulo={livro.titulo} autor={livro.autor} imagemUrl={livro.imagem_url} />
      <div className="livro-card-corpo">
        <span className="livro-categoria">{rotuloCategoria(livro.categoria)}</span>
        <h3>{livro.titulo}</h3>
        <p className="livro-autor">{livro.autor}</p>
        <div className="livro-card-rodape">
          <span className={`badge ${disponivel ? 'badge-verde' : 'badge-neutro'}`}>
            {disponivel
              ? `${livro.exemplares_disponiveis} ${livro.exemplares_disponiveis === 1 ? 'disponível' : 'disponíveis'}`
              : 'Indisponível'}
          </span>
          <span className="livro-ver">
            Detalhes <ArrowRight size={15} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
