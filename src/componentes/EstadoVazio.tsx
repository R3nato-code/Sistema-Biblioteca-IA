import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface Props {
  titulo: string;
  descricao?: string;
  icone?: ReactNode;
  acao?: ReactNode;
}

export function EstadoVazio({ titulo, descricao, icone, acao }: Props) {
  return (
    <div className="estado-vazio">
      <div className="estado-vazio-icone" aria-hidden="true">
        {icone ?? <Inbox size={26} />}
      </div>
      <h3>{titulo}</h3>
      {descricao && <p>{descricao}</p>}
      {acao && <div className="estado-vazio-acao">{acao}</div>}
    </div>
  );
}
