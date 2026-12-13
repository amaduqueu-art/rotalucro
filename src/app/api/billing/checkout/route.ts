import { randomUUID } from 'node:crypto';

import type { NextRequest } from 'next/server';

import { jsonError, requireUser } from '@/lib/saas/api-auth';
import { createPendingPayment } from '@/lib/saas/activation';
import { getSiteUrl, isMercadoPagoConfigured } from '@/lib/saas/config';
import { BILLING_NOT_CONFIGURED_MESSAGE } from '@/lib/saas/errors';
import {
  buildExternalReference,
  createPreference,
  MercadoPagoError,
} from '@/lib/saas/mercadopago';
import { isPaidPlan, PLANS } from '@/lib/saas/plans';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface CheckoutBody {
  planId?: unknown;
}

/**
 * Cria um Checkout Pro do Mercado Pago (PIX/cartão) para o plano escolhido.
 * A liberação do Pro só acontece no webhook, depois do pagamento aprovado.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as CheckoutBody | null;
  const planId = typeof body?.planId === 'string' ? body.planId : '';

  if (!isPaidPlan(planId)) {
    return jsonError('Escolha o plano Pro mensal ou anual.', 400, {
      code: 'INVALID_PLAN',
    });
  }

  if (!isMercadoPagoConfigured()) {
    return jsonError(BILLING_NOT_CONFIGURED_MESSAGE, 503, {
      code: 'BILLING_NOT_CONFIGURED',
    });
  }

  const admin = createAdminClient();

  if (!admin) {
    return jsonError(
      'Configure SUPABASE_SERVICE_ROLE_KEY para registrar cobranças.',
      503,
      { code: 'SERVICE_ROLE_MISSING' },
    );
  }

  const plan = PLANS[planId];
  const externalReference = buildExternalReference(
    auth.user.id,
    planId,
    randomUUID(),
  );

  let pendingId: string | null = null;

  try {
    const pending = await createPendingPayment(admin, {
      userId: auth.user.id,
      provider: 'mercadopago',
      planId,
      amountCents: plan.priceCents,
      description: `Checkout ${plan.name}`,
    });

    pendingId = pending.id;
  } catch {
    return jsonError(
      'Execute a migração 3.0 no Supabase para ativar a cobrança online.',
      503,
      { code: 'SCHEMA_NOT_READY' },
    );
  }

  try {
    const preference = await createPreference({
      userId: auth.user.id,
      email: auth.user.email ?? '',
      planId,
      siteUrl: getSiteUrl(),
      externalReference,
    });

    if (pendingId) {
      await admin
        .from('billing_payments')
        .update({ provider_preference_id: preference.id })
        .eq('id', pendingId);
    }

    return Response.json({
      initPoint: preference.init_point,
      sandboxInitPoint: preference.sandbox_init_point ?? null,
      preferenceId: preference.id,
      planId,
    });
  } catch (error) {
    if (pendingId) {
      await admin
        .from('billing_payments')
        .update({ status: 'canceled' })
        .eq('id', pendingId);
    }

    if (error instanceof MercadoPagoError) {
      return jsonError(
        error.status === 401
          ? 'O token do Mercado Pago foi recusado. Confira MERCADO_PAGO_ACCESS_TOKEN.'
          : 'O Mercado Pago não conseguiu criar o checkout. Tente novamente.',
        502,
        { code: 'MERCADOPAGO_ERROR' },
      );
    }

    return jsonError('Não foi possível iniciar o pagamento.', 502, {
      code: 'CHECKOUT_FAILED',
    });
  }
}
