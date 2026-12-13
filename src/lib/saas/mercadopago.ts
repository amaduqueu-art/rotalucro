import { createHmac, timingSafeEqual } from 'node:crypto';

import { isPaidPlan, PLANS, type PaidPlanId } from './plans';

const MP_API = 'https://api.mercadopago.com';

export class MercadoPagoError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = 'MercadoPagoError';
    this.status = status;
    this.detail = detail;
  }
}

export interface MercadoPagoPreference {
  id: string;
  init_point: string;
  sandbox_init_point?: string;
}

export interface MercadoPagoPayment {
  id: string | number;
  status: string;
  status_detail?: string;
  payment_method_id?: string;
  transaction_amount?: number;
  currency_id?: string;
  external_reference?: string | null;
  date_approved?: string | null;
  payer?: { email?: string | null };
}

export function getMercadoPagoAccessToken(): string | null {
  return process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() || null;
}

function requireAccessToken(): string {
  const token = getMercadoPagoAccessToken();
  if (!token) {
    throw new MercadoPagoError(
      'MERCADO_PAGO_ACCESS_TOKEN não configurado.',
      503,
    );
  }
  return token;
}

async function mpFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = requireAccessToken();
  const response = await fetch(`${MP_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  const text = await response.text();
  let parsed: unknown = null;

  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!response.ok) {
    throw new MercadoPagoError(
      `Mercado Pago respondeu ${response.status}.`,
      response.status,
      parsed,
    );
  }

  return parsed as T;
}

export interface CreatePreferenceInput {
  userId: string;
  email: string;
  planId: PaidPlanId;
  siteUrl: string;
  externalReference: string;
}

/** Cria um Checkout Pro (PIX/cartão) e devolve a URL de pagamento. */
export async function createPreference({
  userId,
  email,
  planId,
  siteUrl,
  externalReference,
}: CreatePreferenceInput): Promise<MercadoPagoPreference> {
  const plan = PLANS[planId];
  const isHttps = siteUrl.startsWith('https://');

  const body = {
    items: [
      {
        id: plan.id,
        title: `${plan.name} — RotaRendaComLucro`,
        description:
          plan.id === 'pro_annual'
            ? 'Acesso Pro por 12 meses (corridas ilimitadas e recursos premium).'
            : 'Acesso Pro por 30 dias (corridas ilimitadas e recursos premium).',
        quantity: 1,
        currency_id: 'BRL',
        unit_price: plan.priceCents / 100,
      },
    ],
    payer: { email },
    external_reference: externalReference,
    notification_url: `${siteUrl}/api/billing/webhook`,
    back_urls: {
      success: `${siteUrl}/assinatura?status=success`,
      pending: `${siteUrl}/assinatura?status=pending`,
      failure: `${siteUrl}/assinatura?status=failure`,
    },
    ...(isHttps ? { auto_return: 'approved' } : {}),
    statement_descriptor: 'ROTARENDACOMLUCRO',
    metadata: {
      user_id: userId,
      plan_id: planId,
      source: 'rotarrendacomlucro',
    },
  };

  return mpFetch<MercadoPagoPreference>('/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getPayment(paymentId: string): Promise<MercadoPagoPayment> {
  return mpFetch<MercadoPagoPayment>(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
  );
}

export function buildExternalReference(
  userId: string,
  planId: PaidPlanId,
  nonce: string,
): string {
  return `${userId}:${planId}:${nonce}`;
}

export interface ParsedExternalReference {
  userId: string;
  planId: PaidPlanId;
}

export function parseExternalReference(
  value: string | null | undefined,
): ParsedExternalReference | null {
  if (!value) return null;

  const [userId, planId] = value.split(':');
  if (!userId || !planId || !isPaidPlan(planId)) return null;

  return { userId, planId };
}

/**
 * Valida o header `x-signature` do Mercado Pago.
 * Manifest: `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`
 */
export function verifyWebhookSignature({
  signature,
  requestId,
  dataId,
  secret,
}: {
  signature: string | null;
  requestId: string | null;
  dataId: string | null;
  secret: string | null;
}): boolean {
  if (!secret) return true;
  if (!signature || !requestId || !dataId) return false;

  const parts = new Map(
    signature
      .split(',')
      .map((part) => part.trim().split('='))
      .filter((pair): pair is [string, string] => pair.length === 2),
  );

  const ts = parts.get('ts');
  const v1 = parts.get('v1');
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');

  const expectedBuffer = Buffer.from(expected, 'utf8');
  const receivedBuffer = Buffer.from(v1, 'utf8');

  if (expectedBuffer.length !== receivedBuffer.length) return false;

  return timingSafeEqual(expectedBuffer, receivedBuffer);
}

export type MappedPaymentStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'refunded'
  | 'canceled';

export function mapPaymentStatus(status: string): MappedPaymentStatus {
  switch (status) {
    case 'approved':
      return 'approved';
    case 'refunded':
    case 'charged_back':
      return 'refunded';
    case 'cancelled':
    case 'canceled':
      return 'canceled';
    case 'rejected':
      return 'rejected';
    default:
      return 'pending';
  }
}
