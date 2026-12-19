import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContexto';
import {
  listarMinhasNotificacoes,
  marcarNotificacaoComoLida,
  marcarTodasComoLidas,
} from '@/servicos/notificacoes';
import type { Notificacao } from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

interface ValorNotificacoes {
  notificacoes: Notificacao[];
  naoLidas: number;
  carregando: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
  marcarComoLida: (id: string) => Promise<void>;
  marcarTodas: () => Promise<void>;
}

const ContextoNotificacoes = createContext<ValorNotificacoes | null>(null);

export function ProvedorNotificacoes({ children }: { children: ReactNode }) {
  const { sessao, perfil } = useAuth();
  const usuarioId = sessao?.user.id ?? null;
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    if (!usuarioId || !perfil) {
      setNotificacoes([]);
      setErro(null);
      return;
    }
    setCarregando(true);
    try {
      const lista = await listarMinhasNotificacoes();
      setNotificacoes(lista);
      setErro(null);
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setCarregando(false);
    }
  }, [usuarioId, perfil]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const marcarComoLida = useCallback(async (id: string) => {
    await marcarNotificacaoComoLida(id);
    setNotificacoes((atuais) =>
      atuais.map((n) => (n.id === id ? { ...n, lida: true } : n)),
    );
  }, []);

  const marcarTodas = useCallback(async () => {
    await marcarTodasComoLidas();
    setNotificacoes((atuais) => atuais.map((n) => ({ ...n, lida: true })));
  }, []);

  const valor = useMemo<ValorNotificacoes>(
    () => ({
      notificacoes,
      naoLidas: notificacoes.filter((n) => !n.lida).length,
      carregando,
      erro,
      recarregar,
      marcarComoLida,
      marcarTodas,
    }),
    [notificacoes, carregando, erro, recarregar, marcarComoLida, marcarTodas],
  );

  return (
    <ContextoNotificacoes.Provider value={valor}>{children}</ContextoNotificacoes.Provider>
  );
}

export function useNotificacoes(): ValorNotificacoes {
  const contexto = useContext(ContextoNotificacoes);
  if (!contexto) {
    throw new Error('useNotificacoes deve ser usado dentro de ProvedorNotificacoes.');
  }
  return contexto;
}
