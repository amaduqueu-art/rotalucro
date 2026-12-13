/**
 * Cálculo puro de direitos (entitlements) do usuário.
 *
 * A mesma função roda no servidor (layout/props iniciais) e em testes.
 * O banco também aplica o limite do plano gratuito por trigger, então este
 * cálculo é a camada de UX — nunca a única proteção.
 */

import type {
  Profile,
  ProfileRole,
  Subscription,
  SubscriptionPlanId,
  SubscriptionStatus,
} from '@/lib/supabase/types';

import {
  FREE_RIDE_LIMIT,
  PLANS,
  type PaidPlanId,
  type PlanViewId,
} from './plans';

export type FeatureKey =
  | 'voiceAssistant'
  | 'routeMap'
  | 'csvExport'
  | 'unlimitedRides'
  | 'prioritySupport';

export type EntitlementSource =
  | 'admin'
  | 'subscription'
  | 'comp'
  | 'trial'
  | 'free';

export interface Entitlements {
  userId: string;
  email: string;
  role: ProfileRole;
  isAdmin: boolean;
  isPro: boolean;
  source: EntitlementSource;
  /** Plano efetivo exibido na interface. */
  planId: PlanViewId;
  planLabel: string;
  features: Record<FeatureKey, boolean>;
  /** null = sem limite (Pro). */
  rideLimit: number | null;
  ridesThisMonth: number;
  /** null = sem limite (Pro). */
  remainingRides: number | null;
  monthlyResetAt: string;
  trialEndsAt: string | null;
  proUntil: string | null;
  subscriptionStatus: SubscriptionStatus | null;
  subscriptionPlanId: SubscriptionPlanId | null;
  currentPeriodEnd: string | null;
  /** false quando a migração 3.0 ainda não foi aplicada no Supabase. */
  schemaReady: boolean;
}

export interface ComputeEntitlementsInput {
  userId: string;
  email: string;
  profile: Profile | null;
  subscription: Subscription | null;
  ridesThisMonth: number;
  now?: Date;
  adminEmails?: readonly string[];
  schemaReady?: boolean;
}

const FEATURE_KEYS: readonly FeatureKey[] = [
  'voiceAssistant',
  'routeMap',
  'csvExport',
  'unlimitedRides',
  'prioritySupport',
];

export function featureSet(isPro: boolean): Record<FeatureKey, boolean> {
  return FEATURE_KEYS.reduce(
    (result, key) => {
      result[key] = isPro;
      return result;
    },
    {} as Record<FeatureKey, boolean>,
  );
}

export function computeEntitlements({
  userId,
  email,
  profile,
  subscription,
  ridesThisMonth,
  now = new Date(),
  adminEmails = [],
  schemaReady = true,
}: ComputeEntitlementsInput): Entitlements {
  const normalizedEmail = email.trim().toLowerCase();
  const isAdmin =
    profile?.role === 'admin' ||
    adminEmails.some((admin) => admin.trim().toLowerCase() === normalizedEmail);

  const trialActive = isFuture(profile?.trial_ends_at, now);
  const compActive = isFuture(profile?.pro_until, now) || profile?.plan === 'pro';
  const subscriptionActive = hasActiveSubscription(subscription, now);

  const source: EntitlementSource = isAdmin
    ? 'admin'
    : subscriptionActive
      ? 'subscription'
      : compActive
        ? 'comp'
        : trialActive
          ? 'trial'
          : 'free';

  const isPro = source !== 'free';

  const planId: PlanViewId = isAdmin
    ? 'manual'
    : subscriptionActive && subscription
      ? (subscription.plan_id as PaidPlanId | 'manual')
      : compActive
        ? 'manual'
        : trialActive
          ? 'pro_monthly'
          : 'free';

  const planLabel = getPlanLabel(source, planId);

  const count = Math.max(0, Math.floor(ridesThisMonth));

  return {
    userId,
    email,
    role: isAdmin ? 'admin' : (profile?.role ?? 'user'),
    isAdmin,
    isPro,
    source,
    planId,
    planLabel,
    features: featureSet(isPro),
    rideLimit: isPro ? null : FREE_RIDE_LIMIT,
    ridesThisMonth: count,
    remainingRides: isPro
      ? null
      : Math.max(0, FREE_RIDE_LIMIT - count),
    monthlyResetAt: nextMonthStart(now).toISOString(),
    trialEndsAt: profile?.trial_ends_at ?? null,
    proUntil: profile?.pro_until ?? null,
    subscriptionStatus: subscription?.status ?? null,
    subscriptionPlanId: subscription?.plan_id ?? null,
    currentPeriodEnd: subscription?.current_period_end ?? null,
    schemaReady,
  };
}

export function hasActiveSubscription(
  subscription: Subscription | null,
  now = new Date(),
): boolean {
  if (!subscription) return false;
  if (
    subscription.status !== 'active' &&
    subscription.status !== 'canceled' &&
    subscription.status !== 'past_due'
  ) {
    return false;
  }

  // Assinatura ativa sem data de fim = cortesia/lifetime liberada pelo admin.
  if (!subscription.current_period_end) {
    return subscription.status === 'active';
  }

  return new Date(subscription.current_period_end).getTime() > now.getTime();
}

export function can(
  entitlements: Entitlements | null | undefined,
  feature: FeatureKey,
): boolean {
  if (!entitlements) return false;
  return entitlements.features[feature];
}

/** Primeiro minuto do próximo mês, no fuso local do servidor. */
export function nextMonthStart(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
}

/** Primeiro minuto do mês corrente (usado para contar corridas). */
export function currentMonthStart(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

export function daysUntil(value: string | null, now = new Date()): number | null {
  if (!value) return null;
  const target = new Date(value).getTime();
  if (Number.isNaN(target)) return null;
  return Math.max(0, Math.ceil((target - now.getTime()) / 86_400_000));
}

function isFuture(value: string | null | undefined, now: Date): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time > now.getTime();
}

function getPlanLabel(
  source: EntitlementSource,
  planId: PlanViewId,
): string {
  if (source === 'admin') return 'Administrador';
  if (source === 'trial') return 'Teste Pro';
  if (source === 'comp') return 'Pro cortesia';
  if (source === 'subscription') {
    return PLANS[planId]?.shortName === 'Pro anual'
      ? 'Pro anual'
      : PLANS[planId]?.shortName ?? 'Pro';
  }
  return PLANS.free.shortName;
}
