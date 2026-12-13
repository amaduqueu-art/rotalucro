import type { Metadata } from 'next';
import { CarTaxiFront } from 'lucide-react';

import { ConfigNotice } from '@/components/config-notice';
import { ResetPasswordForm } from '@/components/reset-password-form';
import { ThemeToggle } from '@/components/theme-toggle';
import { BRAND } from '@/lib/brand';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Redefinir senha',
};

export const dynamic = 'force-dynamic';

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function RedefinirSenhaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const supabase = createClient();

  let hasSession = false;

  if (supabase) {
    try {
      const { data } = await supabase.auth.getUser();
      hasSession = Boolean(data.user);
    } catch {
      hasSession = false;
    }
  }

  const linkError =
    first(searchParams.error_description) ??
    (first(searchParams.error)
      ? 'O Supabase recusou este link. Ele pode ter expirado ou já ter sido usado.'
      : null);

  return (
    <div className="container relative flex flex-1 flex-col items-center justify-center py-10">
      <div className="absolute right-4 top-4">
        <ThemeToggle className="text-foreground hover:bg-secondary" />
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-raised">
            <CarTaxiFront className="size-7" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight">
            <span className="text-primary dark:text-foreground">
              {BRAND.shortName}
            </span>
            <span className="text-accent">ComLucro</span>
          </h1>
          <p className="text-balance text-sm leading-relaxed text-muted-foreground">
            Recuperação de acesso: defina uma nova senha para voltar ao volante.
          </p>
        </div>

        <ConfigNotice />
        <ResetPasswordForm
          code={first(searchParams.code)}
          hasSession={hasSession}
          linkError={linkError}
        />

        <p className="text-center text-xs text-muted-foreground">
          O link de recuperação é pessoal e de uso único. Não compartilhe.
        </p>
      </div>
    </div>
  );
}
