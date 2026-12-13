import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { SUPABASE_URL } from './env';
import type { Database } from './types';

/**
 * Client com a service role key. NUNCA importe este arquivo em componente
 * client: a chave ignora RLS e só pode existir no servidor.
 *
 * Retorna null quando a variável não está configurada, para que as telas
 * mostrem uma instrução em vez de quebrar.
 */
export function createAdminClient(): SupabaseClient<Database> | null {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!SUPABASE_URL.startsWith('http') || !serviceRoleKey) {
    return null;
  }

  return createClient<Database>(SUPABASE_URL, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(
    SUPABASE_URL.startsWith('http') &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}
