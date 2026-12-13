import Link from 'next/link';
import { Check, Crown, Sparkles, Star } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';
import {
  annualSavingsPercent,
  formatPlanPrice,
  monthlyEquivalent,
  PLANS,
  PRO_FEATURES,
} from '@/lib/saas/plans';
import { cn } from '@/lib/utils';

const FREE_ITEMS = [
  '30 corridas por mês',
  'Painel de lucro e KM',
  'Abastecimento rateado',
  'Histórico completo',
  'PIX com QR Code',
];

export function PricingCards({ className }: { className?: string }) {
  const savings = annualSavingsPercent();
  const annualPerMonth = monthlyEquivalent(PLANS.pro_annual);

  return (
    <div className={cn('grid gap-5 lg:grid-cols-3', className)}>
      <article className="flex flex-col rounded-3xl border bg-card p-6 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold">Gratuito</h3>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Para começar
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Organize o caixa sem pagar nada.
        </p>
        <p className="mt-5 text-4xl font-extrabold tracking-tight">R$ 0</p>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          para sempre
        </p>

        <ul className="mt-6 flex-1 space-y-3 text-sm">
          {FREE_ITEMS.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <Link
          href="/entrar"
          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'mt-6')}
        >
          Criar conta grátis
        </Link>
      </article>

      <article className="relative flex flex-col rounded-3xl border-2 border-accent bg-card p-6 shadow-raised">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-accent-foreground">
          <Star className="mr-1 inline size-3" aria-hidden="true" />
          Mais popular
        </span>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold">Pro mensal</h3>
          <Crown className="size-5 text-accent" aria-hidden="true" />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Tudo liberado, cancele quando quiser.
        </p>
        <p className="mt-5 text-4xl font-extrabold tracking-tight">
          {formatPlanPrice(PLANS.pro_monthly.priceCents)}
        </p>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          por mês · sem fidelidade
        </p>

        <ul className="mt-6 flex-1 space-y-3 text-sm">
          {PRO_FEATURES.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <Link
          href="/entrar"
          className={cn(buttonVariants({ variant: 'accent', size: 'lg' }), 'mt-6')}
        >
          <Crown aria-hidden="true" />
          Começar teste de 7 dias
        </Link>
      </article>

      <article className="flex flex-col rounded-3xl border bg-card p-6 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold">Pro anual</h3>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
            -{savings}%
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Dois meses de economia para o ano inteiro.
        </p>
        <p className="mt-5 text-4xl font-extrabold tracking-tight">
          {formatPlanPrice(PLANS.pro_annual.priceCents)}
        </p>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          por ano
          {annualPerMonth
            ? ` · equivale a ${formatPlanPrice(annualPerMonth)}/mês`
            : ''}
        </p>

        <ul className="mt-6 flex-1 space-y-3 text-sm">
          <li className="flex items-start gap-2">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <span>Todos os recursos do Pro mensal</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>12 meses de acesso por um preço fixo</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Proteção contra reajustes no período</span>
          </li>
        </ul>

        <Link
          href="/entrar"
          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'mt-6')}
        >
          Escolher plano anual
        </Link>
      </article>
    </div>
  );
}
