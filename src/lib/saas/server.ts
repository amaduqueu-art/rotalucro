import type { SupabaseClient, User } from '@supabase/supabase-js';

import type { Database, Profile, Subscription } from '@/lib/supabase/types';

import { getAdminEmails } from './admin';
import { computeEntitlements, currentMonthStart, type Entitlements } from './entitlements';

type TypedSupabase = SupabaseClient<Database>;

/**
 * Lê perfil, assinatura e uso do mês para calcular os direitos do usuário.
 *
 * Tolerante à ausência da migração 3.0: se as tabelas ainda não existirem,
 * retorna `schemaReady: false` e o app segue funcionando no modo legado.
 */
export async function getEntitlementsForUser(
  supabase: TypedSupabase,
  user: User,
): Promise<Entitlements> {
  const adminEmails = getAdminEmails();
  const email = user.email ?? '';

  const [profileResult, subscriptionResult, ridesResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('rides')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', currentMonthStart().toISOString()),
  ]);

  const schemaReady = !profileResult.error && !subscriptionResult.error;

  return computeEntitlements({
    userId: user.id,
    email,
    profile: (profileResult.data as Profile | null) ?? null,
    subscription: (subscriptionResult.data as Subscription | null) ?? null,
    ridesThisMonth: ridesResult.count ?? 0,
    adminEmails,
    schemaReady,
  });
}
