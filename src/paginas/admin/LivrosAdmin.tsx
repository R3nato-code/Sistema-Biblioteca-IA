import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  ImagePlus,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
  Trash2,
} from 'lucide-react';
import { CapaLivro } from '@/componentes/CapaLivro';
import { Carregando } from '@/componentes/Carregando';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { MensagemErro } from '@/componentes/MensagemErro';
import { Modal } from '@/componentes/Modal';
import { useAviso } from '@/contextos/AvisoContexto';
import {
  atualizarLivro,
  criarLivro,
  definirAtivoLivro,
  enviarCapa,
  listarLivrosAdmin,
} from '@/servicos/admin';
import type { Livro, NovoLivro } from '@/tipos';
import { formatarData } from '@/utilitarios/datas';
import { rotuloCategoria } from '@/utilitarios/texto';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaLivrosAdmin() {
  const { avisar } = useAviso();
  const [params, setParams] = useSearchParams();

  const [buscaInput, setBuscaInput] = useState('');
  const [busca, setBusca] = useState('');
  const [livros, setLivros] = useState<Livro[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [modalFormulario, setModalFormulario] = useState(false);
  const [livroEmEdicao, setLivroEmEdicao] = useState<Livro | null>(null);
  const [livroStatus, setLivroStatus] = useState<Livro | null>(null);
  const [processandoStatus, setProcessandoStatus] = useState(false);
  const [erroStatus, setErroStatus] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      setLivros(await listarLivrosAdmin(busca));
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setCarregando(false);
    }
  }, [busca]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (params.get('novo') === '1') {
      setLivroEmEdicao(null);
      setModalFormulario(true);
      const proximos = new URLSearchParams(params);
      proximos.delete('novo');
      setParams(proximos, { replace: true });
    }
  }, [params, setParams]);

  function pesquisar(evento: FormEvent) {
    evento.preventDefault();
    setBusca(buscaInput.trim());
  }

  async function confirmarAlteracaoStatus() {
    if (!livroStatus) return;
    setProcessandoStatus(true);
    setErroStatus(null);
    try {
      const novoEstado = !livroStatus.ativo;
      await definirAtivoLivro(livroStatus.id, novoEstado);
      avisar(
        novoEstado
          ? 'Livro reativado e disponível no catálogo.'
          : 'Livro desativado. O histórico foi preservado.',
        'sucesso',
      );
      setLivroStatus(null);
      await carregar();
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
          <h2>Livros do acervo</h2>
          <p className="texto-sutil">
            Livros não são excluídos: apenas desativados, preservando o histórico de empréstimos.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primario"
          onClick={() => {
            setLivroEmEdicao(null);
            setModalFormulario(true);
          }}
        >
          <Plus size={17} aria-hidden="true" /> Novo livro
        </button>
      </div>

      <form className="busca-admin card" onSubmit={pesquisar} role="search">
        <Search size={18} aria-hidden="true" />
        <label htmlFor="admin-busca-livros" className="sr-only">
          Buscar livros por título, autor ou categoria
        </label>
        <input
          id="admin-busca-livros"
          type="search"
          placeholder="Buscar por título, autor ou categoria…"
          value={buscaInput}
          onChange={(e) => setBuscaInput(e.target.value)}
        />
        <button type="submit" className="btn btn-secundario btn-pequeno">
          Buscar
        </button>
      </form>

      {carregando && livros.length === 0 && <Carregando texto="Carregando livros…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível carregar os livros"
          mensagem={erro}
          aoTentarNovamente={() => void carregar()}
        />
      )}

      {!carregando && !erro && livros.length === 0 && (
        <EstadoVazio
          icone={<BookOpen size={28} />}
          titulo={busca ? 'Nenhum livro encontrado' : 'Nenhum livro cadastrado'}
          descricao={
            busca
              ? 'Tente outro termo de pesquisa ou limpe a busca.'
              : 'Comece cadastrando a primeira obra do acervo. Depois adicione os exemplares físicos.'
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
            ) : (
              <button
                type="button"
                className="btn btn-primario"
                onClick={() => {
                  setLivroEmEdicao(null);
                  setModalFormulario(true);
                }}
              >
                <Plus size={17} aria-hidden="true" /> Cadastrar primeiro livro
              </button>
            )
          }
        />
      )}

      {livros.length > 0 && (
        <div className="tabela-envoltorio card">
          <table className="tabela tabela-livros">
            <thead>
              <tr>
                <th scope="col">Livro</th>
                <th scope="col">Categoria</th>
                <th scope="col">Editora / Ano</th>
                <th scope="col">Páginas</th>
                <th scope="col">ISBN</th>
                <th scope="col">Situação</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {livros.map((livro) => (
                <tr key={livro.id} className={livro.ativo ? '' : 'linha-inativa'}>
                  <td>
                    <div className="celula-livro">
                      <CapaLivro
                        titulo={livro.titulo}
                        autor={livro.autor}
                        imagemUrl={livro.imagem_url}
                        pequeno
                      />
                      <div>
                        <strong>{livro.titulo}</strong>
                        <span>{livro.autor}</span>
                        <span className="celula-observacao">
                          Cadastrado em {formatarData(livro.criado_em)}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="chip chip-estatico">{rotuloCategoria(livro.categoria)}</span>
                  </td>
                  <td>
                    {livro.editora || '—'}
                    {livro.ano_publicacao ? ` · ${livro.ano_publicacao}` : ''}
                  </td>
                  <td>{livro.numero_paginas ? `${livro.numero_paginas} pág.` : '—'}</td>
                  <td className="celula-mono">{livro.isbn || '—'}</td>
                  <td>
                    <span className={`badge ${livro.ativo ? 'badge-verde' : 'badge-neutro'}`}>
                      {livro.ativo ? 'Ativo' : 'Desativado'}
                    </span>
                  </td>
                  <td>
                    <div className="acoes-tabela">
                      <button
                        type="button"
                        className="btn btn-secundario btn-pequeno"
                        onClick={() => {
                          setLivroEmEdicao(livro);
                          setModalFormulario(true);
                        }}
                      >
                        <Pencil size={15} aria-hidden="true" /> Editar
                      </button>
                      <button
                        type="button"
                        className={`btn btn-pequeno ${
                          livro.ativo ? 'btn-perigo-contorno' : 'btn-secundario'
                        }`}
                        onClick={() => {
                          setErroStatus(null);
                          setLivroStatus(livro);
                        }}
                      >
                        {livro.ativo ? (
                          <>
                            <PowerOff size={15} aria-hidden="true" /> Desativar
                          </>
                        ) : (
                          <>
                            <Power size={15} aria-hidden="true" /> Reativar
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        aberto={modalFormulario}
        titulo={livroEmEdicao ? 'Editar livro' : 'Novo livro'}
        descricao={
          livroEmEdicao
            ? 'Altere as informações bibliográficas da obra.'
            : 'Campos marcados com * são obrigatórios. Os exemplares são cadastrados depois, na seção Exemplares.'
        }
        largura="larga"
        onFechar={() => setModalFormulario(false)}
      >
        {modalFormulario && (
          <FormularioLivro
            livro={livroEmEdicao}
            onCancelar={() => setModalFormulario(false)}
            onSalvo={(mensagem) => {
              avisar(mensagem, 'sucesso');
              setModalFormulario(false);
              void carregar();
            }}
          />
        )}
      </Modal>

      <Modal
        aberto={Boolean(livroStatus)}
        titulo={livroStatus?.ativo ? 'Desativar livro' : 'Reativar livro'}
        onFechar={() => {
          if (!processandoStatus) setLivroStatus(null);
        }}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setLivroStatus(null)}
              disabled={processandoStatus}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={livroStatus?.ativo ? 'btn btn-perigo' : 'btn btn-primario'}
              onClick={() => void confirmarAlteracaoStatus()}
              disabled={processandoStatus}
            >
              {processandoStatus
                ? 'Processando…'
                : livroStatus?.ativo
                  ? 'Desativar livro'
                  : 'Reativar livro'}
            </button>
          </>
        }
      >
        {livroStatus && (
          <>
            <p>
              <strong>{livroStatus.titulo}</strong>
            </p>
            {livroStatus.ativo ? (
              <ul className="lista-orientacoes">
                <li>O livro deixará de aparecer no catálogo e não receberá novas solicitações.</li>
                <li>
                  Livros com solicitações aguardando retirada ou empréstimos ativos não podem ser
                  desativados até a resolução dessas operações.
                </li>
                <li>O histórico de empréstimos é preservado e o livro pode ser reativado depois.</li>
              </ul>
            ) : (
              <p>
                O livro voltará a aparecer no catálogo público e poderá receber novas solicitações.
              </p>
            )}
            {erroStatus && (
              <div className="alerta alerta-erro" role="alert">
                <div className="alerta-corpo">
                  <p>{erroStatus}</p>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}

interface PropsFormulario {
  livro: Livro | null;
  onCancelar: () => void;
  onSalvo: (mensagem: string) => void;
}

function FormularioLivro({ livro, onCancelar, onSalvo }: PropsFormulario) {
  const [titulo, setTitulo] = useState(livro?.titulo ?? '');
  const [autor, setAutor] = useState(livro?.autor ?? '');
  const [categoria, setCategoria] = useState(livro?.categoria ?? '');
  const [isbn, setIsbn] = useState(livro?.isbn ?? '');
  const [editora, setEditora] = useState(livro?.editora ?? '');
  const [ano, setAno] = useState(livro?.ano_publicacao ? String(livro.ano_publicacao) : '');
  const [paginas, setPaginas] = useState(
    livro?.numero_paginas ? String(livro.numero_paginas) : '',
  );
  const [descricao, setDescricao] = useState(livro?.descricao ?? '');
  const [imagemUrl, setImagemUrl] = useState(livro?.imagem_url ?? '');
  const [enviando, setEnviando] = useState(false);
  const [enviandoCapa, setEnviandoCapa] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function lidarComArquivo(arquivo: File | undefined) {
    if (!arquivo) return;
    setErro(null);
    setEnviandoCapa(true);
    try {
      const url = await enviarCapa(arquivo);
      setImagemUrl(url);
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviandoCapa(false);
    }
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    if (!titulo.trim() || !autor.trim() || !categoria.trim() || !paginas.trim()) {
      setErro('Preencha os campos obrigatórios: título, autor, categoria e número de páginas.');
      return;
    }
    const paginasTexto = paginas.trim();
    if (!/^\d+$/.test(paginasTexto)) {
      setErro('Informe um número de páginas inteiro e positivo.');
      return;
    }
    const paginasNumero = Number.parseInt(paginasTexto, 10);
    if (!Number.isFinite(paginasNumero) || paginasNumero < 1 || paginasNumero > 20000) {
      setErro('O número de páginas deve estar entre 1 e 20000.');
      return;
    }
    let anoNumero: number | null = null;
    if (ano.trim()) {
      anoNumero = Number.parseInt(ano, 10);
      if (!Number.isFinite(anoNumero) || anoNumero < 1000 || anoNumero > new Date().getFullYear() + 1) {
        setErro('Informe um ano de publicação válido.');
        return;
      }
    }

    const dados: NovoLivro = {
      titulo,
      autor,
      categoria,
      numero_paginas: paginasNumero,
      isbn: isbn || null,
      editora: editora || null,
      ano_publicacao: anoNumero,
      descricao: descricao || null,
      imagem_url: imagemUrl || null,
    };

    setEnviando(true);
    try {
      if (livro) {
        await atualizarLivro(livro.id, dados);
        onSalvo('Livro atualizado com sucesso.');
      } else {
        await criarLivro(dados);
        onSalvo('Livro cadastrado com sucesso. Adicione os exemplares para disponibilizá-lo.');
      }
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="formulario" onSubmit={submeter} noValidate>
      {erro && (
        <div className="alerta alerta-erro" role="alert">
          <div className="alerta-corpo">
            <p>{erro}</p>
          </div>
        </div>
      )}

      <div className="formulario-linha">
        <div className="campo">
          <label htmlFor="livro-titulo">
            Título <span aria-hidden="true">*</span>
          </label>
          <input
            id="livro-titulo"
            type="text"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            required
          />
        </div>
        <div className="campo">
          <label htmlFor="livro-autor">
            Autor <span aria-hidden="true">*</span>
          </label>
          <input
            id="livro-autor"
            type="text"
            value={autor}
            onChange={(e) => setAutor(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="formulario-linha formulario-linha-3">
        <div className="campo">
          <label htmlFor="livro-categoria">
            Categoria <span aria-hidden="true">*</span>
          </label>
          <input
            id="livro-categoria"
            type="text"
            placeholder="Ex.: Literatura brasileira, Ficção científica…"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            required
          />
        </div>
        <div className="campo">
          <label htmlFor="livro-isbn">ISBN</label>
          <input
            id="livro-isbn"
            type="text"
            inputMode="numeric"
            placeholder="Sem hífens ou com hífens"
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="livro-paginas">
            Número de páginas <span aria-hidden="true">*</span>
          </label>
          <input
            id="livro-paginas"
            type="number"
            inputMode="numeric"
            min={1}
            max={20000}
            step={1}
            placeholder="Ex.: 320"
            value={paginas}
            onChange={(e) => setPaginas(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="formulario-linha formulario-linha-3">
        <div className="campo">
          <label htmlFor="livro-editora">Editora</label>
          <input
            id="livro-editora"
            type="text"
            value={editora}
            onChange={(e) => setEditora(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="livro-ano">Ano de publicação</label>
          <input
            id="livro-ano"
            type="number"
            min={1000}
            max={new Date().getFullYear() + 1}
            placeholder="Ex.: 2020"
            value={ano}
            onChange={(e) => setAno(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="livro-imagem">URL da capa</label>
          <input
            id="livro-imagem"
            type="url"
            placeholder="https://…"
            value={imagemUrl}
            onChange={(e) => setImagemUrl(e.target.value)}
          />
        </div>
      </div>

      <div className="campo">
        <label htmlFor="livro-descricao">Descrição</label>
        <textarea
          id="livro-descricao"
          rows={3}
          placeholder="Sinopse ou informações adicionais sobre a obra"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
      </div>

      <div className="campo-capa">
        <div className="campo-capa-preview">
          <CapaLivro titulo={titulo || 'Capa do livro'} autor={autor} imagemUrl={imagemUrl || null} />
        </div>
        <div className="campo-capa-acoes">
          <label className="btn btn-secundario btn-pequeno btn-arquivo">
            <ImagePlus size={16} aria-hidden="true" />
            {enviandoCapa ? 'Enviando imagem…' : 'Enviar capa (imagem)'}
            <input
              type="file"
              accept="image/*"
              disabled={enviandoCapa}
              onChange={(e) => {
                void lidarComArquivo(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {imagemUrl && (
            <button
              type="button"
              className="btn btn-fantasma btn-pequeno"
              onClick={() => setImagemUrl('')}
            >
              <Trash2 size={15} aria-hidden="true" /> Remover capa
            </button>
          )}
          <p className="campo-ajuda">
            A imagem é armazenada no Supabase Storage (bucket público <code>capas</code>). Sem capa,
            o catálogo exibe um marcador tipográfico.
          </p>
        </div>
      </div>

      <div className="formulario-acoes">
        <button type="button" className="btn btn-secundario" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primario" disabled={enviando || enviandoCapa}>
          {enviando ? 'Salvando…' : livro ? 'Salvar alterações' : 'Cadastrar livro'}
        </button>
      </div>
    </form>
  );
}
