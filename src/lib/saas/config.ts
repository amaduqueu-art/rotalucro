import { BRAND } from '@/lib/brand';
import type { PixKeyType } from '@/lib/supabase/types';

/** URL pública do site (links de retorno, webhook e metadados). */
export function getSiteUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.SITE_URL?.trim();

  if (explicit) return explicit.replace(/\/+$/, '');

  const vercel =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();

  if (vercel) {
    return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  return 'http://localhost:3000';
}

export function isMercadoPagoConfigured(): boolean {
  return Boolean(process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim());
}

export type BillingMode = 'mercadopago' | 'manual';

export function getBillingMode(): BillingMode {
  return isMercadoPagoConfigured() ? 'mercadopago' : 'manual';
}

export interface ManualPixConfig {
  configured: boolean;
  key: string;
  keyType: PixKeyType;
  merchantName: string;
  merchantCity: string;
  whatsapp: string | null;
}

const PIX_KEY_TYPES: readonly PixKeyType[] = [
  'CPF',
  'CNPJ',
  'EMAIL',
  'TELEFONE',
  'ALEATORIA',
];

/**
 * PIX de recebimento do SaaS (não confundir com a chave pessoal que cada
 * motorista cadastra para cobrar o passageiro).
 */
export function getManualPixConfig(): ManualPixConfig {
  const rawType = (process.env.MANUAL_PIX_KEY_TYPE ?? 'EMAIL').toUpperCase();
  const keyType = PIX_KEY_TYPES.includes(rawType as PixKeyType)
    ? (rawType as PixKeyType)
    : 'EMAIL';

  const whatsapp = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.replace(/\D/g, '') ?? '';

  return {
    configured: Boolean(process.env.MANUAL_PIX_KEY?.trim()),
    key: process.env.MANUAL_PIX_KEY?.trim() ?? '',
    keyType,
    merchantName: process.env.MANUAL_PIX_NAME?.trim() || BRAND.owner,
    merchantCity: process.env.MANUAL_PIX_CITY?.trim() || 'BRASIL',
    whatsapp: whatsapp || null,
  };
}
