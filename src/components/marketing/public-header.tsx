import Link from 'next/link';
import { CarTaxiFront, LogIn } from 'lucide-react';

import { ThemeToggle } from '@/components/theme-toggle';
import { BRAND } from '@/lib/brand';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur">
      <div className="container flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`${BRAND.name} — início`}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <CarTaxiFront className="size-5" aria-hidden="true" />
          </span>
          <span className="truncate text-base font-extrabold tracking-tight sm:text-lg">
            <span className="text-primary dark:text-foreground">
              {BRAND.shortName}
            </span>
            <span className="text-accent">ComLucro</span>
          </span>
        </Link>

        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-1 md:flex"
        >
          <Link
            href="/#recursos"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            Recursos
          </Link>
          <Link
            href="/precos"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            Preços
          </Link>
          <Link
            href="/#faq"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            Dúvidas
          </Link>
        </nav>

        <div className="flex items-center gap-1.5">
          <ThemeToggle className="text-foreground hover:bg-secondary" />
          <Link
            href="/entrar"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'hidden text-foreground sm:inline-flex',
            )}
          >
            Entrar
          </Link>
          <Link
            href="/entrar"
            className={buttonVariants({ variant: 'accent', size: 'sm' })}
          >
            <LogIn aria-hidden="true" />
            Começar grátis
          </Link>
        </div>
      </div>
    </header>
  );
}
