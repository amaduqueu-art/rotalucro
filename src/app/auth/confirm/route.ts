import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

import { RESET_PASSWORD_PATH, safeNextPath } from '@/lib/auth-links';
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
  // Links antigos de recuperação usavam `?next=/redefinir-senha`. O
  // safeNextPath bloqueia essa rota de propósito (evita loop), então a
  // intenção de recuperação precisa ser detectada antes.
  const isRecovery = RECOVERY_TYPES.has(type) || nextParam === RESET_PASSWORD_PATH;
  const next = safeNextPath(nextParam);

  const failure = (reason: string) =>
    NextResponse.redirect(new URL(`/entrar?erro=${reason}`, origin));

  const supabase = createClient();

  if (!supabase) {
    return failure('config');
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return failure('link-expirado');
    }

    return NextResponse.redirect(
      new URL(isRecovery ? RESET_PASSWORD_PATH : next, origin),
    );
  }

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type || 'email',
    });

    if (error) {
      return failure('link-expirado');
    }

    return NextResponse.redirect(
      new URL(RECOVERY_TYPES.has(type) ? RESET_PASSWORD_PATH : next, origin),
    );
  }

  return failure('link-invalido');
}
