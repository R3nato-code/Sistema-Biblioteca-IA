/**
 * Utilitários de data e hora.
 * Toda exibição respeita o fuso America/Sao_Paulo, conforme requisitos.md (seção 2.1).
 */
import { differenceInCalendarDays, isValid } from 'date-fns';

export const FUSO_BIBLIOTECA = 'America/Sao_Paulo';

function partesNoFuso(data: Date, opcoes: Intl.DateTimeFormatOptions) {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_BIBLIOTECA,
    ...opcoes,
  }).formatToParts(data);
  const mapa: Record<string, string> = {};
  for (const parte of partes) mapa[parte.type] = parte.value;
  return mapa;
}

function converter(valor: string | Date | null | undefined): Date | null {
  if (!valor) return null;
  if (valor instanceof Date) return isValid(valor) ? valor : null;
  // Datas puras (YYYY-MM-DD) não devem sofrer deslocamento de fuso.
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return new Date(ano, mes - 1, dia, 12, 0, 0);
  }
  const data = new Date(valor);
  return isValid(data) ? data : null;
}

export function formatarData(valor: string | Date | null | undefined): string {
  if (!valor) return '—';
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split('-');
    return `${dia}/${mes}/${ano}`;
  }
  const data = converter(valor);
  if (!data) return '—';
  const p = partesNoFuso(data, { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${p.day}/${p.month}/${p.year}`;
}

export function formatarDataHora(valor: string | Date | null | undefined): string {
  const data = converter(valor);
  if (!data) return '—';
  const p = partesNoFuso(data, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`;
}

export function formatarDataLonga(valor: string | Date | null | undefined): string {
  if (!valor) return '—';
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return new Date(ano, mes - 1, dia, 12).toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }
  const data = converter(valor);
  if (!data) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_BIBLIOTECA,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(data);
}

/** Retorna a data de hoje (America/Sao_Paulo) no formato YYYY-MM-DD. */
export function hojeEmSaoPaulo(): string {
  const p = partesNoFuso(new Date(), { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${p.year}-${p.month}-${p.day}`;
}

export function diasAte(valor: string | Date | null | undefined): number | null {
  const data = converter(valor);
  if (!data) return null;
  const [ano, mes, dia] = hojeEmSaoPaulo().split('-').map(Number);
  return differenceInCalendarDays(data, new Date(ano, mes - 1, dia, 12));
}

/** Texto amigável sobre o prazo de devolução. */
export function descreverPrazo(devolverAte: string | null | undefined): {
  texto: string;
  tom: 'neutro' | 'atencao' | 'perigo';
} {
  const dias = diasAte(devolverAte);
  if (dias === null) return { texto: 'Sem prazo definido', tom: 'neutro' };
  if (dias < 0) {
    const atraso = Math.abs(dias);
    return {
      texto: `Atrasado há ${atraso} ${atraso === 1 ? 'dia' : 'dias'}`,
      tom: 'perigo',
    };
  }
  if (dias === 0) return { texto: 'Vence hoje', tom: 'atencao' };
  if (dias === 1) return { texto: 'Vence amanhã', tom: 'atencao' };
  return { texto: `Faltam ${dias} dias`, tom: 'neutro' };
}

export function descreverRetirada(retirarAte: string | null | undefined): string {
  const dias = diasAte(retirarAte);
  if (dias === null) return 'Sem prazo definido';
  if (dias < 0) return 'Prazo de retirada encerrado';
  if (dias === 0) return 'Último dia para retirada';
  if (dias === 1) return 'Retirada até amanhã';
  return `Retirada em até ${dias} dias`;
}
