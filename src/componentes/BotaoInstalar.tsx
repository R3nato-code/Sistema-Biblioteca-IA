import { Download, Smartphone } from 'lucide-react';
import { usePwa } from '@/contextos/PwaContexto';

type Variante = 'icone' | 'menu' | 'link' | 'botao';

interface Props {
  variante?: Variante;
  aoClicar?: () => void;
}

/**
 * Exibe a ação de instalação apenas quando o aplicativo é instalável.
 * No iOS, abre as instruções de "Adicionar à Tela de Início".
 */
export function BotaoInstalar({ variante = 'botao', aoClicar }: Props) {
  const { podeInstalar, instalar } = usePwa();

  if (!podeInstalar) return null;

  const acionar = () => {
    aoClicar?.();
    void instalar();
  };

  if (variante === 'icone') {
    return (
      <button
        type="button"
        className="icone-botao instalar-topo"
        onClick={acionar}
        aria-label="Instalar aplicativo"
        title="Instalar aplicativo"
      >
        <Download size={20} aria-hidden="true" />
      </button>
    );
  }

  if (variante === 'menu') {
    return (
      <button type="button" className="nav-mobile-instalar" onClick={acionar}>
        <Download size={17} aria-hidden="true" /> Instalar aplicativo
      </button>
    );
  }

  if (variante === 'link') {
    return (
      <button type="button" className="botao-instalar-link" onClick={acionar}>
        <Smartphone size={16} aria-hidden="true" /> Instalar aplicativo
      </button>
    );
  }

  return (
    <button type="button" className="btn btn-secundario btn-pequeno" onClick={acionar}>
      <Download size={16} aria-hidden="true" /> Instalar aplicativo
    </button>
  );
}
