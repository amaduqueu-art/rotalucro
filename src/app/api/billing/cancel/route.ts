import type { NextRequest } from 'next/server';

import { jsonError, requireUser } from '@/lib/saas/api-auth';
import { recordAudit } from '@/lib/saas/activation';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Cancela a renovação da assinatura. O acesso Pro continua até o fim do
 * período já pago (current_period_end), sem reembolso automático.
 */
export async function POST(_request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const admin = createAdminClient();

  if (!admin) {
    return jsonError(
      'Configure SUPABASE_SERVICE_ROLE_KEY para gerenciar assinaturas.',
      503,
      { code: 'SERVICE_ROLE_MISSING' },
    );
  }

  const { data: subscription, error } = await admin
    .from('subscriptions')
    .select('*')
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (error) {
    return jsonError(
      'Execute a migração 3.0 no Supabase para gerenciar assinaturas.',
      503,
      { code: 'SCHEMA_NOT_READY' },
    );
  }

  if (!subscription) {
    return jsonError('Nenhuma assinatura encontrada.', 404, {
      code: 'SUBSCRIPTION_NOT_FOUND',
    });
  }

  if (subscription.plan_id === 'manual' || subscription.provider === 'manual') {
    return jsonError(
      'Esta cortesia é gerenciada pelo administrador. Fale com o suporte.',
      400,
      { code: 'MANUAL_SUBSCRIPTION' },
    );
  }

  if (subscription.status === 'canceled') {
    return Response.json({
      canceledAt: subscription.canceled_at,
      accessUntil: subscription.current_period_end,
      alreadyCanceled: true,
    });
  }

  const now = new Date().toISOString();

  const { error: updateError } = await admin
    .from('subscriptions')
    .update({ status: 'canceled', canceled_at: now })
    .eq('user_id', auth.user.id);

  if (updateError) {
    return jsonError('Não foi possível cancelar a assinatura.', 500, {
      code: 'CANCEL_FAILED',
    });
  }

  await recordAudit(admin, {
    actorId: auth.user.id,
    action: 'cancel_subscription',
    targetUserId: auth.user.id,
    metadata: { subscription_id: subscription.id },
  });

  return Response.json({
    canceledAt: now,
    accessUntil: subscription.current_period_end,
  });
}
