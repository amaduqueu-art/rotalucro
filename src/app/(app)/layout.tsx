import { redirect } from 'next/navigation';

import { BottomNav } from '@/components/bottom-nav';
import { ConfigNotice } from '@/components/config-notice';
import { EntitlementsProvider } from '@/components/entitlements-provider';
import { PlanBanner } from '@/components/plan-banner';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { VoiceAssistant } from '@/components/voice-assistant';
import { getAdminEmails } from '@/lib/saas/admin';
import { computeEntitlements, type Entitlements } from '@/lib/saas/entitlements';
import { getEntitlementsForUser } from '@/lib/saas/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

/**
 * Shell das telas protegidas: cabeçalho, rodapé, navegação inferior e o
 * provedor de plano (free/pro/admin) usado pelos gates de recursos.
 */
export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const supabase = createClient();

  let email = 'motorista';
  let entitlements: Entitlements;

  if (supabase) {
    let user = null;

    try {
      const result = await supabase.auth.getUser();
      user = result.data.user;
    } catch {
      user = null;
    }

    if (!user) {
      redirect('/entrar');
    }

    email = user.email ?? 'motorista';
    entitlements = await getEntitlementsForUser(supabase, user);
  } else {
    // Sem Supabase configurado não há dados nem cobrança: o ConfigNotice
    // explica o passo a passo e o shell continua renderizando.
    entitlements = computeEntitlements({
      userId: '',
      email,
      profile: null,
      subscription: null,
      ridesThisMonth: 0,
      adminEmails: getAdminEmails(),
      schemaReady: false,
    });
  }

  return (
    <EntitlementsProvider initial={entitlements}>
      <SiteHeader
        email={email}
        planLabel={entitlements.planLabel}
        isPro={entitlements.isPro}
        isAdmin={entitlements.isAdmin}
      />
      <main
        id="conteudo"
        className="container flex-1 pb-28 pt-6 md:pb-16 md:pt-10"
      >
        <ConfigNotice />
        {entitlements.isAdmin && !entitlements.schemaReady ? (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-sky-300 bg-sky-50 p-4 text-sm text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-100"
          >
            <p className="font-bold">SaaS 3.0 ainda não ativado no banco</p>
            <p className="mt-1 leading-relaxed">
              Execute <code className="font-mono">supabase/migration-3.0-saas.sql</code>{' '}
              no SQL Editor do Supabase para liberar assinaturas, limite do plano
              gratuito e o painel administrativo.
            </p>
          </div>
        ) : null}
        <PlanBanner />
        {children}
      </main>
      <SiteFooter />
      <BottomNav />
      <VoiceAssistant />
    </EntitlementsProvider>
  );
}
