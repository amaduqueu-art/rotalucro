import type { NextRequest } from 'next/server';

import type { Profile, Subscription } from '@/lib/supabase/types';
import {
  grantManualPro,
  resetTrial,
  revokePro,
  setProfileRole,
  recordAudit,
} from '@/lib/saas/activation';
import { isAdminEmail } from '@/lib/saas/admin';
import { getAdminEmails } from '@/lib/saas/admin';
import { jsonError, requireAdmin } from '@/lib/saas/api-auth';
import {
  computeEntitlements,
  currentMonthStart,
} from '@/lib/saas/entitlements';
import { planDurationDays } from '@/lib/saas/plans';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface ActionBody {
  action?: unknown;
  userId?: unknown;
  paymentId?: unknown;
  days?: unknown;
}

function clampDays(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.trunc(parsed), 1), 3650);
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { admin } = auth;
  const search = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  const limitParam = Number(request.nextUrl.searchParams.get('limit'));
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.trunc(limitParam), 1), 500)
    : 200;

  let profileQuery = admin.from('profiles').select('*');

  if (search) {
    profileQuery = profileQuery.ilike('email', `%${search}%`);
  }

  const profilesResult = await profileQuery
    .order('created_at', { ascending: false })
    .limit(limit);

  if (profilesResult.error) {
    return jsonError(
      'Execute a migração 3.0 no Supabase para listar as contas.',
      503,
      { code: 'SCHEMA_NOT_READY' },
    );
  }

  const profiles = (profilesResult.data ?? []) as Profile[];
  const ids = profiles.map((profile) => profile.id);
  const monthStart = currentMonthStart().toISOString();

  const [subscriptionsResult, ridesResult] = await Promise.all([
    ids.length > 0
      ? admin.from('subscriptions').select('*').in('user_id', ids)
      : Promise.resolve({ data: [] as Subscription[], error: null }),
    ids.length > 0
      ? admin
          .from('rides')
          .select('user_id')
          .in('user_id', ids)
          .gte('created_at', monthStart)
          .limit(50_000)
      : Promise.resolve({ data: [] as Array<{ user_id: string }>, error: null }),
  ]);

  const subscriptionByUser = new Map(
    ((subscriptionsResult.data ?? []) as Subscription[]).map((subscription) => [
      subscription.user_id,
      subscription,
    ]),
  );
  const ridesByUser = new Map<string, number>();

  for (const ride of (ridesResult.data ?? []) as Array<{ user_id: string }>) {
    ridesByUser.set(ride.user_id, (ridesByUser.get(ride.user_id) ?? 0) + 1);
  }

  const adminEmails = getAdminEmails();

  const users = profiles.map((profile) => {
    const entitlements = computeEntitlements({
      userId: profile.id,
      email: profile.email,
      profile,
      subscription: subscriptionByUser.get(profile.id) ?? null,
      ridesThisMonth: ridesByUser.get(profile.id) ?? 0,
      adminEmails,
    });

    const subscription = subscriptionByUser.get(profile.id) ?? null;

    return {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      plan: profile.plan,
      isPro: entitlements.isPro,
      planLabel: entitlements.planLabel,
      source: entitlements.source,
      trialEndsAt: profile.trial_ends_at,
      proUntil: profile.pro_until,
      ridesThisMonth: entitlements.ridesThisMonth,
      remainingRides: entitlements.remainingRides,
      createdAt: profile.created_at,
      subscription: subscription
        ? {
            planId: subscription.plan_id,
            status: subscription.status,
            provider: subscription.provider,
            currentPeriodEnd: subscription.current_period_end,
            canceledAt: subscription.canceled_at,
          }
        : null,
    };
  });

  return Response.json({ users, total: users.length });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { admin, user } = auth;
  const body = (await request.json().catch(() => null)) as ActionBody | null;
  const action = String(body?.action ?? '');
  const userId = typeof body?.userId === 'string' ? body.userId : '';
  const paymentId =
    typeof body?.paymentId === 'string' ? body.paymentId : '';

  if (!action) {
    return jsonError('Informe a ação administrativa.', 400, {
      code: 'MISSING_ACTION',
    });
  }

  try {
    switch (action) {
      case 'grant-pro': {
        if (!userId) return jsonError('Informe o usuário.', 400);
        const profile = await getProfile(userId);
        if (!profile) return jsonError('Usuário não encontrado.', 404);

        const days = clampDays(body?.days, 30);
        const result = await grantManualPro(admin, {
          userId,
          days,
          actorId: user.id,
          note: 'Concedido pelo painel administrativo',
        });

        return Response.json({
          message: `Pro liberado por ${days} dias.`,
          periodEnd: result.periodEnd,
        });
      }

      case 'revoke-pro': {
        if (!userId) return jsonError('Informe o usuário.', 400);
        const profile = await getProfile(userId);
        if (!profile) return jsonError('Usuário não encontrado.', 404);

        await revokePro(admin, {
          userId,
          actorId: user.id,
          note: 'Revogado pelo painel administrativo',
        });

        return Response.json({ message: 'Acesso Pro revogado.' });
      }

      case 'promote': {
        if (!userId) return jsonError('Informe o usuário.', 400);
        const profile = await getProfile(userId);
        if (!profile) return jsonError('Usuário não encontrado.', 404);

        await setProfileRole(admin, {
          userId,
          role: 'admin',
          actorId: user.id,
        });

        return Response.json({ message: 'Usuário promovido a administrador.' });
      }

      case 'demote': {
        if (!userId) return jsonError('Informe o usuário.', 400);
        if (userId === user.id) {
          return jsonError('Você não pode remover o seu próprio acesso.', 400, {
            code: 'SELF_DEMOTE',
          });
        }

        const profile = await getProfile(userId);
        if (!profile) return jsonError('Usuário não encontrado.', 404);

        if (isAdminEmail(profile.email)) {
          return jsonError(
            'Este e-mail é um administrador fixo (ADMIN_EMAILS). Remova-o da configuração antes.',
            400,
            { code: 'ENV_ADMIN' },
          );
        }

        await setProfileRole(admin, {
          userId,
          role: 'user',
          actorId: user.id,
        });

        return Response.json({ message: 'Administrador rebaixado para motorista.' });
      }

      case 'reset-trial': {
        if (!userId) return jsonError('Informe o usuário.', 400);
        const profile = await getProfile(userId);
        if (!profile) return jsonError('Usuário não encontrado.', 404);

        const days = clampDays(body?.days, 7);
        const end = await resetTrial(admin, {
          userId,
          days,
          actorId: user.id,
        });

        return Response.json({
          message: `Teste Pro reiniciado por ${days} dias.`,
          trialEndsAt: end,
        });
      }

      case 'approve-payment': {
        if (!paymentId) return jsonError('Informe o pagamento.', 400);

        const { data: payment, error } = await admin
          .from('billing_payments')
          .select('*')
          .eq('id', paymentId)
          .maybeSingle();

        if (error) throw error;
        if (!payment) return jsonError('Pagamento não encontrado.', 404);
        if (payment.provider !== 'manual') {
          return jsonError('Somente pagamentos manuais podem ser aprovados aqui.', 400);
        }
        if (payment.status === 'approved') {
          return Response.json({ message: 'Pagamento já estava aprovado.' });
        }

        const targetUser = payment.user_id ?? userId;
        if (!targetUser) {
          return jsonError('O pagamento não está vinculado a um usuário.', 400);
        }

        const profile = await getProfile(targetUser);
        if (!profile) return jsonError('Usuário não encontrado.', 404);

        const days = clampDays(
          body?.days,
          planDurationDays(payment.plan_id),
        );
        const approvedAt = new Date().toISOString();

        await grantManualPro(admin, {
          userId: targetUser,
          days,
          actorId: user.id,
          note: `Pagamento manual ${payment.id}`,
          message: payment.description ?? 'PIX manual aprovado',
          recordPaymentEntry: false,
        });

        await admin
          .from('billing_payments')
          .update({
            status: 'approved',
            paid_at: approvedAt,
            method: 'pix',
            user_id: targetUser,
            raw_payload: {
              ...(payment.raw_payload ?? {}),
              approved_by: user.id,
              approved_at: approvedAt,
              days,
            },
          })
          .eq('id', payment.id);

        await recordAudit(admin, {
          actorId: user.id,
          action: 'approve_payment',
          targetUserId: targetUser,
          metadata: { payment_id: payment.id, days },
        });

        return Response.json({ message: `Pagamento aprovado · Pro por ${days} dias.` });
      }

      case 'reject-payment': {
        if (!paymentId) return jsonError('Informe o pagamento.', 400);

        const { data: payment, error } = await admin
          .from('billing_payments')
          .select('*')
          .eq('id', paymentId)
          .maybeSingle();

        if (error) throw error;
        if (!payment) return jsonError('Pagamento não encontrado.', 404);

        await admin
          .from('billing_payments')
          .update({ status: 'rejected' })
          .eq('id', payment.id);

        await recordAudit(admin, {
          actorId: user.id,
          action: 'reject_payment',
          targetUserId: payment.user_id,
          metadata: { payment_id: payment.id },
        });

        return Response.json({ message: 'Pagamento recusado.' });
      }

      default:
        return jsonError('Ação administrativa desconhecida.', 400, {
          code: 'UNKNOWN_ACTION',
        });
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Falha ao executar a ação.';

    return jsonError(message, 500, { code: 'ADMIN_ACTION_FAILED' });
  }

  async function getProfile(id: string): Promise<Profile | null> {
    const { data, error } = await admin
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return (data as Profile | null) ?? null;
  }
}
