import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { SubscriptionPanel } from '@/components/subscription-panel';
import {
  getBillingMode,
  getManualPixConfig,
} from '@/lib/saas/config';
import { createClient } from '@/lib/supabase/server';
import type { BillingPayment, Subscription } from '@/lib/supabase/types';

export const metadata: Metadata = {
  title: 'Assinatura',
};

export const dynamic = 'force-dynamic';

interface AssinaturaPageProps {
  searchParams?: { status?: string | string[] };
}

export default async function AssinaturaPage({
  searchParams,
}: AssinaturaPageProps) {
  const supabase = createClient();
  let subscription: Subscription | null = null;
  let payments: BillingPayment[] = [];

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect('/entrar');
    }

    const [subscriptionResult, paymentsResult] = await Promise.all([
      supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('billing_payments')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    subscription = (subscriptionResult.data as Subscription | null) ?? null;
    payments = (paymentsResult.data ?? []) as BillingPayment[];
  }

  const rawStatus = Array.isArray(searchParams?.status)
    ? searchParams?.status[0]
    : searchParams?.status;

  const initialStatus =
    rawStatus === 'success' ||
    rawStatus === 'pending' ||
    rawStatus === 'failure'
      ? rawStatus
      : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight">
          Assinatura e pagamentos
        </h1>
        <p className="text-sm text-muted-foreground">
          Gerencie o Pro, veja o histórico e escolha como pagar. Sem fidelidade
          e sem cobrança automática escondida.
        </p>
      </header>

      <SubscriptionPanel
        billingMode={getBillingMode()}
        manualPix={getManualPixConfig()}
        initialSubscription={subscription}
        initialPayments={payments}
        initialStatus={initialStatus}
      />
    </div>
  );
}
