import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type TipoAviso = 'sucesso' | 'erro' | 'info';

interface Aviso {
  id: number;
  tipo: TipoAviso;
  texto: string;
}

interface ValorAviso {
  avisar: (texto: string, tipo?: TipoAviso) => void;
}

const ContextoAviso = createContext<ValorAviso | null>(null);

export function ProvedorAviso({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const proximoId = useRef(1);

  const remover = useCallback((id: number) => {
    setAvisos((atuais) => atuais.filter((a) => a.id !== id));
  }, []);

  const avisar = useCallback(
    (texto: string, tipo: TipoAviso = 'info') => {
      const id = proximoId.current++;
      setAvisos((atuais) => [...atuais.slice(-3), { id, tipo, texto }]);
      window.setTimeout(() => remover(id), 5500);
    },
    [remover],
  );

  const valor = useMemo(() => ({ avisar }), [avisar]);

  return (
    <ContextoAviso.Provider value={valor}>
      {children}
      <div className="toasts" role="status" aria-live="polite" aria-atomic="false">
        {avisos.map((aviso) => (
          <div key={aviso.id} className={`toast toast-${aviso.tipo}`}>
            <span>{aviso.texto}</span>
            <button
              type="button"
              className="toast-fechar"
              onClick={() => remover(aviso.id)}
              aria-label="Fechar aviso"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ContextoAviso.Provider>
  );
}

export function useAviso(): ValorAviso {
  const contexto = useContext(ContextoAviso);
  if (!contexto) throw new Error('useAviso deve ser usado dentro de ProvedorAviso.');
  return contexto;
}
