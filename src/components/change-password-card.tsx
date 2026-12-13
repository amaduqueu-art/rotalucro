import { KeyRound } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';

/**
 * Atalho para trocar a senha com a sessão já autenticada.
 *
 * Funciona mesmo quando o e-mail de recuperação está indisponível (limite de
 * envio, link expirado ou URL do Supabase mal configurada).
 */
export function ChangePasswordCard() {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-card">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <KeyRound className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-base font-extrabold">Senha de acesso</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Você já está autenticado. Defina uma nova senha agora, sem depender
            do e-mail de recuperação.
          </p>
        </div>
      </div>

      <Link
        href="/redefinir-senha"
        className={buttonVariants({
          variant: 'outline',
          className: 'mt-4 w-full sm:w-auto',
        })}
      >
        Alterar senha
      </Link>
    </section>
  );
}
