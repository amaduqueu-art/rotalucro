import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import { CONFIRM_EMAIL_PATH, RESET_PASSWORD_PATH } from '@/lib/auth-links';
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  isSupabaseConfigured,
} from '@/lib/supabase/env';

/** Rotas abertas (landing, preços, legal, login e recuperação de senha). */
const PUBLIC_EXACT = new Set([
  '/',
  '/precos',
  '/termos',
  '/privacidade',
  '/entrar',
  RESET_PASSWORD_PATH,
]);

/** Prefixos públicos (webhooks e rotas de autenticação). */
const PUBLIC_PREFIXES = ['/api/billing/webhook', '/auth/'];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;

  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Parâmetros que chegam nos links de confirmação/recuperação do Supabase. */
const AUTH_PARAM_KEYS = ['code', 'token_hash', 'error', 'error_description'] as const;

/**
 * Extrai os parâmetros de autenticação de uma URL.
 *
 * Existe porque o Supabase pode substituir o `redirect_to` do e-mail pela
 * Site URL do projeto: o `?code=...` então cai na raiz (ou em outra rota
 * protegida) em vez de `/auth/confirm`. Antes, o middleware apagava a query
 * string ao redirecionar para o login e o link morria.
 */
function authLinkQuery(url: URL): string | null {
  const params = new URLSearchParams();

  for (const key of AUTH_PARAM_KEYS) {
    const value = url.searchParams.get(key);
    if (value) params.set(key, value);
  }

  return Array.from(params).length > 0 ? params.toString() : null;
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  // Sem variáveis de ambiente a página exibe um aviso de configuração;
  // não faz sentido redirecionar para o login antes disso.
  if (!isSupabaseConfigured()) {
    return response;
  }

  const isAuthRoute = pathname.startsWith('/auth/');
  const isResetPage = pathname === RESET_PASSWORD_PATH;
  const authQuery = authLinkQuery(request.nextUrl);

  // Link do e-mail chegou em qualquer rota (inclusive na Site URL): encaminha
  // para /auth/confirm preservando o código/token.
  if (!isAuthRoute && !isResetPage && authQuery) {
    const url = request.nextUrl.clone();
    url.pathname = CONFIRM_EMAIL_PATH;
    url.search = `?${authQuery}`;
    return NextResponse.redirect(url);
  }

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Renova a sessão (access token), se necessário.
  // Falha de rede/API conta como "sem sessão": redireciona para o login.
  let user = null;

  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    user = null;
  }

  const isApiPath = pathname.startsWith('/api/');
  const publicPath = isPublicPath(pathname);

  if (!user && !publicPath) {
    if (isApiPath) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const url = request.nextUrl.clone();
    url.pathname = '/entrar';
    return NextResponse.redirect(url);
  }

  // Quem já entrou não precisa ver o formulário de login — mas continua
  // podendo abrir /redefinir-senha para trocar a senha.
  if (user && pathname === '/entrar') {
    const url = request.nextUrl.clone();
    url.pathname = '/painel';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Roda em todas as rotas, exceto arquivos estáticos do Next.
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest).*)',
  ],
};
