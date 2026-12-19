import { createClient } from '@supabase/supabase-js';

/**
 * Cliente Supabase do navegador.
 * Utiliza SOMENTE a URL e a chave pública (anon/publishable) definidas em variáveis VITE_*.
 * Chaves administrativas (service_role) e a chave do Gemini nunca devem existir no cliente.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const chavePublica = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigurado = Boolean(url && chavePublica);

if (!supabaseConfigurado) {
  console.warn(
    'Supabase não configurado: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.',
  );
}

export const supabase = createClient(
  url || 'https://projeto-nao-configurado.supabase.co',
  chavePublica || 'chave-publica-nao-configurada',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  },
);
