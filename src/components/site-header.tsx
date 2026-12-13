import Link from 'next/link';
import { CarTaxiFront, Crown, Settings, ShieldCheck } from 'lucide-react';

import { LogoutButton } from '@/components/logout-button';
import { ThemeToggle } from '@/components/theme-toggle';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

interface SiteHeaderProps {
  email: string;
  planLabel: string;
  isPro: boolean;
  isAdmin: boolean;
}

export function SiteHeader({
  email,
  planLabel,
  isPro,
  isAdmin,
}: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-primary text-primary-foreground shadow-raised">
      <div className="container flex h-16 items-center justify-between gap-2">
        <Link
          href="/painel"
          className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`${BRAND.name} — painel`}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent">
            <CarTaxiFront className="size-5" aria-hidden="true" />
          </span>
          <span className="truncate text-base font-extrabold tracking-tight sm:text-lg">
            {BRAND.shortName}
            <span className="text-accent-bright">ComLucro</span>
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <span
            className="hidden max-w-[160px] truncate text-sm text-primary-foreground/80 xl:inline"
            title={email}
          >
            {email}
          </span>

          <Link
            href="/assinatura"
            title={`Plano: ${planLabel}`}
            className={cn(
              'flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isPro ? 'text-accent-bright' : 'text-primary-foreground',
            )}
          >
            <Crown className="size-5" aria-hidden="true" />
            <span className="hidden xl:inline">{planLabel}</span>
          </Link>

          {isAdmin ? (
            <Link
              href="/admin"
              title="Painel do administrador"
              aria-label="Painel do administrador"
              className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary-foreground hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ShieldCheck className="size-5" aria-hidden="true" />
              <span className="hidden xl:inline">Admin</span>
            </Link>
          ) : null}

          <Link
            href="/configuracoes"
            title="Configurações (chave PIX)"
            aria-label="Configurações (chave PIX)"
            className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary-foreground hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Settings className="size-5" aria-hidden="true" />
            <span className="hidden xl:inline">Configurações</span>
          </Link>

          <ThemeToggle className="text-primary-foreground hover:bg-white/10" />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
