import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AdminPanel } from '@/components/admin-panel';
import { getEntitlementsForUser } from '@/lib/saas/server';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Administração',
};

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const supabase = createClient();

  if (!supabase) {
    return (
      <div className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground shadow-card">
        Configure o Supabase para abrir o painel administrativo.
      </div>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/entrar');
  }

  const entitlements = await getEntitlementsForUser(supabase, user);

  if (!entitlements.isAdmin) {
    redirect('/painel');
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight">
          Administração do SaaS
          <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-primary-foreground">
            {entitlements.planLabel}
          </span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Todas as contas, assinaturas e pagamentos em um só lugar. Você decide
          quem recebe Pro, quem é administrador e quais PIX foram pagos.
        </p>
      </header>

      <AdminPanel />
    </div>
  );
}
