'use client';

import { CalendarClock, Crown, Sparkles, TriangleAlert } from 'lucide-react';
import Link from 'next/link';

import { useEntitlements } from '@/components/entitlements-provider';
import { FREE_RIDE_LIMIT } from '@/lib/saas/plans';
import { daysUntil } from '@/lib/saas/entitlements';
import { cn } from '@/lib/utils';

/**
 * Faixa de status do plano dentro do app. Some para quem já é Pro por
 * assinatura/cortesia; destaca teste acabando e limite do plano gratuito.
 */
export function PlanBanner() {
  const { entitlements } = useEntitlements();

  if (entitlements.isAdmin) return null;

  if (entitlements.isPro) {
    if (entitlements.source !== 'trial') return null;

    const days = daysUntil(entitlements.trialEndsAt) ?? 0;

    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
        <p className="flex items-center gap-2 font-bold">
          <Sparkles className="size-4 text-accent" aria-hidden="true" />
          Teste Pro · {days === 0 ? 'último dia' : `${days} ${days === 1 ? 'dia' : 'dias'} restantes`}
        </p>
        <Link
          href="/assinatura"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-bold text-accent-foreground hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Crown className="size-4" aria-hidden="true" />
          Manter o Pro
        </Link>
      </div>
    );
  }

  const used = entitlements.ridesThisMonth;
  const remaining = entitlements.remainingRides ?? 0;
  const percent = Math.min(100, Math.round((used / FREE_RIDE_LIMIT) * 100));
  const critical = remaining <= 5;

  return (
    <div
      className={cn(
        'mb-5 rounded-2xl border px-4 py-3 text-sm',
        critical
          ? 'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100'
          : 'bg-card',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-bold">
            {critical ? (
              <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <CalendarClock className="size-4 shrink-0 text-accent" aria-hidden="true" />
            )}
            Plano gratuito · {used} de {FREE_RIDE_LIMIT} corridas neste mês
          </p>
          <p className="mt-1 text-xs opacity-80">
            {remaining > 0
              ? `Restam ${remaining} ${remaining === 1 ? 'corrida' : 'corridas'} até o limite.`
              : 'Limite atingido. Assine o Pro para continuar registrando.'}
          </p>
        </div>
        <Link
          href="/assinatura"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Crown className="size-4" aria-hidden="true" />
          Assinar Pro
        </Link>
      </div>

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-label="Corridas usadas no plano gratuito"
        aria-valuemin={0}
        aria-valuemax={FREE_RIDE_LIMIT}
        aria-valuenow={Math.min(used, FREE_RIDE_LIMIT)}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all',
            critical ? 'bg-amber-500' : 'bg-accent',
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
