import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

import {
  AUTH_INTENT_COOKIE,
  AUTH_INTENT_RECOVERY,
  RESET_PASSWORD_PATH,
  safeNextPath,
} from '@/lib/auth-links';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const RECOVERY_TYPES = new Set<EmailOtpType>(['recovery', 'invite']);

/**
 * Troca o `code` (PKCE) ou o `token_hash` do e-mail por uma sessão.
 *
 * Sem esta rota o link de confirmação/recuperação do Supabase morria no
 * middleware (que apagava a query string) e o motorista nunca conseguia
 * confirmar a conta nem definir uma nova senha.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = (searchParams.get('type') ?? '') as EmailOtpType;
  const nextParam = searchParams.get('next');
  const providerError =
    searchParams.get('error_description') ?? searchParams.get('error');
  // Links antigos de recuperação usavam `?next=/redefinir-senha`. O
  // safeNextPath bloqueia essa rota de propósito (evita loop), então a
  // intenção de recuperação precisa ser detectada antes.
  const intentCookie = request.cookies.get(AUTH_INTENT_COOKIE)?.value;
  const isRecovery =
    RECOVERY_TYPES.has(type) ||
    nextParam === RESET_PASSWORD_PATH ||
    intentCookie === AUTH_INTENT_RECOVERY;
  const next = safeNextPath(nextParam);

  const failure = (reason: string) => {
    const redirect = NextResponse.redirect(
      new URL(`/entrar?erro=${reason}`, origin),
    );
    redirect.cookies.delete(AUTH_INTENT_COOKIE);
    return redirect;
  };

  const success = (destination: string) => {
    const redirect = NextResponse.redirect(new URL(destination, origin));
    redirect.cookies.delete(AUTH_INTENT_COOKIE);
    return redirect;
  };

  if (providerError) {
    return failure('link-expirado');
  }

  const supabase = createClient();

  if (!supabase) {
    return failure('config');
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return failure('link-expirado');
    }

    return success(isRecovery ? RESET_PASSWORD_PATH : next);
  }

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type || 'email',
    });

    if (error) {
      return failure('link-expirado');
    }

    return success(isRecovery ? RESET_PASSWORD_PATH : next);
  }

  return failure('link-invalido');
}
