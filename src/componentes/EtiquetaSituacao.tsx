import type { SituacaoEmprestimo } from '@/tipos';
import { SITUACOES } from '@/tipos';

const CLASSES: Record<SituacaoEmprestimo, string> = {
  aguardando_retirada: 'badge badge-ambar',
  emprestado: 'badge badge-verde',
  atrasado: 'badge badge-vermelho',
  devolvido: 'badge badge-neutro',
  cancelado: 'badge badge-neutro',
};

export function EtiquetaSituacao({ situacao }: { situacao: SituacaoEmprestimo }) {
  return <span className={CLASSES[situacao] ?? 'badge badge-neutro'}>{SITUACOES[situacao] ?? situacao}</span>;
}
