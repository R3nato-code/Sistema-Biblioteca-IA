import {
  createClient,
  type SupabaseClient,
  type User,
} from 'npm:@supabase/supabase-js@2';

function firstEnv(...names: string[]): string | undefined {
  for (const name of names) {
    const value = Deno.env.get(name);
    if (value && value.trim() !== '') return value.trim();
  }
  return undefined;
}

export function getSupabaseUrl(): string {
  const url = firstEnv('SUPABASE_URL', 'PROJECT_URL');
  if (!url) throw new Error('SUPABASE_URL não configurada.');
  return url.replace(/\/+$/, '');
}

export function getServiceKeyOrNull(): string | null {
  return firstEnv(
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SECRET_KEY',
    'SB_SECRET_KEY',
  ) ?? null;
}

export function getServiceKey(): string {
  const key = getServiceKeyOrNull();
  if (!key) {
    throw new Error(
      'Chave de serviço não configurada (SUPABASE_SERVICE_ROLE_KEY ou SUPABASE_SECRET_KEY).',
    );
  }
  return key;
}

export function getAnonKey(): string {
  return firstEnv(
    'SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'SB_PUBLISHABLE_KEY',
  ) ?? getServiceKey();
}

export function createServiceClient(): SupabaseClient {
  return createClient(getSupabaseUrl(), getServiceKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function createUserClient(accessToken: string): SupabaseClient {
  return createClient(getSupabaseUrl(), getAnonKey(), {
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') ?? req.headers.get('Authorization');
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token ? token : null;
}

export interface AuthenticatedRequest {
  user: User;
  token: string;
  accessToken: string;
  client: SupabaseClient;
}

export async function authenticateRequest(req: Request): Promise<AuthenticatedRequest | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  const client = createUserClient(token);
  // Valida o JWT junto ao GoTrue; getUser(token) confirma que a sessão/usuário é válido.
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) return null;

  return { user: data.user, token, accessToken: token, client };
}

/** Comparação em tempo constante para segredos compartilhados. */
export function secureCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  // Compara o hash para não vazar o comprimento do segredo pelo tempo.
  let diff = left.length ^ right.length;
  const max = Math.max(left.length, right.length);
  for (let i = 0; i < max; i += 1) {
    const l = left[i % left.length] ?? 0;
    const r = right[i % right.length] ?? 0;
    diff |= l ^ r;
  }
  return diff === 0;
}

/**
 * Requisição de servidor: secret key na apikey/Authorization ou CRON_SECRET no x-cron-secret.
 */
export function isServiceRequest(req: Request): boolean {
  const serviceKey = getServiceKeyOrNull();
  if (serviceKey) {
    const apikey = req.headers.get('apikey') ?? '';
    const bearer = extractBearerToken(req) ?? '';
    if (secureCompare(apikey, serviceKey) || secureCompare(bearer, serviceKey)) {
      return true;
    }
  }

  const cronSecret = firstEnv('CRON_SECRET');
  if (cronSecret) {
    const headerCron = req.headers.get('x-cron-secret') ?? '';
    if (secureCompare(headerCron, cronSecret)) return true;
  }

  return false;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
