import { BRAND } from '@/lib/brand';

/**
 * O dono do SaaS é sempre administrador, mesmo antes de rodar a migração ou
 * preencher ADMIN_EMAILS. A variável de ambiente permite adicionar sócios.
 */
const FALLBACK_ADMIN_EMAILS = [BRAND.ownerEmail];

export function getAdminEmails(): string[] {
  const fromEnv = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  return [...new Set([...FALLBACK_ADMIN_EMAILS, ...fromEnv])];
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
