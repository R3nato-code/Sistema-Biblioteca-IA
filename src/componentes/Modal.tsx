import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  aberto: boolean;
  titulo: string;
  descricao?: string;
  onFechar: () => void;
  children: ReactNode;
  rodape?: ReactNode;
  largura?: 'normal' | 'larga';
}

export function Modal({ aberto, titulo, descricao, onFechar, children, rodape, largura = 'normal' }: Props) {
  const idTitulo = useId();

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onFechar();
    };
    document.addEventListener('keydown', aoTeclar);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [aberto, onFechar]);

  if (!aberto) return null;

  return createPortal(
    <div
      className="modal-fundo"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div
        className={`modal ${largura === 'larga' ? 'modal-larga' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
      >
        <div className="modal-cabecalho">
          <div>
            <h2 id={idTitulo}>{titulo}</h2>
            {descricao && <p className="modal-descricao">{descricao}</p>}
          </div>
          <button type="button" className="icone-botao" onClick={onFechar} aria-label="Fechar janela">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="modal-corpo">{children}</div>
        {rodape && <div className="modal-rodape">{rodape}</div>}
      </div>
    </div>,
    document.body,
  );
}
