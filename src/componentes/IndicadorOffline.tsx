import { WifiOff } from 'lucide-react';
import { usePwa } from '@/contextos/PwaContexto';

export function IndicadorOffline() {
  const { online } = usePwa();

  if (online) return null;

  return (
    <div className="faixa-offline" role="status" aria-live="polite">
      <WifiOff size={16} aria-hidden="true" />
      <span>
        Sem conexão. Você está vendo a versão salva do aplicativo; algumas ações podem falhar
        até a internet voltar.
      </span>
    </div>
  );
}
