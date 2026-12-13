import type { NextRequest } from 'next/server';

import { jsonError, requireUser } from '@/lib/saas/api-auth';
import { createPendingPayment } from '@/lib/saas/activation';
import { getManualPixConfig } from '@/lib/saas/config';
import { isPaidPlan, PLANS } from '@/lib/saas/plans';
import { buildPixPayload, createPixTxid } from '@/lib/pix';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface ManualRequestBody {
  planId?: unknown;
  note?: unknown;
}

/**
 * Cria uma solicitação de ativação por PIX manual e devolve o BR Code.
 * O administrador confere o comprovante e libera o Pro no painel /admin.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as
    | ManualRequestBody
    | null;
  const rawPlan = String(body?.planId ?? 'pro_monthly');

  if (!isPaidPlan(rawPlan)) {
    return jsonError('Escolha o plano Pro mensal ou anual.', 400, {
      code: 'INVALID_PLAN',
    });
  }

  const pix = getManualPixConfig();

  if (!pix.configured) {
    return jsonError(
      'O PIX manual ainda não foi configurado pelo administrador. Fale com o suporte.',
      503,
      { code: 'MANUAL_PIX_NOT_CONFIGURED' },
    );
  }

  const admin = createAdminClient();

  if (!admin) {
    return jsonError(
      'Configure SUPABASE_SERVICE_ROLE_KEY para registrar solicitações.',
      503,
      { code: 'SERVICE_ROLE_MISSING' },
    );
  }

  const plan = PLANS[rawPlan];
  const txid = createPixTxid('SAAS');

  let copyPaste: string;

  try {
    copyPaste = buildPixPayload({
      amount: plan.priceCents / 100,
      txid,
      key: pix.key,
      keyType: pix.keyType,
      merchantName: pix.merchantName,
      merchantCity: pix.merchantCity,
    });
  } catch {
    return jsonError(
      'A chave PIX do administrador está inválida. Fale com o suporte.',
      503,
      { code: 'MANUAL_PIX_INVALID' },
    );
  }

  const note =
    typeof body?.note === 'string' ? body.note.trim().slice(0, 280) : '';

  try {
    const payment = await createPendingPayment(admin, {
      userId: auth.user.id,
      provider: 'manual',
      planId: rawPlan,
      amountCents: plan.priceCents,
      providerPreferenceId: `pix:${txid}`,
      method: 'pix',
      description: [
        `PIX manual · ${plan.name}`,
        `txid ${txid}`,
        note ? `obs: ${note}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    });

    return Response.json({
      paymentId: payment.id,
      txid,
      planId: rawPlan,
      amountCents: plan.priceCents,
      copyPaste,
      pixKey: pix.key,
      pixKeyType: pix.keyType,
      merchantName: pix.merchantName,
      whatsapp: pix.whatsapp,
    });
  } catch {
    return jsonError(
      'Execute a migração 3.0 no Supabase para registrar pagamentos.',
      503,
      { code: 'SCHEMA_NOT_READY' },
    );
  }
}
