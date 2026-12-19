import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Bot, Plus, Send, Sparkles, User } from 'lucide-react';
import { Modal } from '@/componentes/Modal';
import { useAuth } from '@/contextos/AuthContexto';
import { perguntarAssistente } from '@/servicos/ia';
import { traduzirErro } from '@/utilitarios/erros';

interface Mensagem {
  id: number;
  papel: 'usuario' | 'assistente';
  texto: string;
  erro?: boolean;
}

const MENSAGEM_INICIAL: Mensagem = {
  id: 0,
  papel: 'assistente',
  texto:
    'Olá! Sou o assistente da biblioteca. Posso consultar o catálogo, a disponibilidade e as informações permitidas ao seu perfil. O que você gostaria de saber?',
};

const SUGESTOES_USUARIO = [
  'Quais livros de literatura brasileira estão disponíveis?',
  'Tenho algum empréstimo ativo ou prazo próximo?',
  'Quais são as regras para retirada e devolução?',
  'Pode recomendar um livro de ficção científica?',
];

const SUGESTOES_GESTOR = [
  'Quantos empréstimos estão ativos e atrasados?',
  'Quais solicitações aguardam retirada?',
  'Quais são os livros mais emprestados?',
  'Resuma a situação do acervo.',
];

function chaveHistorico(usuarioId: string): string {
  return `biblioteca:assistente:conversa:${usuarioId}`;
}

function carregarHistorico(usuarioId: string): Mensagem[] {
  try {
    const salvo = localStorage.getItem(chaveHistorico(usuarioId));
    if (!salvo) return [MENSAGEM_INICIAL];

    const dados: unknown = JSON.parse(salvo);
    if (!Array.isArray(dados)) return [MENSAGEM_INICIAL];

    const mensagensValidas = dados.filter(
      (item): item is Mensagem =>
        item !== null &&
        typeof item === 'object' &&
        typeof item.id === 'number' &&
        (item.papel === 'usuario' || item.papel === 'assistente') &&
        typeof item.texto === 'string' &&
        (item.erro === undefined || typeof item.erro === 'boolean'),
    );

    return mensagensValidas.length > 0 ? mensagensValidas : [MENSAGEM_INICIAL];
  } catch {
    // Se o navegador bloquear o armazenamento ou os dados estiverem inválidos,
    // a conversa continua funcionando normalmente sem histórico persistente.
    return [MENSAGEM_INICIAL];
  }
}

export function PaginaAssistenteIA() {
  const { perfil, ehGestor, usuario } = useAuth();
  const usuarioId = usuario?.id;

  // A chave React reinicializa o estado ao trocar de conta, evitando misturar conversas.
  if (!usuarioId) {
    return <ConversaAssistente key="sem-usuario" usuarioId={null} perfil={perfil} ehGestor={ehGestor} />;
  }

  return (
    <ConversaAssistente
      key={usuarioId}
      usuarioId={usuarioId}
      perfil={perfil}
      ehGestor={ehGestor}
    />
  );
}

function ConversaAssistente({
  usuarioId,
  perfil,
  ehGestor,
}: {
  usuarioId: string | null;
  perfil: ReturnType<typeof useAuth>['perfil'];
  ehGestor: boolean;
}) {
  const [mensagens, setMensagens] = useState<Mensagem[]>(() =>
    usuarioId ? carregarHistorico(usuarioId) : [MENSAGEM_INICIAL],
  );
  const [entrada, setEntrada] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [confirmacaoNovoChat, setConfirmacaoNovoChat] = useState(false);
  const proximoId = useRef(1);
  const fimDaLista = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    proximoId.current = Math.max(0, ...mensagens.map((mensagem) => mensagem.id)) + 1;
  }, [mensagens]);

  useEffect(() => {
    if (!usuarioId) return;

    try {
      localStorage.setItem(chaveHistorico(usuarioId), JSON.stringify(mensagens));
    } catch {
      // Falhas de quota ou de permissão não devem impedir o uso do assistente.
    }
  }, [mensagens, usuarioId]);

  useEffect(() => {
    fimDaLista.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [mensagens, enviando]);

  async function enviar(texto: string) {
    const pergunta = texto.trim();
    if (!pergunta || enviando) return;

    const idUsuario = proximoId.current++;
    setMensagens((atuais) => [...atuais, { id: idUsuario, papel: 'usuario', texto: pergunta }]);
    setEntrada('');
    setEnviando(true);

    try {
      const resposta = await perguntarAssistente(pergunta);
      setMensagens((atuais) => [
        ...atuais,
        { id: proximoId.current++, papel: 'assistente', texto: resposta },
      ]);
    } catch (e) {
      setMensagens((atuais) => [
        ...atuais,
        {
          id: proximoId.current++,
          papel: 'assistente',
          texto: traduzirErro(e),
          erro: true,
        },
      ]);
    } finally {
      setEnviando(false);
    }
  }

  function iniciarNovoChat() {
    if (enviando) return;
    setMensagens([MENSAGEM_INICIAL]);
    setEntrada('');
    setConfirmacaoNovoChat(false);
  }

  function submeter(evento: FormEvent) {
    evento.preventDefault();
    void enviar(entrada);
  }

  const sugestoes = ehGestor
    ? [...SUGESTOES_USUARIO.slice(0, 2), ...SUGESTOES_GESTOR]
    : SUGESTOES_USUARIO;

  return (
    <div className="pagina pagina-estreita">
      <header className="pagina-cabecalho">
        <div>
          <span className="sobrescrito">
            <Sparkles size={14} aria-hidden="true" /> Inteligência artificial
          </span>
          <h1>Assistente da biblioteca</h1>
          <p>
            Consultas ao acervo, disponibilidade, prazos e relatórios autorizados para o seu perfil
            ({perfil?.funcao === 'administrador_principal' ? 'administrador principal' : ehGestor ? 'gestor' : 'usuário'}).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secundario"
          onClick={() => setConfirmacaoNovoChat(true)}
          disabled={enviando}
        >
          <Plus size={18} aria-hidden="true" />
          Novo Chat
        </button>
      </header>

      <div className="alerta alerta-info alerta-discreto">
        <AlertCircle size={18} aria-hidden="true" />
        <div className="alerta-corpo">
          <p>
            O assistente apenas consulta informações autorizadas. Ele não cadastra, altera ou exclui
            registros. Cada pergunta é tratada de forma independente e as respostas usam dados
            atuais do sistema.
          </p>
        </div>
      </div>

      <section className="card chat" aria-label="Conversa com o assistente">
        <div className="chat-mensagens" role="log" aria-live="polite" aria-relevant="additions">
          {mensagens.map((mensagem) => (
            <div
              key={mensagem.id}
              className={`mensagem mensagem-${mensagem.papel} ${mensagem.erro ? 'mensagem-erro' : ''}`}
            >
              <span className="mensagem-avatar" aria-hidden="true">
                {mensagem.papel === 'assistente' ? <Bot size={17} /> : <User size={17} />}
              </span>
              <div className="mensagem-balao">
                <span className="sr-only">
                  {mensagem.papel === 'assistente' ? 'Assistente:' : 'Você:'}
                </span>
                <p>{mensagem.texto}</p>
              </div>
            </div>
          ))}

          {enviando && (
            <div className="mensagem mensagem-assistente">
              <span className="mensagem-avatar" aria-hidden="true">
                <Bot size={17} />
              </span>
              <div className="mensagem-balao mensagem-digitando" aria-label="Assistente digitando">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
          <div ref={fimDaLista} />
        </div>

        {mensagens.length <= 1 && (
          <div className="chat-sugestoes">
            <span className="chat-sugestoes-rotulo">Sugestões de pergunta</span>
            <div className="chip-grupo">
              {sugestoes.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  className="chip"
                  onClick={() => void enviar(sugestao)}
                  disabled={enviando}
                >
                  {sugestao}
                </button>
              ))}
            </div>
          </div>
        )}

        <form className="chat-form" onSubmit={submeter}>
          <label htmlFor="chat-pergunta" className="sr-only">
            Sua pergunta
          </label>
          <textarea
            id="chat-pergunta"
            rows={1}
            placeholder="Pergunte sobre livros, disponibilidade, prazos…"
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void enviar(entrada);
              }
            }}
            disabled={enviando}
            maxLength={1000}
          />
          <button
            type="submit"
            className="btn btn-primario"
            disabled={enviando || entrada.trim().length === 0}
            aria-label="Enviar pergunta"
          >
            <Send size={18} aria-hidden="true" />
            <span className="chat-enviar-texto">Enviar</span>
          </button>
        </form>
      </section>

      <Modal
        aberto={confirmacaoNovoChat}
        titulo="Certeza?"
        descricao="Após isso sua sessão atual será apagada."
        onFechar={() => setConfirmacaoNovoChat(false)}
        rodape={
          <>
            <button
              type="button"
              className="btn btn-secundario"
              onClick={() => setConfirmacaoNovoChat(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-perigo"
              onClick={iniciarNovoChat}
            >
              Apagar e iniciar novo chat
            </button>
          </>
        }
      >
        <p>Essa ação não poderá ser desfeita.</p>
      </Modal>
    </div>
  );
}
