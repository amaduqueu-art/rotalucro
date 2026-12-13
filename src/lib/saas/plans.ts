/**
 * Planos comerciais do RotaRendaComLucro.
 *
 * Este arquivo é puro (sem acesso a banco ou servidor) e pode ser importado
 * tanto por Server Components quanto por componentes client.
 */

export const FREE_RIDE_LIMIT = 30;
export const TRIAL_DAYS = 7;

export type PaidPlanId = 'pro_monthly' | 'pro_annual';
export type PlanViewId = 'free' | PaidPlanId | 'manual';

export interface PlanFeature {
  label: string;
  /** Texto curto usado nos cards; também serve de comparativo. */
  detail: string;
  free: boolean;
  pro: boolean;
}

export interface Plan {
  id: PlanViewId;
  name: string;
  shortName: string;
  description: string;
  /** Valor em centavos para evitar erro de ponto flutuante. */
  priceCents: number;
  /** Dias somados ao período a cada pagamento aprovado. */
  durationDays: number | null;
  intervalLabel: string | null;
  badge: string | null;
  highlight: boolean;
  ctaLabel: string;
}

export const PLANS: Record<PlanViewId, Plan> = {
  free: {
    id: 'free',
    name: 'Gratuito',
    shortName: 'Grátis',
    description: 'Para começar a organizar o caixa sem pagar nada.',
    priceCents: 0,
    durationDays: null,
    intervalLabel: null,
    badge: null,
    highlight: false,
    ctaLabel: 'Começar grátis',
  },
  pro_monthly: {
    id: 'pro_monthly',
    name: 'Pro mensal',
    shortName: 'Pro',
    description: 'Tudo liberado, mês a mês, cancele quando quiser.',
    priceCents: 1990,
    durationDays: 30,
    intervalLabel: 'por mês',
    badge: 'Mais popular',
    highlight: true,
    ctaLabel: 'Assinar Pro mensal',
  },
  pro_annual: {
    id: 'pro_annual',
    name: 'Pro anual',
    shortName: 'Pro anual',
    description: 'Dois meses de economia para quem roda o ano inteiro.',
    priceCents: 14900,
    durationDays: 365,
    intervalLabel: 'por ano',
    badge: 'Economize 38%',
    highlight: false,
    ctaLabel: 'Assinar Pro anual',
  },
  manual: {
    id: 'manual',
    name: 'Pro cortesia',
    shortName: 'Cortesia',
    description: 'Acesso Pro concedido manualmente pelo administrador.',
    priceCents: 0,
    durationDays: null,
    intervalLabel: null,
    badge: null,
    highlight: false,
    ctaLabel: 'Cortesia',
  },
};

export const PAID_PLANS: readonly Plan[] = [
  PLANS.pro_monthly,
  PLANS.pro_annual,
];

export const FREE_FEATURES: readonly string[] = [
  `${FREE_RIDE_LIMIT} corridas por mês`,
  'Painel de lucro, despesas e KM',
  'Histórico e abastecimentos',
  'PIX por QR Code para o passageiro',
  'Tema claro e escuro',
];

export const PRO_FEATURES: readonly string[] = [
  'Corridas ilimitadas',
  'Assistente de voz e ditado',
  'Rota no mapa por corrida',
  'Exportação do histórico em CSV',
  'Suporte prioritário',
];

export const PLAN_FEATURES: readonly PlanFeature[] = [
  {
    label: 'Corridas por mês',
    detail: `${FREE_RIDE_LIMIT} no grátis · ilimitadas no Pro`,
    free: true,
    pro: true,
  },
  {
    label: 'Painel de lucro e KM',
    detail: 'Faturamento, despesas, lucro e rendimento',
    free: true,
    pro: true,
  },
  {
    label: 'Abastecimento rateado',
    detail: 'Custo dividido entre as corridas seguintes',
    free: true,
    pro: true,
  },
  {
    label: 'PIX com QR Code',
    detail: 'Cobre o passageiro com a sua chave',
    free: true,
    pro: true,
  },
  {
    label: 'Assistente de voz',
    detail: 'Pergunte o lucro e registre por comando falado',
    free: false,
    pro: true,
  },
  {
    label: 'Rota no mapa',
    detail: 'Captura GPS e revisita o trajeto salvo',
    free: false,
    pro: true,
  },
  {
    label: 'Exportar CSV',
    detail: 'Leve o histórico para o Excel ou contador',
    free: false,
    pro: true,
  },
  {
    label: 'Suporte prioritário',
    detail: 'Atendimento direto com o desenvolvedor',
    free: false,
    pro: true,
  },
];

export function getPlan(id: string): Plan | null {
  return (PLANS as Record<string, Plan>)[id] ?? null;
}

export function isPaidPlan(id: string): id is PaidPlanId {
  return id === 'pro_monthly' || id === 'pro_annual';
}

/** Duração em dias usada para renovar a assinatura após um pagamento. */
export function planDurationDays(id: string): number {
  return isPaidPlan(id) ? (PLANS[id].durationDays ?? 30) : 30;
}

/** R$ 19,90 — usado em textos e e-mails. */
export function formatPlanPrice(priceCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(priceCents / 100);
}

/** Equivalente mensal do plano anual (R$ 12,42/mês). */
export function monthlyEquivalent(plan: Plan): number | null {
  if (!plan.durationDays || plan.durationDays <= 0) return null;
  return Math.round((plan.priceCents / plan.durationDays) * 30);
}

export function annualSavingsPercent(): number {
  const monthlyYear = PLANS.pro_monthly.priceCents * 12;
  if (monthlyYear <= 0) return 0;
  return Math.round(
    ((monthlyYear - PLANS.pro_annual.priceCents) / monthlyYear) * 100,
  );
}
