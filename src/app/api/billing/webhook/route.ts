import type { NextRequest } from 'next/server';

import {
  activateSubscription,
  recordPayment,
} from '@/lib/saas/activation';
import { MercadoPagoError, getPayment, mapPaymentStatus, parseExternalReference, verifyWebhookSignature } from '@/lib/saas/mercadopago';
import { PLANS } from '@/lib/saas/plans';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface WebhookBody {
  type?: unknown;
  action?: unknown;
  data?: { id?: unknown } | null;
}

function paymentIdFromRequest(
  request: NextRequest,
  body: WebhookBody | null,
): string | null {
  const id = request.nextUrl.searchParams.get('data.id');

  if (id) return id;

  if (body?.data?.id !== undefined && body?.data?.id !== null) {
    return String(body.data.id);
  }

  return null;
}

function eventTypeFromRequest(
  request: NextRequest,
  body: WebhookBody | null,
): string | null {
  const value =
    request.nextUrl.searchParams.get('type') ??
    request.nextUrl.searchParams.get('topic') ??
    body?.type ??
    body?.action;

  return value === undefined || value === null ? null : String(value);
}

/**
 * Webhook do Mercado Pago. Confirma o pagamento no servidor (nunca confia no
 * retorno do navegador), ativa a assinatura e registra o evento de forma
 * idempotente. Sempre responde 200 depois de processar para evitar reenvios
 * infinitos; 401/500 fazem o Mercado Pago tentar de novo.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as WebhookBody | null;
  const type = eventTypeFromRequest(request, body);
  const dataId = paymentIdFromRequest(request, body);

  if (!dataId) {
    return Response.json({ ok: true, ignored: 'missing-payment-id' });
  }

  if (type && !type.toLowerCase().includes('payment')) {
    return Response.json({ ok: true, ignored: 'not-a-payment-event' });
  }

  const signatureOk = verifyWebhookSignature({
    signature: request.headers.get('x-signature'),
    requestId: request.headers.get('x-request-id'),
    dataId,
    secret: process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim() || null,
  });

  if (!signatureOk) {
    return Response.json({ error: 'Assinatura inválida.' }, { status: 401 });
  }

  const admin = createAdminClient();

  if (!admin) {
    return Response.json(
      { error: 'Service role não configurada.' },
      { status: 503 },
    );
  }

  const eventId = `${type ?? 'payment'}:${dataId}`;
  let eventTracked = false;

  const insertResult = await admin.from('billing_events').insert({
    provider: 'mercadopago',
    event_id: eventId,
    event_type: type,
    payload: (body ?? {}) as Record<string, unknown>,
  });

  if (!insertResult.error) {
    eventTracked = true;
  } else if (insertResult.error.code === '23505') {
    // Evento repetido: se já foi processado, encerra; se falhou antes, tenta de novo.
    const { data: existing } = await admin
      .from('billing_events')
      .select('processed_at')
      .eq('provider', 'mercadopago')
      .eq('event_id', eventId)
      .maybeSingle();

    if (existing?.processed_at) {
      return Response.json({ ok: true, duplicate: true });
    }

    eventTracked = true;
  }

  async function finish(error: string | null) {
    if (!eventTracked || !admin) return;

    await admin
      .from('billing_events')
      .update({
        processed_at: error ? null : new Date().toISOString(),
        error,
      })
      .eq('provider', 'mercadopago')
      .eq('event_id', eventId);
  }

  let payment: Awaited<ReturnType<typeof getPayment>>;

  try {
    payment = await getPayment(dataId);
  } catch (error) {
    const message =
      error instanceof MercadoPagoError
        ? `Falha ao consultar pagamento (${error.status}).`
        : 'Falha ao consultar pagamento.';

    await finish(message);
    return Response.json({ error: message }, { status: 500 });
  }

  const reference = parseExternalReference(payment.external_reference);

  if (!reference) {
    await finish('external_reference inválido.');
    return Response.json({ ok: true, ignored: 'invalid-reference' });
  }

  const mapped = mapPaymentStatus(payment.status);
  const paidCents = Math.round(
    Number(payment.transaction_amount ?? 0) * 100,
  );
  const expectedCents = PLANS[reference.planId].priceCents;

  if (mapped === 'approved' && paidCents < expectedCents) {
    await finish('Valor pago menor que o preço do plano.');
    return Response.json({ ok: true, ignored: 'amount-mismatch' });
  }

  try {
    await recordPayment(admin, {
      userId: reference.userId,
      provider: 'mercadopago',
      providerPaymentId: String(payment.id),
      amountCents: paidCents,
      planId: reference.planId,
      status: mapped,
      method: payment.payment_method_id ?? null,
      description: `Mercado Pago · ${PLANS[reference.planId].name}`,
      paidAt: payment.date_approved ?? null,
      rawPayload: payment as unknown as Record<string, unknown>,
    });

    if (mapped === 'approved') {
      await activateSubscription(admin, {
        userId: reference.userId,
        planId: reference.planId,
        provider: 'mercadopago',
        providerRef: String(payment.id),
        extend: true,
      });
    }

    if (mapped === 'refunded') {
      const now = new Date().toISOString();
      await admin
        .from('subscriptions')
        .update({
          status: 'expired',
          current_period_end: now,
          canceled_at: now,
        })
        .eq('user_id', reference.userId)
        .eq('provider', 'mercadopago')
        .eq('provider_ref', String(payment.id));
    }

    await finish(null);
    return Response.json({ ok: true, status: mapped });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Falha ao gravar pagamento.';

    await finish(message);
    return Response.json({ error: 'Falha ao processar pagamento.' }, { status: 500 });
  }
}

export function GET() {
  return Response.json({ ok: true, endpoint: 'mercadopago-webhook' });
}
