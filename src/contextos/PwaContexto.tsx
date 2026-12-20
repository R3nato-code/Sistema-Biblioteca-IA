import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { RefreshCw } from 'lucide-react';
import { Modal } from '@/componentes/Modal';
import { useAviso } from '@/contextos/AvisoContexto';
import { useServiceWorker } from '@/pwa/useServiceWorker';

interface EventoInstalacao extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface JanelaComPrompt extends Window {
  __eventoInstalacaoPwa?: EventoInstalacao | null;
}

interface ValorPwa {
  /** O navegador permite exibir o convite de instalação (ou é iOS, com instruções manuais). */
  podeInstalar: boolean;
  /** O aplicativo já está aberto no modo instalado (standalone). */
  instalado: boolean;
  /** Estado da conexão com a internet. */
  online: boolean;
  instalar: () => Promise<void>;
  instrucoesAbertas: boolean;
  fecharInstrucoes: () => void;
}

const ContextoPwa = createContext<ValorPwa | null>(null);

function estaEmModoStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const porMidia = window.matchMedia('(display-mode: standalone)').matches;
  const porIOS = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return porMidia || porIOS;
}

function detectarIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const iphoneOuIpade = /iphone|ipad|ipod/i.test(ua);
  const ipadComDesktop = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iphoneOuIpade || ipadComDesktop;
}

export function ProvedorPwa({ children }: { children: ReactNode }) {
  const { avisar } = useAviso();
  const { precisaAtualizar, aplicarAtualizacao } = useServiceWorker();

  const [eventoInstalacao, setEventoInstalacao] = useState<EventoInstalacao | null>(null);
  const [instalado, setInstalado] = useState<boolean>(() => estaEmModoStandalone());
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [instrucoesAbertas, setInstrucoesAbertas] = useState(false);
  const [atualizacaoDispensada, setAtualizacaoDispensada] = useState(false);

  const ehIOS = useMemo(() => detectarIOS(), []);
  const onlineAnterior = useRef(online);

  useEffect(() => {
    const janela = window as JanelaComPrompt;

    const aoAntesDeInstalar = (evento: Event) => {
      evento.preventDefault();
      setEventoInstalacao(evento as EventoInstalacao);
    };

    const aoPromptDisponivel = () => {
      if (janela.__eventoInstalacaoPwa) {
        setEventoInstalacao(janela.__eventoInstalacaoPwa);
      }
    };

    const aoAppInstalado = () => {
      setEventoInstalacao(null);
      janela.__eventoInstalacaoPwa = null;
      setInstalado(true);
      avisar('Aplicativo instalado. Você já pode abri-lo pela tela inicial.', 'sucesso');
    };

    window.addEventListener('beforeinstallprompt', aoAntesDeInstalar);
    window.addEventListener('pwa:prompt-disponivel', aoPromptDisponivel);
    window.addEventListener('appinstalled', aoAppInstalado);
    aoPromptDisponivel();

    return () => {
      window.removeEventListener('beforeinstallprompt', aoAntesDeInstalar);
      window.removeEventListener('pwa:prompt-disponivel', aoPromptDisponivel);
      window.removeEventListener('appinstalled', aoAppInstalado);
    };
  }, [avisar]);

  useEffect(() => {
    const midia = window.matchMedia('(display-mode: standalone)');
    const aoMudar = () => {
      if (midia.matches) setInstalado(true);
    };
    midia.addEventListener('change', aoMudar);
    return () => midia.removeEventListener('change', aoMudar);
  }, []);

  useEffect(() => {
    onlineAnterior.current = navigator.onLine;

    const aoOnline = () => {
      setOnline(true);
      if (!onlineAnterior.current) {
        avisar('Conexão restabelecida.', 'sucesso');
      }
      onlineAnterior.current = true;
    };

    const aoOffline = () => {
      setOnline(false);
      onlineAnterior.current = false;
    };

    window.addEventListener('online', aoOnline);
    window.addEventListener('offline', aoOffline);
    return () => {
      window.removeEventListener('online', aoOnline);
      window.removeEventListener('offline', aoOffline);
    };
  }, [avisar]);

  useEffect(() => {
    if (precisaAtualizar) setAtualizacaoDispensada(false);
  }, [precisaAtualizar]);

  const instalar = useCallback(async () => {
    if (instalado) return;

    if (eventoInstalacao) {
      try {
        await eventoInstalacao.prompt();
        const escolha = await eventoInstalacao.userChoice;
        setEventoInstalacao(null);
        (window as JanelaComPrompt).__eventoInstalacaoPwa = null;

        if (escolha.outcome === 'accepted') {
          avisar('Instalando o aplicativo…', 'sucesso');
        }
      } catch {
        avisar(
          'Não foi possível abrir a instalação. Use o menu do navegador e escolha "Instalar aplicativo".',
          'erro',
        );
      }
      return;
    }

    if (ehIOS) {
      setInstrucoesAbertas(true);
      return;
    }

    avisar('Para instalar, use o menu do navegador e escolha "Instalar aplicativo".', 'info');
  }, [avisar, ehIOS, eventoInstalacao, instalado]);

  const fecharInstrucoes = useCallback(() => setInstrucoesAbertas(false), []);

  const podeInstalar = !instalado && (eventoInstalacao !== null || ehIOS);

  const valor = useMemo<ValorPwa>(
    () => ({
      podeInstalar,
      instalado,
      online,
      instalar,
      instrucoesAbertas,
      fecharInstrucoes,
    }),
    [podeInstalar, instalado, online, instalar, instrucoesAbertas, fecharInstrucoes],
  );

  return (
    <ContextoPwa.Provider value={valor}>
      {children}

      {precisaAtualizar && !atualizacaoDispensada && (
        <div className="pwa-atualizacao" role="status" aria-live="polite">
          <span className="pwa-atualizacao-icone" aria-hidden="true">
            <RefreshCw size={18} />
          </span>
          <div className="pwa-atualizacao-conteudo">
            <strong>Nova versão disponível</strong>
            <p>Atualize para receber as melhorias mais recentes do aplicativo.</p>
            <div className="pwa-atualizacao-acoes">
              <button
                type="button"
                className="btn btn-primario btn-pequeno"
                onClick={aplicarAtualizacao}
              >
                Atualizar agora
              </button>
              <button
                type="button"
                className="btn btn-fantasma btn-pequeno"
                onClick={() => setAtualizacaoDispensada(true)}
              >
                Depois
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal
        aberto={instrucoesAbertas}
        titulo="Instalar no iPhone ou iPad"
        descricao="Adicione a Biblioteca à Tela de Início para abrir como aplicativo."
        onFechar={fecharInstrucoes}
        rodape={
          <button type="button" className="btn btn-primario" onClick={fecharInstrucoes}>
            Entendi
          </button>
        }
      >
        <ol className="pwa-ios-passos">
          <li>
            <strong>Abra esta página no Safari.</strong>
            <span>Se estiver em outro navegador, copie o endereço e abra no Safari.</span>
          </li>
          <li>
            <strong>Toque no botão Compartilhar.</strong>
            <span>É o ícone de quadrado com uma seta para cima, na barra do navegador.</span>
          </li>
          <li>
            <strong>Escolha “Adicionar à Tela de Início”.</strong>
            <span>Role a lista de opções se necessário.</span>
          </li>
          <li>
            <strong>Confirme em “Adicionar”.</strong>
            <span>O ícone da Biblioteca aparecerá na sua tela inicial.</span>
          </li>
        </ol>
      </Modal>
    </ContextoPwa.Provider>
  );
}

export function usePwa(): ValorPwa {
  const contexto = useContext(ContextoPwa);
  if (!contexto) throw new Error('usePwa deve ser usado dentro de ProvedorPwa.');
  return contexto;
}
