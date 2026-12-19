import Holidays from 'npm:date-holidays@3';
import {
  authenticateRequest,
  createServiceClient,
  isServiceRequest,
} from '../_shared/auth.ts';
import { handleOptions, jsonResponse, methodNotAllowed } from '../_shared/cors.ts';

interface Holiday {
  date: string | Date;
  name: string;
  type: string;
}

interface HolidaysInstance {
  getHolidays(year: number): Holiday[];
}

const HolidaysCtor = (
  (Holidays as unknown as { default?: unknown }).default ?? Holidays
) as new (...args: string[]) => HolidaysInstance;

interface FeriadoPayload {
  data: string;
  nome: string;
  abrangencia: 'nacional' | 'estadual';
  uf: string | null;
  municipio: string | null;
}

const FUNCOES_GESTAO = new Set(['gestor', 'administrador_principal']);

function formatarData(valor: string | Date): string {
  if (valor instanceof Date) {
    const ano = valor.getFullYear();
    const mes = String(valor.getMonth() + 1).padStart(2, '0');
    const dia = String(valor.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }
  return String(valor).slice(0, 10);
}

function feriadosPublicosDoAno(ano: number): FeriadoPayload[] {
  const vistos = new Set<string>();
  const resultado: FeriadoPayload[] = [];

  const adicionar = (
    feriados: Holiday[],
    abrangencia: 'nacional' | 'estadual',
    uf: string | null,
  ) => {
    for (const feriado of feriados) {
      if (String(feriado?.type ?? '').toLowerCase() !== 'public') continue;

      const data = formatarData(feriado.date);
      const nome = String(feriado.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number(data.slice(0, 4)) !== ano || !nome) {
        continue;
      }

      const chave = `${data}|${nome.toLowerCase()}|${abrangencia}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave);

      resultado.push({
        data,
        nome,
        abrangencia,
        uf,
        municipio: null,
      });
    }
  };

  // Feriados nacionais.
  adicionar(new HolidaysCtor('BR').getHolidays(ano), 'nacional', null);

  // Feriados estaduais do Paraná. A base date-holidays não possui o município
  // de Ponta Grossa; feriados municipais/excepcionais são cadastrados manualmente.
  const estaduais = new HolidaysCtor('BR', 'PR')
    .getHolidays(ano)
    .filter((feriado) => {
      const data = formatarData(feriado.date);
      const nome = String(feriado.name ?? '').replace(/\s+/g, ' ').trim();
      return !vistos.has(`${data}|${nome.toLowerCase()}|nacional`);
    });
  adicionar(estaduais, 'estadual', 'PR');

  resultado.sort((a, b) => a.data.localeCompare(b.data) || a.nome.localeCompare(b.nome));
  return resultado;
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return methodNotAllowed();

  const service = createServiceClient();

  try {
    if (!isServiceRequest(req)) {
      const auth = await authenticateRequest(req);
      if (!auth) {
        return jsonResponse({ erro: 'Não autorizado.' }, 401);
      }

      const { data: perfil, error: perfilError } = await service
        .from('perfis')
        .select('funcao')
        .eq('id', auth.user.id)
        .maybeSingle();

      if (perfilError || !perfil || !FUNCOES_GESTAO.has(String(perfil.funcao))) {
        return jsonResponse(
          { erro: 'Apenas gestores ou administradores podem sincronizar feriados.' },
          403,
        );
      }
    }

    let anos: number[] | null = null;
    const texto = await req.text();
    if (texto.trim() !== '') {
      let corpo: { anos?: unknown };
      try {
        corpo = JSON.parse(texto);
      } catch {
        return jsonResponse({ erro: 'Corpo JSON inválido.' }, 400);
      }

      if (corpo?.anos !== undefined) {
        if (
          !Array.isArray(corpo.anos) ||
          corpo.anos.length < 1 ||
          corpo.anos.length > 5 ||
          corpo.anos.some((ano) =>
            typeof ano !== 'number' || !Number.isInteger(ano) || ano < 2000 || ano > 2100
          )
        ) {
          return jsonResponse(
            { erro: 'Informe "anos" como uma lista de 1 a 5 anos inteiros entre 2000 e 2100.' },
            400,
          );
        }
        anos = [...new Set(corpo.anos as number[])].sort((a, b) => a - b);
      }
    }

    if (!anos) {
      const anoAtual = Number(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Sao_Paulo',
          year: 'numeric',
        }).format(new Date()),
      );
      anos = [anoAtual, anoAtual + 1];
    }

    const feriados: FeriadoPayload[] = [];
    for (const ano of anos) {
      feriados.push(...feriadosPublicosDoAno(ano));
    }

    const { data: inseridos, error: rpcError } = await service.rpc('sincronizar_feriados', {
      p_feriados: feriados,
      p_anos: anos,
    });

    if (rpcError) {
      console.error('Erro ao sincronizar feriados:', rpcError.message);
      return jsonResponse({ erro: rpcError.message || 'Não foi possível sincronizar feriados.' }, 500);
    }

    return jsonResponse({
      anos,
      total_recebidos: feriados.length,
      total_inseridos: Number(inseridos ?? 0),
      fonte: 'date-holidays',
      observacao:
        'Feriados nacionais e estaduais do Paraná. Fechamentos municipais/excepcionais são cadastrados manualmente.',
    });
  } catch (error) {
    console.error('Erro inesperado em atualizar-feriados:', error);
    return jsonResponse({ erro: 'Erro interno ao sincronizar feriados.' }, 500);
  }
});
