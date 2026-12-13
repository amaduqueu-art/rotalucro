/**
 * Rotas e URLs do fluxo de autenticação.
 *
 * O Supabase usa o fluxo PKCE no navegador (`@supabase/ssr`): os links de
 * confirmação e de recuperação chegam com `?code=...` e precisam ser trocados
 * por uma sessão.
 *
 * - Confirmação de e-mail: passa por `/auth/confirm`, que troca o código no
 *   servidor e redireciona para o destino seguro.
 * - Recuperação de senha: vai direto para `/redefinir-senha`. O Supabase pode
 *   descartar a query string do `redirect_to`; apontando para a própria página
 *   de redefinição, o destino não depende de `?next=...`.
 */

export const RESET_PASSWORD_PATH = '/redefinir-senha';
export const CONFIRM_EMAIL_PATH = '/auth/confirm';
export const AFTER_LOGIN_PATH = '/painel';

/** Cookie que guarda a intenção do link (recuperação de senha). */
export const AUTH_INTENT_COOKIE = 'rotalucro_auth_intent';
export const AUTH_INTENT_RECOVERY = 'recovery';

/** Destino do link de confirmação de e-mail (cadastro). */
export const CONFIRM_EMAIL_ROUTE = `${CONFIRM_EMAIL_PATH}?next=${encodeURIComponent(
  AFTER_LOGIN_PATH,
)}`;

/** Destino do link de recuperação de senha. */
export const RESET_PASSWORD_ROUTE = RESET_PASSWORD_PATH;

export function currentOrigin(fallback = ''): string {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }

  return fallback;
}

export function buildConfirmEmailUrl(origin: string, next = AFTER_LOGIN_PATH): string {
  const safeNext = safeNextPath(next);
  return `${origin}${CONFIRM_EMAIL_PATH}?next=${encodeURIComponent(safeNext)}`;
}

export function buildResetPasswordUrl(origin: string): string {
  // Direto para a página de redefinição: o Supabase pode remover a query
  // string do redirect_to, então não dá para depender de `?next=...`.
  return `${origin}${RESET_PASSWORD_PATH}`;
}

/**
 * Marca no navegador que o próximo link do e-mail é de recuperação de senha.
 *
 * Sem isso, quando o Supabase substitui o `redirect_to` pela Site URL, o
 * `?code=...` chega sem `type` e o app não teria como saber que deveria abrir
 * a tela de nova senha em vez do painel.
 */
export function markRecoveryIntent(): void {
  if (typeof document === 'undefined') return;

  document.cookie = `${AUTH_INTENT_COOKIE}=${AUTH_INTENT_RECOVERY}; path=/; max-age=3600; SameSite=Lax`;
}

export function clearRecoveryIntent(): void {
  if (typeof document === 'undefined') return;

  document.cookie = `${AUTH_INTENT_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

/**
 * Aceita apenas caminhos internos. Evita open redirect e devolve o painel
 * quando o parâmetro `next` é suspeito (URL externa, `/auth/...`, login etc.).
 */
export function safeNextPath(
  value: string | null | undefined,
  fallback = AFTER_LOGIN_PATH,
): string {
  if (!value) return fallback;
  if (!value.startsWith('/')) return fallback;
  if (value.startsWith('//')) return fallback;

  const blocked = [CONFIRM_EMAIL_PATH, RESET_PASSWORD_PATH, '/entrar', '/api/'];

  if (blocked.some((path) => value === path || value.startsWith(`${path}/`))) {
    return fallback;
  }

  return value;
}
