import assert from 'node:assert/strict';

import {
  annualSavingsPercent,
  formatPlanPrice,
  FREE_RIDE_LIMIT,
  monthlyEquivalent,
  PLANS,
  planDurationDays,
} from '../src/lib/saas/plans';
import {
  can,
  computeEntitlements,
  daysUntil,
  featureSet,
  nextMonthStart,
} from '../src/lib/saas/entitlements';
import { isRideLimitError, RIDE_LIMIT_ERROR } from '../src/lib/saas/errors';
import type {
  Profile,
  Subscription,
} from '../src/lib/supabase/types';

let failures = 0;

function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`OK   ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${name}`);
    console.error(' ', error instanceof Error ? error.message : error);
  }
}

const NOW = new Date('2026-11-30T12:00:00.000Z');

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    email: 'motorista@exemplo.com',
    full_name: 'Motorista',
    role: 'user',
    plan: 'free',
    trial_ends_at: null,
    pro_until: null,
    created_at: NOW.toISOString(),
    updated_at: NOW.toISOString(),
    ...overrides,
  };
}

function makeSubscription(
  overrides: Partial<Subscription> = {},
): Subscription {
  return {
    id: 'sub-1',
    user_id: 'user-1',
    plan_id: 'pro_monthly',
    status: 'active',
    provider: 'mercadopago',
    provider_ref: null,
    started_at: NOW.toISOString(),
    current_period_end: new Date(
      NOW.getTime() + 20 * 86_400_000,
    ).toISOString(),
    canceled_at: null,
    created_at: NOW.toISOString(),
    updated_at: NOW.toISOString(),
    ...overrides,
  };
}

function entitlementsFor(
  profile: Profile | null,
  subscription: Subscription | null,
  ridesThisMonth = 0,
  adminEmails: readonly string[] = [],
) {
  return computeEntitlements({
    userId: 'user-1',
    email: profile?.email ?? 'motorista@exemplo.com',
    profile,
    subscription,
    ridesThisMonth,
    now: NOW,
    adminEmails,
    schemaReady: true,
  });
}

check('plano gratuito tem 30 corridas e recurso Pro bloqueado', () => {
  const ent = entitlementsFor(null, null, 4);
  assert.equal(ent.isPro, false);
  assert.equal(ent.planId, 'free');
  assert.equal(ent.rideLimit, FREE_RIDE_LIMIT);
  assert.equal(ent.ridesThisMonth, 4);
  assert.equal(ent.remainingRides, FREE_RIDE_LIMIT - 4);
  assert.equal(ent.features.voiceAssistant, false);
  assert.equal(ent.features.csvExport, false);
});

check('limite gratuito nunca fica negativo', () => {
  const ent = entitlementsFor(null, null, FREE_RIDE_LIMIT + 5);
  assert.equal(ent.remainingRides, 0);
});

check('teste Pro ativo libera todos os recursos', () => {
  const ent = entitlementsFor(
    makeProfile({
      trial_ends_at: new Date(NOW.getTime() + 3 * 86_400_000).toISOString(),
    }),
    null,
  );
  assert.equal(ent.isPro, true);
  assert.equal(ent.source, 'trial');
  assert.equal(ent.rideLimit, null);
  assert.equal(ent.remainingRides, null);
  assert.equal(can(ent, 'voiceAssistant'), true);
  assert.equal(can(ent, 'csvExport'), true);
});

check('teste Pro expirado volta ao gratuito', () => {
  const ent = entitlementsFor(
    makeProfile({
      trial_ends_at: new Date(NOW.getTime() - 86_400_000).toISOString(),
    }),
    null,
  );
  assert.equal(ent.isPro, false);
  assert.equal(ent.source, 'free');
});

check('cortesia pro_until no futuro libera o Pro', () => {
  const ent = entitlementsFor(
    makeProfile({
      pro_until: new Date(NOW.getTime() + 90 * 86_400_000).toISOString(),
    }),
    null,
  );
  assert.equal(ent.isPro, true);
  assert.equal(ent.source, 'comp');
  assert.equal(ent.planId, 'manual');
});

check('assinatura ativa no Mercado Pago libera o Pro', () => {
  const ent = entitlementsFor(null, makeSubscription({ plan_id: 'pro_annual' }));
  assert.equal(ent.isPro, true);
  assert.equal(ent.source, 'subscription');
  assert.equal(ent.planId, 'pro_annual');
  assert.equal(ent.planLabel, 'Pro anual');
});

check('assinatura vencida não libera o Pro', () => {
  const ent = entitlementsFor(
    null,
    makeSubscription({
      current_period_end: new Date(NOW.getTime() - 86_400_000).toISOString(),
    }),
  );
  assert.equal(ent.isPro, false);
});

check('cancelada mas dentro do período ainda é Pro', () => {
  const ent = entitlementsFor(
    null,
    makeSubscription({ status: 'canceled' }),
  );
  assert.equal(ent.isPro, true);
});

check('e-mail em ADMIN_EMAILS vira administrador e Pro', () => {
  const ent = entitlementsFor(null, null, 100, ['outro@exemplo.com', 'MOTORISTA@exemplo.com ']);
  assert.equal(ent.isAdmin, true);
  assert.equal(ent.isPro, true);
  assert.equal(ent.source, 'admin');
  assert.equal(ent.rideLimit, null);
});

check('perfil com role admin vira administrador', () => {
  const ent = entitlementsFor(makeProfile({ role: 'admin' }), null);
  assert.equal(ent.isAdmin, true);
  assert.equal(ent.isPro, true);
});

check('featureSet liga todos os recursos somente no Pro', () => {
  const free = featureSet(false);
  const pro = featureSet(true);
  for (const key of Object.keys(free) as Array<keyof typeof free>) {
    assert.equal(free[key], false);
    assert.equal(pro[key], true);
  }
});

check('preços dos planos conferem', () => {
  assert.equal(PLANS.pro_monthly.priceCents, 1990);
  assert.equal(PLANS.pro_annual.priceCents, 14900);
  assert.match(formatPlanPrice(PLANS.pro_monthly.priceCents), /19,90/);
  assert.equal(planDurationDays('pro_monthly'), 30);
  assert.equal(planDurationDays('pro_annual'), 365);
});

check('equivalente mensal e desconto do plano anual', () => {
  assert.equal(monthlyEquivalent(PLANS.pro_annual), 1225);
  assert.equal(annualSavingsPercent(), 38);
});

check('erro de limite é reconhecido em string e objeto', () => {
  assert.equal(isRideLimitError(RIDE_LIMIT_ERROR), true);
  assert.equal(
    isRideLimitError(new Error(`new row violates ${RIDE_LIMIT_ERROR}`)),
    true,
  );
  assert.equal(isRideLimitError({ message: RIDE_LIMIT_ERROR }), true);
  assert.equal(isRideLimitError('outro erro'), false);
  assert.equal(isRideLimitError(null), false);
});

check('daysUntil e nextMonthStart são estáveis', () => {
  const future = new Date(NOW.getTime() + 10 * 86_400_000).toISOString();
  assert.equal(daysUntil(future, NOW), 10);
  assert.equal(daysUntil(null, NOW), null);
  assert.equal(nextMonthStart(NOW).getMonth(), 11);
  assert.equal(nextMonthStart(NOW).getDate(), 1);
});

if (failures > 0) {
  console.error(`\n${failures} teste(s) falharam.`);
  process.exit(1);
}

console.log('\nTodos os testes de SaaS passaram.');
