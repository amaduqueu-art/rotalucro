import type { SupabaseClient, User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/types';

import { isAdminEmail } from './admin';
import { SERVICE_ROLE_MISSING_MESSAGE } from './errors';

type TypedSupabase = SupabaseClient<Database>;

export interface AuthSuccess {
  ok: true;
  supabase: TypedSupabase;
  user: User;
}

export interface AdminSuccess extends AuthSuccess {
  admin: TypedSupabase;
}

export interface AuthFailure {
  ok: false;
  response: NextResponse;
}

export function jsonError(
  message: string,
  status: number,
  extra: Record<string, unknown> = {},
): NextResponse {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/** Exige uma sessão válida (cookie do Supabase). */
export async function requireUser(): Promise<AuthSuccess | AuthFailure> {
  const supabase = createClient();

  if (!supabase) {
    return {
      ok: false,
      response: jsonError('Supabase não configurado.', 503, {
        code: 'SUPABASE_NOT_CONFIGURED',
      }),
    };
  }

  let user: User | null = null;

  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    user = null;
  }

  if (!user) {
    return {
      ok: false,
      response: jsonError('Não autenticado.', 401, { code: 'UNAUTHENTICATED' }),
    };
  }

  return { ok: true, supabase, user };
}

/** Exige sessão + papel de administrador (perfil ou ADMIN_EMAILS). */
export async function requireAdmin(): Promise<AdminSuccess | AuthFailure> {
  const auth = await requireUser();
  if (!auth.ok) return auth;

  const { data: profile } = await auth.supabase
    .from('profiles')
    .select('role')
    .eq('id', auth.user.id)
    .maybeSingle();

  const allowed =
    isAdminEmail(auth.user.email) || profile?.role === 'admin';

  if (!allowed) {
    return {
      ok: false,
      response: jsonError('Acesso restrito ao administrador.', 403, {
        code: 'FORBIDDEN',
      }),
    };
  }

  const admin = createAdminClient();

  if (!admin) {
    return {
      ok: false,
      response: jsonError(SERVICE_ROLE_MISSING_MESSAGE, 503, {
        code: 'SERVICE_ROLE_MISSING',
      }),
    };
  }

  return { ...auth, admin };
}
