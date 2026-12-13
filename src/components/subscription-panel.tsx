'use client';

import {
  AlertTriangle,
  CalendarClock,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { useEntitlements } from '@/components/entitlements-provider';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import type { BillingMode, ManualPixConfig } from '@/lib/saas/config';
import { daysUntil } from '@/lib/saas/entitlements';
import {
  annualSavingsPercent,
  formatPlanPrice,
  monthlyEquivalent,
  PAID_PLANS,
  PLANS,
  PRO_FEATURES,
  type PaidPlanId,
} from '@/lib/saas/plans';
import type {
  BillingPayment,
  Subscription,
} from '@/lib/supabase/types';
import { cn, getErrorMessage } from '@/lib/utils';

interface ManualCharge {
  paymentId: string;
  txid: string;
  planId: PaidPlanId;
  amountCents: number;
  copyPaste: string;
  whatsapp: string | null;
}

interface SubscriptionPanelProps {
  billingMode: BillingMode;
  manualPix: ManualPixConfig;
  initialSubscription: Subscription | null;
  initialPayments: BillingPayment[];
  initialStatus: string | null;
}

const STATUS_LABELS: Record<BillingPayment['status'], string> = {
  pending: 'Aguardando',
  approved: 'Aprovado',
  rejected: 'Recusado',
  refunded: 'Reembolsado',
  canceled: 'Cancelado',
};

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function formatDay(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(date);
}

export function SubscriptionPanel({
  billingMode,
  manualPix,
  initialSubscription,
  initialPayments,
  initialStatus,
}: SubscriptionPanelProps) {
  const router = useRouter();
  const { entitlements, refresh } = useEntitlements();
  const [subscription, setSubscription] = useState(initialSubscription);
  const [payments, setPayments] = useState(initialPayments);
  const [checkoutPlan, setCheckoutPlan] = useState<PaidPlanId | null>(null);
  const [manualPlan, setManualPlan] = useState<PaidPlanId | null>(null);
  const [manualCharge, setManualCharge] = useState<ManualCharge | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState(initialStatus);

  useEffect(() => setSubscription(initialSubscription), [initialSubscription]);
  useEffect(() => setPayments(initialPayments), [initialPayments]);

  const annualPerMonth = monthlyEquivalent(PLANS.pro_annual);
  const savings = annualSavingsPercent();
  const hasPaidSubscription =
    subscription?.plan_id !== 'manual' &&
    (subscription?.status === 'active' || subscription?.status === 'canceled');

  const isCurrentPlan = (planId: PaidPlanId) =>
    entitlements.source === 'subscription' &&
    subscription?.plan_id === planId &&
    subscription?.status !== 'expired';

  const statusBanner = useMemo(() => {
    if (status === 'success') {
      return {
        tone: 'success' as const,
        title: 'Pagamento recebido!',
        message:
          'O Mercado Pago confirmou o retorno. A liberação do Pro acontece pelo webhook em poucos segundos — atualize o status abaixo.',
      };
    }
    if (status === 'pending') {
      return {
        tone: 'pending' as const,
        title: 'Pagamento pendente',
        message:
          'Assim que o PIX ou o cartão for confirmado, o Pro é liberado automaticamente. Você pode atualizar o status.',
      };
    }
    if (status === 'failure') {
      return {
        tone: 'failure' as const,
        title: 'Pagamento não concluído',
        message:
          'Nada foi cobrado. Você pode tentar de novo ou usar o PIX manual abaixo.',
      };
    }
    return null;
  }, [status]);

  async function handleRefresh() {
    setRefreshing(true);

    try {
      await refresh();
      router.refresh();
      setStatus(null);
      toast.success('Status atualizado');
    } finally {
      setRefreshing(false);
    }
  }

  async function startCheckout(planId: PaidPlanId) {
    if (billingMode !== 'mercadopago') {
      toast.info('Checkout online indisponível', {
        description:
          'Use o PIX manual abaixo e envie o comprovante para liberar o Pro.',
      });
      document
        .getElementById('pix-manual')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    setCheckoutPlan(planId);

    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ planId }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { initPoint?: string; error?: string }
        | null;

      if (!response.ok || !payload?.initPoint) {
        throw new Error(payload?.error ?? 'Não foi possível abrir o checkout.');
      }

      window.location.assign(payload.initPoint);
    } catch (error) {
      toast.error('Checkout indisponível', {
        description: getErrorMessage(error, 'Tente novamente em instantes.'),
      });
      setCheckoutPlan(null);
    }
  }

  async function requestManual(planId: PaidPlanId) {
    setManualPlan(planId);

    try {
      const response = await fetch('/api/billing/manual-request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ planId }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (ManualCharge & { error?: string })
        | null;

      if (!response.ok || !payload?.copyPaste) {
        throw new Error(payload?.error ?? 'Não foi possível gerar o PIX.');
      }

      setManualCharge(payload);
      toast.success('PIX gerado', {
        description: 'Pague e envie o comprovante para o administrador.',
      });
    } catch (error) {
      toast.error('PIX manual indisponível', {
        description: getErrorMessage(error, 'Tente novamente em instantes.'),
      });
    } finally {
      setManualPlan(null);
    }
  }

  async function copyPix() {
    if (!manualCharge) return;

    try {
      await navigator.clipboard.writeText(manualCharge.copyPaste);
      toast.success('Código PIX copiado');
    } catch {
      toast.error('Não foi possível copiar', {
        description: 'Selecione o código e copie manualmente.',
      });
    }
  }

  async function handleCancel() {
    setCanceling(true);

    try {
      const response = await fetch('/api/billing/cancel', { method: 'POST' });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; accessUntil?: string | null }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? 'Não foi possível cancelar.');
      }

      toast.success('Renovação cancelada', {
        description: payload?.accessUntil
          ? `Seu Pro continua até ${formatDay(payload.accessUntil)}.`
          : 'Você mantém o acesso até o fim do período pago.',
      });
      setCancelOpen(false);
      setSubscription((previous) =>
        previous
          ? {
              ...previous,
              status: 'canceled',
              canceled_at: new Date().toISOString(),
            }
          : previous,
      );
      await handleRefresh();
    } catch (error) {
      toast.error('Não foi possível cancelar', {
        description: getErrorMessage(error, 'Tente novamente em instantes.'),
      });
    } finally {
      setCanceling(false);
    }
  }

  const manualWhatsAppLink = useMemo(() => {
    if (!manualCharge?.whatsapp) return null;
    const message = encodeURIComponent(
      `Olá! Paguei o Pro do RotaRenda via PIX. txid: ${manualCharge.txid}. Vou enviar o comprovante.`,
    );
    return `https://wa.me/${manualCharge.whatsapp}?text=${message}`;
  }, [manualCharge]);

  return (
    <div className="space-y-6">
      {statusBanner ? (
        <div
          role="status"
          className={cn(
            'flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 text-sm',
            statusBanner.tone === 'success' &&
              'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-100',
            statusBanner.tone === 'pending' &&
              'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100',
            statusBanner.tone === 'failure' &&
              'border-red-300 bg-red-50 text-red-950 dark:border-red-700/60 dark:bg-red-950/40 dark:text-red-100',
          )}
        >
          <div className="min-w-0">
            <p className="font-bold">{statusBanner.title}</p>
            <p className="mt-1 leading-relaxed">{statusBanner.message}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="shrink-0"
          >
            <RefreshCw className={cn(refreshing && 'animate-spin')} aria-hidden="true" />
            Atualizar
          </Button>
        </div>
      ) : null}

      <section className="rounded-2xl border bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'flex size-12 shrink-0 items-center justify-center rounded-xl',
                entitlements.isPro
                  ? 'bg-accent text-accent-foreground'
                  : 'bg-secondary text-primary dark:text-foreground',
              )}
            >
              {entitlements.isPro ? (
                <Crown className="size-6" aria-hidden="true" />
              ) : (
                <ShieldCheck className="size-6" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Seu plano
              </p>
              <p className="text-xl font-extrabold tracking-tight">
                {entitlements.planLabel}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {entitlements.isAdmin
                  ? 'Acesso total de administrador — sem cobrança.'
                  : entitlements.isPro
                    ? entitlements.source === 'trial'
                      ? `Teste Pro com ${daysUntil(entitlements.trialEndsAt) ?? 0} dias restantes.`
                      : entitlements.source === 'comp'
                        ? `Cortesia válida até ${formatDay(entitlements.proUntil)}.`
                        : 'Recursos Pro liberados.'
                    : `${entitlements.remainingRides ?? 0} de 30 corridas restantes neste mês.`}
              </p>
            </div>
          </div>

          <div className="text-right text-xs text-muted-foreground">
            {entitlements.currentPeriodEnd ? (
              <p>
                Período até{' '}
                <strong className="text-foreground">
                  {formatDay(entitlements.currentPeriodEnd)}
                </strong>
              </p>
            ) : entitlements.trialEndsAt ? (
              <p>
                Teste até{' '}
                <strong className="text-foreground">
                  {formatDay(entitlements.trialEndsAt)}
                </strong>
              </p>
            ) : entitlements.proUntil ? (
              <p>
                Cortesia até{' '}
                <strong className="text-foreground">
                  {formatDay(entitlements.proUntil)}
                </strong>
              </p>
            ) : null}
            {entitlements.subscriptionStatus === 'canceled' ? (
              <p className="mt-1 font-semibold text-amber-700 dark:text-amber-300">
                Renovação cancelada
              </p>
            ) : null}
          </div>
        </div>

        {hasPaidSubscription && subscription?.status !== 'canceled' ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-xs text-muted-foreground">
              A cobrança é por período. Se não renovar, a conta volta ao plano
              gratuito sem perder o histórico.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelOpen(true)}
              disabled={canceling}
            >
              Cancelar renovação
            </Button>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="planos-titulo" className="space-y-4">
        <div>
          <h2 id="planos-titulo" className="text-lg font-extrabold">
            Escolha seu Pro
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            PIX ou cartão pelo Mercado Pago. Sem fidelidade e com acesso imediato
            após a confirmação.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {PAID_PLANS.map((plan) => {
            const planId = plan.id as PaidPlanId;
            const current = isCurrentPlan(planId);
            const loading = checkoutPlan === planId;
            const perMonth =
              planId === 'pro_annual' ? annualPerMonth : null;

            return (
              <article
                key={plan.id}
                className={cn(
                  'relative flex flex-col rounded-2xl border bg-card p-5 shadow-card',
                  planId === 'pro_monthly' && 'border-accent/60',
                )}
              >
                {plan.badge ? (
                  <span className="absolute -top-2.5 right-4 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-accent-foreground">
                    {plan.badge}
                  </span>
                ) : null}

                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold">{plan.name}</h3>
                  <Crown className="size-5 text-accent" aria-hidden="true" />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.description}
                </p>
                <p className="mt-4 text-3xl font-extrabold tracking-tight">
                  {formatPlanPrice(plan.priceCents)}
                  <span className="ml-1 text-sm font-semibold text-muted-foreground">
                    {plan.intervalLabel}
                  </span>
                </p>
                {perMonth ? (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    equivale a {formatPlanPrice(perMonth)}/mês · economize {savings}%
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    cancele quando quiser
                  </p>
                )}

                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {PRO_FEATURES.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  variant={planId === 'pro_monthly' ? 'accent' : 'outline'}
                  size="lg"
                  className="mt-5 w-full"
                  onClick={() => void startCheckout(planId)}
                  disabled={loading || current}
                >
                  {loading ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : current ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Crown aria-hidden="true" />
                  )}
                  {loading
                    ? 'Abrindo checkout...'
                    : current
                      ? 'Plano atual'
                      : plan.ctaLabel}
                </Button>
              </article>
            );
          })}
        </div>

        {billingMode !== 'mercadopago' ? (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
            O checkout online ainda não está configurado. Use o PIX manual abaixo
            ou fale com o suporte.
          </p>
        ) : null}
      </section>

      <section
        id="pix-manual"
        aria-labelledby="pix-manual-titulo"
        className="scroll-mt-24 rounded-2xl border bg-card p-5 shadow-card"
      >
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary dark:text-foreground">
            <QrCode className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="pix-manual-titulo" className="text-base font-extrabold">
              Pagar com PIX manual
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Gere o código, pague no seu banco e envie o comprovante. O
              administrador confere e libera o Pro pelo painel.
            </p>
          </div>
        </div>

        {!manualPix.configured ? (
          <p className="mt-4 rounded-xl border bg-secondary/50 p-3 text-xs text-muted-foreground">
            O administrador ainda não cadastrou a chave PIX de recebimento.
            Fale com o suporte para ativar o Pro.
          </p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void requestManual('pro_monthly')}
                disabled={manualPlan !== null}
              >
                {manualPlan === 'pro_monthly' ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <QrCode aria-hidden="true" />
                )}
                PIX de {formatPlanPrice(PLANS.pro_monthly.priceCents)}
              </Button>
              <Button
                variant="outline"
                onClick={() => void requestManual('pro_annual')}
                disabled={manualPlan !== null}
              >
                {manualPlan === 'pro_annual' ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <QrCode aria-hidden="true" />
                )}
                PIX de {formatPlanPrice(PLANS.pro_annual.priceCents)}
              </Button>
            </div>

            {manualCharge ? (
              <div className="mt-4 space-y-3 rounded-xl border border-accent/30 bg-accent/5 p-4">
                <p className="text-sm font-bold">
                  PIX de{' '}
                  {formatPlanPrice(manualCharge.amountCents)} ·{' '}
                  {PLANS[manualCharge.planId].name}
                </p>
                <p className="text-xs text-muted-foreground">
                  txid: <span className="font-mono">{manualCharge.txid}</span>
                </p>
                <textarea
                  readOnly
                  rows={4}
                  value={manualCharge.copyPaste}
                  aria-label="Código PIX copia e cola"
                  className="w-full resize-none rounded-lg border bg-background p-2 font-mono text-[11px] leading-relaxed"
                  onFocus={(event) => event.currentTarget.select()}
                />
                <div className="flex flex-wrap gap-2">
                  <Button variant="accent" onClick={() => void copyPix()}>
                    <Copy aria-hidden="true" />
                    Copiar código
                  </Button>
                  {manualWhatsAppLink ? (
                    <a
                      href={manualWhatsAppLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-semibold shadow-sm transition-colors hover:bg-secondary"
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                      Enviar comprovante
                    </a>
                  ) : null}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  A liberação é manual. Se o acesso não aparecer em algumas
                  horas, envie o comprovante para o suporte.
                </p>
              </div>
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby="historico-titulo" className="space-y-3">
        <h2 id="historico-titulo" className="text-lg font-extrabold">
          Histórico de pagamentos
        </h2>

        {payments.length === 0 ? (
          <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground shadow-card">
            Nenhum pagamento registrado ainda.
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
            <ul className="divide-y">
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-bold">
                      {payment.description ?? PLANS[payment.plan_id].name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDate(payment.paid_at ?? payment.created_at)} ·{' '}
                      {payment.provider === 'mercadopago'
                        ? 'Mercado Pago'
                        : 'PIX manual'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold tabular-nums">
                      {formatPlanPrice(payment.amount_cents)}
                    </p>
                    <p
                      className={cn(
                        'text-xs font-bold',
                        payment.status === 'approved' &&
                          'text-emerald-700 dark:text-emerald-300',
                        payment.status === 'pending' &&
                          'text-amber-700 dark:text-amber-300',
                        (payment.status === 'rejected' ||
                          payment.status === 'canceled' ||
                          payment.status === 'refunded') &&
                          'text-muted-foreground',
                      )}
                    >
                      {STATUS_LABELS[payment.status]}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        A assinatura não renova automaticamente. Você paga por período e decide
        se quer continuar. Cancelar não apaga suas corridas.
      </p>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancelar renovação?"
        description="Você mantém o acesso Pro até o fim do período já pago e depois volta ao plano gratuito."
      >
        <div className="space-y-3">
          {entitlements.currentPeriodEnd ? (
            <p className="rounded-xl border bg-secondary/50 p-3 text-sm">
              Acesso Pro garantido até{' '}
              <strong>{formatDay(entitlements.currentPeriodEnd)}</strong>.
            </p>
          ) : null}
          <div className="grid gap-2">
            <Button
              variant="destructive"
              size="lg"
              onClick={() => void handleCancel()}
              disabled={canceling}
            >
              {canceling ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <XCircle aria-hidden="true" />
              )}
              {canceling ? 'Cancelando...' : 'Sim, cancelar renovação'}
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setCancelOpen(false)}
              disabled={canceling}
            >
              Manter assinatura
            </Button>
          </div>
        </div>
      </Modal>

      {entitlements.isAdmin ? (
        <p className="flex items-start gap-2 rounded-xl border border-sky-300 bg-sky-50 p-3 text-xs text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-100">
          <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Como administrador, sua conta tem acesso Pro vitalício e não é cobrada.
        </p>
      ) : null}

      {entitlements.isPro && entitlements.source === 'trial' ? (
        <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Seu teste termina em {daysUntil(entitlements.trialEndsAt) ?? 0} dias.
          Assine antes para não perder o acesso aos recursos Pro.
        </p>
      ) : null}
    </div>
  );
}
