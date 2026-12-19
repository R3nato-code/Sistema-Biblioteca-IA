import { useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { Carregando } from '@/componentes/Carregando';
import { EstadoVazio } from '@/componentes/EstadoVazio';
import { MensagemErro } from '@/componentes/MensagemErro';
import { useNotificacoes } from '@/contextos/NotificacoesContexto';
import { useAviso } from '@/contextos/AvisoContexto';
import { formatarDataHora } from '@/utilitarios/datas';
import { traduzirErro } from '@/utilitarios/erros';

export function PaginaNotificacoes() {
  const { notificacoes, naoLidas, carregando, erro, recarregar, marcarComoLida, marcarTodas } =
    useNotificacoes();
  const { avisar } = useAviso();
  const [processando, setProcessando] = useState<string | null>(null);

  async function lidarComLida(id: string) {
    setProcessando(id);
    try {
      await marcarComoLida(id);
    } catch (e) {
      avisar(traduzirErro(e), 'erro');
    } finally {
      setProcessando(null);
    }
  }

  async function lidarComTodas() {
    setProcessando('todas');
    try {
      await marcarTodas();
      avisar('Todas as notificações foram marcadas como lidas.', 'sucesso');
    } catch (e) {
      avisar(traduzirErro(e), 'erro');
    } finally {
      setProcessando(null);
    }
  }

  return (
    <div className="pagina pagina-estreita">
      <header className="pagina-cabecalho">
        <div>
          <span className="sobrescrito">Comunicações</span>
          <h1>Notificações</h1>
          <p>
            Avisos sobre solicitações, retiradas, lembretes de devolução e atrasos. As notificações
            permanecem registradas no sistema.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secundario"
          onClick={() => void lidarComTodas()}
          disabled={naoLidas === 0 || processando === 'todas'}
        >
          <CheckCheck size={17} aria-hidden="true" /> Marcar todas como lidas
        </button>
      </header>

      {carregando && notificacoes.length === 0 && <Carregando texto="Carregando notificações…" />}

      {!carregando && erro && (
        <MensagemErro
          titulo="Não foi possível carregar as notificações"
          mensagem={erro}
          aoTentarNovamente={() => void recarregar()}
        />
      )}

      {!carregando && !erro && notificacoes.length === 0 && (
        <EstadoVazio
          icone={<Bell size={28} />}
          titulo="Nenhuma notificação por enquanto"
          descricao="Quando houver novidades sobre suas solicitações e empréstimos, elas aparecerão aqui."
        />
      )}

      {notificacoes.length > 0 && (
        <ul className="lista-notificacoes">
          {notificacoes.map((notificacao) => (
            <li
              key={notificacao.id}
              className={`card notificacao ${notificacao.lida ? 'notificacao-lida' : 'notificacao-nova'}`}
            >
              <div className="notificacao-icone" aria-hidden="true">
                <Bell size={18} />
              </div>
              <div className="notificacao-conteudo">
                <div className="notificacao-topo">
                  <h2>{notificacao.titulo}</h2>
                  {!notificacao.lida && <span className="ponto-novo">Nova</span>}
                </div>
                <p>{notificacao.mensagem}</p>
                <time dateTime={notificacao.criado_em}>{formatarDataHora(notificacao.criado_em)}</time>
              </div>
              {!notificacao.lida && (
                <button
                  type="button"
                  className="btn btn-fantasma btn-pequeno"
                  onClick={() => void lidarComLida(notificacao.id)}
                  disabled={processando === notificacao.id}
                >
                  <Check size={15} aria-hidden="true" />
                  {processando === notificacao.id ? 'Marcando…' : 'Marcar como lida'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
