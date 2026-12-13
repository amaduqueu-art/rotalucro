import { randomUUID } from 'node:crypto';

import type { SupabaseClient } from '@supabase/supabase-js';

import type {
  BillingPaymentStatus,
  BillingProvider,
  Database,
  Profile,
  Subscription,
  SubscriptionPlanId,
} from '@/lib/supabase/types';

import { planDurationDays, PLANS } from './plans';

type AdminClient = SupabaseClient<Database>;

const DAY_MS = 86_400_000;

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function futureDate(value: string | null | undefined, now: Date): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.getTime() > now.getTime()
    ? date
    : null;
}

export interface ActivateSubscriptionInput {
  userId: string;
  planId: SubscriptionPlanId;
  provider: BillingProvider;
  providerRef?: string | null;
  /** Quando true, estende a partir do fim atual em vez de hoje. */
  extend?: boolean;
  /** Data final já calculada (usada pela ativação manual). */
  periodEndOverride?: string | null;
}

export async function activateSubscription(
  admin: AdminClient,
  {
    userId,
    planId,
    provider,
    providerRef = null,
    extend = true,
    periodEndOverride = null,
  }: ActivateSubscriptionInput,
): Promise<Subscription> {
  const now = new Date();

  const { data: existing } = await admin
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  const currentEnd = futureDate(existing?.current_period_end, now);
  const base = extend && currentEnd ? currentEnd : now;
  const days = planId === 'manual' ? 30 : planDurationDays(planId);
  const periodEnd = periodEndOverride
    ? new Date(periodEndOverride)
    : addDays(base, days);

  const { data, error } = await admin
    .from('subscriptions')
    .upsert(
      {
        user_id: userId,
        plan_id: planId,
        status: 'active',
        provider,
        provider_ref: providerRef,
        started_at: existing?.started_at ?? now.toISOString(),
        current_period_end: periodEnd.toISOString(),
        canceled_at: null,
      },
      { onConflict: 'user_id' },
    )
    .select('*')
    .single();

  if (error) throw error;
  return data as Subscription;
}

export interface PaymentRecordInput {
  userId: string;
  provider: BillingProvider;
  providerPaymentId: string;
  providerPreferenceId?: string | null;
  amountCents: number;
  planId: SubscriptionPlanId;
  status: BillingPaymentStatus;
  method?: string | null;
  description?: string | null;
  paidAt?: string | null;
  rawPayload?: Record<string, unknown> | null;
}

/**
 * Grava/atualiza um pagamento. A dupla (provider, provider_payment_id) é
 * única, mas o índice é parcial; por isso consultamos antes de inserir.
 */
export async function recordPayment(
  admin: AdminClient,
  input: PaymentRecordInput,
) {
  const now = new Date().toISOString();

  const { data: existing } = await admin
    .from('billing_payments')
    .select('*')
    .eq('provider', input.provider)
    .eq('provider_payment_id', input.providerPaymentId)
    .maybeSingle();

  const payload = {
    user_id: input.userId,
    provider: input.provider,
    provider_payment_id: input.providerPaymentId,
    provider_preference_id: input.providerPreferenceId ?? null,
    amount_cents: input.amountCents,
    currency: 'BRL',
    plan_id: input.planId,
    status: input.status,
    method: input.method ?? null,
    description: input.description ?? null,
    paid_at: input.paidAt ?? (input.status === 'approved' ? now : null),
    raw_payload: input.rawPayload ?? null,
  };

  if (existing?.id) {
    const { data, error } = await admin
      .from('billing_payments')
      .update(payload)
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error) throw error;
    return data;
  }

  const { data, error } = await admin
    .from('billing_payments')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export interface CreatePendingPaymentInput {
  userId: string;
  provider: BillingProvider;
  planId: SubscriptionPlanId;
  amountCents: number;
  providerPreferenceId?: string | null;
  method?: string | null;
  description?: string | null;
}

export async function createPendingPayment(
  admin: AdminClient,
  input: CreatePendingPaymentInput,
) {
  const { data, error } = await admin
    .from('billing_payments')
    .insert({
      user_id: input.userId,
      provider: input.provider,
      provider_payment_id: null,
      provider_preference_id: input.providerPreferenceId ?? null,
      amount_cents: input.amountCents,
      plan_id: input.planId,
      status: 'pending',
      method: input.method ?? null,
      description: input.description ?? null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export interface ManualProInput {
  userId: string;
  days: number;
  actorId?: string | null;
  note?: string | null;
  message?: string | null;
  /** Use false quando a aprovação já atualiza o pagamento original. */
  recordPaymentEntry?: boolean;
}

/**
 * Ativa Pro manualmente (PIX recebido fora do app ou cortesia).
 * Usa `pro_until` em vez de `plan='pro'` para que o acesso expire sozinho.
 */
export async function grantManualPro(
  admin: AdminClient,
  {
    userId,
    days,
    actorId = null,
    note = null,
    message = null,
    recordPaymentEntry = true,
  }: ManualProInput,
) {
  const safeDays = Math.min(Math.max(Math.trunc(days), 1), 3650);
  const now = new Date();

  const [{ data: profile }, { data: subscription }] = await Promise.all([
    admin.from('profiles').select('*').eq('id', userId).maybeSingle(),
    admin.from('subscriptions').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  const base =
    futureDate(profile?.pro_until, now) ??
    futureDate(subscription?.current_period_end, now) ??
    now;
  const periodEnd = addDays(base, safeDays);

  const { error: profileError } = await admin
    .from('profiles')
    .update({
      pro_until: periodEnd.toISOString(),
      plan: 'free',
    })
    .eq('id', userId);

  if (profileError) throw profileError;

  const subscriptionResult = await activateSubscription(admin, {
    userId,
    planId: 'manual',
    provider: 'manual',
    providerRef: note ?? message ?? 'manual',
    extend: true,
    periodEndOverride: periodEnd.toISOString(),
  });

  if (recordPaymentEntry) {
    await recordPayment(admin, {
      userId,
      provider: 'manual',
      providerPaymentId: `manual-${randomUUID()}`,
      amountCents: 0,
      planId: 'manual',
      status: 'approved',
      method: 'manual',
      description: message ?? note ?? 'Ativação manual pelo administrador',
      paidAt: now.toISOString(),
      rawPayload: {
        actor_id: actorId,
        days: safeDays,
        period_end: periodEnd.toISOString(),
        note,
      },
    });
  }

  await recordAudit(admin, {
    actorId,
    action: 'grant_pro',
    targetUserId: userId,
    metadata: {
      days: safeDays,
      period_end: periodEnd.toISOString(),
      subscription_id: subscriptionResult.id,
    },
  });

  return { periodEnd, subscription: subscriptionResult };
}

export async function revokePro(
  admin: AdminClient,
  {
    userId,
    actorId = null,
    note = null,
  }: { userId: string; actorId?: string | null; note?: string | null },
) {
  const now = new Date().toISOString();

  await admin
    .from('profiles')
    .update({ plan: 'free', pro_until: null })
    .eq('id', userId);

  await admin
    .from('subscriptions')
    .update({
      status: 'canceled',
      current_period_end: now,
      canceled_at: now,
    })
    .eq('user_id', userId);

  await recordAudit(admin, {
    actorId,
    action: 'revoke_pro',
    targetUserId: userId,
    metadata: { note },
  });
}

export async function setProfileRole(
  admin: AdminClient,
  {
    userId,
    role,
    actorId = null,
  }: { userId: string; role: 'user' | 'admin'; actorId?: string | null },
): Promise<Profile | null> {
  const { data, error } = await admin
    .from('profiles')
    .update({ role })
    .eq('id', userId)
    .select('*')
    .maybeSingle();

  if (error) throw error;

  await recordAudit(admin, {
    actorId,
    action: role === 'admin' ? 'promote_admin' : 'demote_admin',
    targetUserId: userId,
    metadata: {},
  });

  return data as Profile | null;
}

export async function resetTrial(
  admin: AdminClient,
  {
    userId,
    days = 7,
    actorId = null,
  }: { userId: string; days?: number; actorId?: string | null },
) {
  const end = addDays(new Date(), Math.min(Math.max(Math.trunc(days), 1), 365));

  const { error } = await admin
    .from('profiles')
    .update({ trial_ends_at: end.toISOString() })
    .eq('id', userId);

  if (error) throw error;

  await recordAudit(admin, {
    actorId,
    action: 'reset_trial',
    targetUserId: userId,
    metadata: { days, trial_ends_at: end.toISOString() },
  });

  return end;
}

export async function recordAudit(
  admin: AdminClient,
  {
    actorId,
    action,
    targetUserId,
    metadata = {},
  }: {
    actorId?: string | null;
    action: string;
    targetUserId?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  // Auditoria é best-effort: nunca deve derrubar a ação principal.
  await admin
    .from('audit_log')
    .insert({
      actor_id: actorId ?? null,
      action,
      target_user_id: targetUserId ?? null,
      metadata,
    })
    .then(() => undefined, () => undefined);
}

export function planAmountCents(planId: SubscriptionPlanId): number {
  return planId === 'manual' ? 0 : PLANS[planId].priceCents;
}
