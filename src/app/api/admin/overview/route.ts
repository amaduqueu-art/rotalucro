import type { Profile, Subscription } from '@/lib/supabase/types';
import { jsonError, requireAdmin } from '@/lib/saas/api-auth';
import { getAdminEmails } from '@/lib/saas/admin';
import {
  computeEntitlements,
  currentMonthStart,
} from '@/lib/saas/entitlements';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface ProfileSummary {
  id: string;
  email: string;
  role: string;
  plan: string;
  isPro: boolean;
  planLabel: string;
  source: string;
  trialEndsAt: string | null;
  proUntil: string | null;
  ridesThisMonth: number;
  createdAt: string;
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { admin } = auth;
  const monthStart = currentMonthStart().toISOString();

  const [profilesResult, subscriptionsResult, paymentsResult, ridesResult] =
    await Promise.all([
      admin
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5000),
      admin.from('subscriptions').select('*'),
      admin
        .from('billing_payments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(2000),
      admin
        .from('rides')
        .select('user_id')
        .gte('created_at', monthStart)
        .limit(50_000),
    ]);

  if (profilesResult.error) {
    return jsonError(
      'Execute a migração 3.0 no Supabase para usar o painel administrativo.',
      503,
      { code: 'SCHEMA_NOT_READY' },
    );
  }

  const profiles = (profilesResult.data ?? []) as Profile[];
  const subscriptions = (subscriptionsResult.data ?? []) as Subscription[];
  const payments = paymentsResult.data ?? [];
  const rides = (ridesResult.data ?? []) as Array<{ user_id: string }>;

  const subscriptionByUser = new Map(
    subscriptions.map((subscription) => [subscription.user_id, subscription]),
  );
  const ridesByUser = new Map<string, number>();

  for (const ride of rides) {
    ridesByUser.set(ride.user_id, (ridesByUser.get(ride.user_id) ?? 0) + 1);
  }

  const adminEmails = getAdminEmails();
  const emailsById = new Map(profiles.map((profile) => [profile.id, profile.email]));

  const summaries: ProfileSummary[] = profiles.map((profile) => {
    const entitlements = computeEntitlements({
      userId: profile.id,
      email: profile.email,
      profile,
      subscription: subscriptionByUser.get(profile.id) ?? null,
      ridesThisMonth: ridesByUser.get(profile.id) ?? 0,
      adminEmails,
    });

    return {
      id: profile.id,
      email: profile.email,
      role: profile.role,
      plan: profile.plan,
      isPro: entitlements.isPro,
      planLabel: entitlements.planLabel,
      source: entitlements.source,
      trialEndsAt: profile.trial_ends_at,
      proUntil: profile.pro_until,
      ridesThisMonth: entitlements.ridesThisMonth,
      createdAt: profile.created_at,
    };
  });

  const monthStartTime = currentMonthStart().getTime();
  const revenueThisMonthCents = payments
    .filter((payment) => {
      if (payment.status !== 'approved') return false;
      const when = new Date(payment.paid_at ?? payment.created_at).getTime();
      return Number.isFinite(when) && when >= monthStartTime;
    })
    .reduce((sum, payment) => sum + payment.amount_cents, 0);

  const pendingPayments = payments
    .filter(
      (payment) => payment.provider === 'manual' && payment.status === 'pending',
    )
    .slice(0, 50)
    .map((payment) => ({
      id: payment.id,
      userId: payment.user_id,
      email: payment.user_id ? emailsById.get(payment.user_id) ?? null : null,
      planId: payment.plan_id,
      amountCents: payment.amount_cents,
      description: payment.description,
      createdAt: payment.created_at,
    }));

  const stats = {
    totalUsers: summaries.length,
    proUsers: summaries.filter((user) => user.isPro).length,
    freeUsers: summaries.filter((user) => !user.isPro).length,
    trialUsers: summaries.filter((user) => user.source === 'trial').length,
    adminUsers: summaries.filter((user) => user.role === 'admin').length,
    activeSubscriptions: subscriptions.filter(
      (subscription) =>
        subscription.status === 'active' &&
        subscription.plan_id !== 'manual' &&
        (!subscription.current_period_end ||
          new Date(subscription.current_period_end).getTime() > Date.now()),
    ).length,
    revenueThisMonthCents,
    pendingManualCount: pendingPayments.length,
  };

  return Response.json({
    stats,
    recentUsers: summaries.slice(0, 8),
    pendingPayments,
    generatedAt: new Date().toISOString(),
  });
}
