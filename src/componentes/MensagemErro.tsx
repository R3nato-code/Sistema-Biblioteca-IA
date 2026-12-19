import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  mensagem: string;
  aoTentarNovamente?: () => void;
  titulo?: string;
}

export function MensagemErro({ mensagem, aoTentarNovamente, titulo = 'Não foi possível carregar' }: Props) {
  return (
    <div className="alerta alerta-erro" role="alert">
      <AlertTriangle size={20} aria-hidden="true" />
      <div className="alerta-corpo">
        <strong>{titulo}</strong>
        <p>{mensagem}</p>
        {aoTentarNovamente && (
          <button type="button" className="btn btn-secundario btn-pequeno" onClick={aoTentarNovamente}>
            <RefreshCw size={15} aria-hidden="true" />
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  );
}
