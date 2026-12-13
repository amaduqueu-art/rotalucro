'use client';

import {
  BadgeCheck,
  Crown,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { formatPlanPrice } from '@/lib/saas/plans';
import { cn, getErrorMessage } from '@/lib/utils';

interface AdminUser {
  id: string;
  email: string;
  fullName: string | null;
  role: 'user' | 'admin';
  plan: 'free' | 'pro';
  isPro: boolean;
  planLabel: string;
  source: string;
  trialEndsAt: string | null;
  proUntil: string | null;
  ridesThisMonth: number;
  remainingRides: number | null;
  createdAt: string;
  subscription: {
    planId: string;
    status: string;
    provider: string;
    currentPeriodEnd: string | null;
    canceledAt: string | null;
  } | null;
}

interface PendingPayment {
  id: string;
  userId: string | null;
  email: string | null;
  planId: string;
  amountCents: number;
  description: string | null;
  createdAt: string;
}

interface Overview {
  stats: {
    totalUsers: number;
    proUsers: number;
    freeUsers: number;
    trialUsers: number;
    adminUsers: number;
    activeSubscriptions: number;
    revenueThisMonthCents: number;
    pendingManualCount: number;
  };
  recentUsers: AdminUser[];
  pendingPayments: PendingPayment[];
  generatedAt: string;
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function sourceLabel(source: string): string {
  switch (source) {
    case 'admin':
      return 'Admin';
    case 'subscription':
      return 'Assinatura';
    case 'comp':
      return 'Cortesia';
    case 'trial':
      return 'Teste';
    default:
      return 'Grátis';
  }
}

export function AdminPanel() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionKey, setActionKey] = useState<string | null>(null);
  const [grantUser, setGrantUser] = useState<AdminUser | null>(null);
  const [grantDays, setGrantDays] = useState(30);
  const [granting, setGranting] = useState(false);

  const loadOverview = useCallback(async () => {
    const response = await fetch('/api/admin/overview', {
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => null)) as
      | (Overview & { error?: string })
      | null;

    if (!response.ok || !payload || !('stats' in payload)) {
      throw new Error(payload?.error ?? 'Falha ao carregar o painel.');
    }

    setOverview(payload);
  }, []);

  const loadUsers = useCallback(async (search = '') => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());

    const response = await fetch(`/api/admin/users?${params.toString()}`, {
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => null)) as
      | { users?: AdminUser[]; error?: string }
      | null;

    if (!response.ok || !payload?.users) {
      throw new Error(payload?.error ?? 'Falha ao carregar as contas.');
    }

    setUsers(payload.users);
  }, []);

  const reload = useCallback(async () => {
    await Promise.all([loadOverview(), loadUsers(query)]);
  }, [loadOverview, loadUsers, query]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);

      try {
        await Promise.all([loadOverview(), loadUsers('')]);
      } catch (cause) {
        if (!cancelled) {
          setError(
            getErrorMessage(cause, 'Não foi possível carregar o painel.'),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadOverview, loadUsers]);

  const stats = overview?.stats;

  const statCards = useMemo(
    () =>
      stats
        ? [
            {
              label: 'Contas',
              value: stats.totalUsers,
              detail: `${stats.adminUsers} administrador(es)`,
              icon: Users,
            },
            {
              label: 'Pro ativos',
              value: stats.proUsers,
              detail: `${stats.trialUsers} em teste`,
              icon: Crown,
            },
            {
              label: 'Assinaturas pagas',
              value: stats.activeSubscriptions,
              detail: `${stats.freeUsers} no grátis`,
              icon: BadgeCheck,
            },
            {
              label: 'Receita no mês',
              value: formatPlanPrice(stats.revenueThisMonthCents),
              detail: 'Pagamentos aprovados',
              icon: Wallet,
            },
            {
              label: 'PIX pendentes',
              value: stats.pendingManualCount,
              detail: 'Aguardando conferência',
              icon: TrendingUp,
            },
          ]
        : [],
    [stats],
  );

  async function runAction(
    action: string,
    body: Record<string, unknown>,
    label: string,
  ) {
    const key = `${action}:${body.userId ?? body.paymentId ?? ''}`;
    setActionKey(key);

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; error?: string }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? 'Falha na ação.');
      }

      toast.success(label, { description: payload?.message });
      await reload();
      return true;
    } catch (cause) {
      toast.error('Ação não concluída', {
        description: getErrorMessage(cause, 'Tente novamente.'),
      });
      return false;
    } finally {
      setActionKey(null);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearching(true);

    try {
      await loadUsers(query);
    } catch (cause) {
      toast.error('Busca falhou', {
        description: getErrorMessage(cause, 'Tente novamente.'),
      });
    } finally {
      setSearching(false);
    }
  }

  async function handleGrant() {
    if (!grantUser) return;
    setGranting(true);

    const ok = await runAction(
      'grant-pro',
      { userId: grantUser.id, days: grantDays },
      `Pro liberado para ${grantUser.email}`,
    );

    setGranting(false);
    if (ok) setGrantUser(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Carregando contas, assinaturas e pagamentos...
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-300 bg-red-50 p-5 text-sm text-red-950 dark:border-red-700/60 dark:bg-red-950/40 dark:text-red-100"
      >
        <p className="font-bold">Não foi possível abrir o painel</p>
        <p className="mt-1">{error}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => {
            setLoading(true);
            setError(null);
            void Promise.all([loadOverview(), loadUsers(query)])
              .catch((cause) =>
                setError(getErrorMessage(cause, 'Falha ao recarregar.')),
              )
              .finally(() => setLoading(false));
          }}
        >
          <RefreshCw aria-hidden="true" />
          Tentar de novo
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Atualizado em {formatDate(overview?.generatedAt ?? null)}. O
          administrador enxerga todas as contas; motoristas veem apenas as
          próprias corridas.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void reload().catch((cause) =>
              toast.error('Falha ao atualizar', {
                description: getErrorMessage(cause, 'Tente novamente.'),
              }),
            );
          }}
        >
          <RefreshCw aria-hidden="true" />
          Atualizar
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border bg-card p-4 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  {card.label}
                </p>
                <Icon className="size-4 text-accent" aria-hidden="true" />
              </div>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {card.value}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {card.detail}
              </p>
            </div>
          );
        })}
      </div>

      <section aria-labelledby="pix-pendentes" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="pix-pendentes" className="text-lg font-extrabold">
            PIX manuais aguardando aprovação
          </h2>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-muted-foreground">
            {overview?.pendingPayments.length ?? 0}
          </span>
        </div>

        {overview && overview.pendingPayments.length === 0 ? (
          <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground shadow-card">
            Nenhum PIX manual pendente. As solicitações aparecem aqui quando o
            motorista gera o código em Assinatura.
          </p>
        ) : (
          <div className="space-y-2">
            {overview?.pendingPayments.map((payment) => {
              const key = `approve-payment:${payment.id}`;
              const busy = actionKey === key;
              return (
                <article
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 shadow-card"
                >
                  <div className="min-w-0">
                    <p className="font-bold">
                      {payment.email ?? 'Usuário sem e-mail'} ·{' '}
                      {formatPlanPrice(payment.amountCents)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {payment.description ?? 'PIX manual'} ·{' '}
                      {formatDate(payment.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="accent"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          'approve-payment',
                          { paymentId: payment.id },
                          'Pagamento aprovado',
                        )
                      }
                    >
                      {busy ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <BadgeCheck aria-hidden="true" />
                      )}
                      Aprovar
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          'reject-payment',
                          { paymentId: payment.id },
                          'Pagamento recusado',
                        )
                      }
                    >
                      <XCircle aria-hidden="true" />
                      Recusar
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="contas" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="contas" className="text-lg font-extrabold">
              Contas de motoristas
            </h2>
            <p className="text-xs text-muted-foreground">
              {users.length} conta(s) nesta lista · exibindo até 200.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex w-full gap-2 sm:w-auto">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por e-mail..."
              aria-label="Buscar conta por e-mail"
              className="h-11 sm:w-64"
            />
            <Button type="submit" variant="outline" disabled={searching}>
              {searching ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Search aria-hidden="true" />
              )}
              Buscar
            </Button>
          </form>
        </div>

        {users.length === 0 ? (
          <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground shadow-card">
            Nenhuma conta encontrada.
          </p>
        ) : (
          <div className="space-y-2">
            {users.map((account) => {
              const revokeKey = `revoke-pro:${account.id}`;
              const roleKey = `promote:${account.id}`;
              const demoteKey = `demote:${account.id}`;
              const trialKey = `reset-trial:${account.id}`;

              return (
                <article
                  key={account.id}
                  className="rounded-2xl border bg-card p-4 shadow-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-bold">
                        <span className="break-all">{account.email}</span>
                        {account.role === 'admin' ? (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-foreground">
                            Admin
                          </span>
                        ) : null}
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide',
                            account.isPro
                              ? 'bg-accent/15 text-accent'
                              : 'bg-secondary text-muted-foreground',
                          )}
                        >
                          {account.planLabel}
                        </span>
                        <span className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                          {sourceLabel(account.source)}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Criada em {formatDate(account.createdAt)} ·{' '}
                        {account.ridesThisMonth} corrida(s) no mês
                        {account.subscription?.currentPeriodEnd
                          ? ` · até ${formatDate(
                              account.subscription.currentPeriodEnd,
                            )}`
                          : ''}
                        {account.trialEndsAt
                          ? ` · teste até ${formatDate(account.trialEndsAt)}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setGrantDays(30);
                          setGrantUser(account);
                        }}
                      >
                        <Crown aria-hidden="true" />
                        Dar Pro
                      </Button>

                      {account.isPro ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionKey === revokeKey}
                          onClick={() =>
                            void runAction(
                              'revoke-pro',
                              { userId: account.id },
                              'Pro revogado',
                            )
                          }
                        >
                          {actionKey === revokeKey ? (
                            <Loader2 className="animate-spin" aria-hidden="true" />
                          ) : (
                            <ShieldOff aria-hidden="true" />
                          )}
                          Revogar
                        </Button>
                      ) : null}

                      <Button
                        variant="outline"
                        size="sm"
                        disabled={actionKey === trialKey}
                        onClick={() =>
                          void runAction(
                            'reset-trial',
                            { userId: account.id, days: 7 },
                            'Teste reiniciado',
                          )
                        }
                      >
                        {actionKey === trialKey ? (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        ) : (
                          <RefreshCw aria-hidden="true" />
                        )}
                        Teste 7d
                      </Button>

                      {account.role === 'admin' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionKey === demoteKey}
                          onClick={() =>
                            void runAction(
                              'demote',
                              { userId: account.id },
                              'Administrador rebaixado',
                            )
                          }
                        >
                          {actionKey === demoteKey ? (
                            <Loader2 className="animate-spin" aria-hidden="true" />
                          ) : (
                            <ShieldOff aria-hidden="true" />
                          )}
                          Remover admin
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionKey === roleKey}
                          onClick={() =>
                            void runAction(
                              'promote',
                              { userId: account.id },
                              'Novo administrador',
                            )
                          }
                        >
                          {actionKey === roleKey ? (
                            <Loader2 className="animate-spin" aria-hidden="true" />
                          ) : (
                            <ShieldCheck aria-hidden="true" />
                          )}
                          Tornar admin
                        </Button>
                      )}
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] font-mono text-muted-foreground">
                    {account.id}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border bg-card p-4 shadow-card">
          <h2 className="flex items-center gap-2 text-sm font-extrabold">
            <UserRound className="size-4 text-accent" aria-hidden="true" />
            Cadastros recentes
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {(overview?.recentUsers ?? []).map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-2 border-b pb-2 last:border-0 last:pb-0"
              >
                <span className="min-w-0 break-all">{account.email}</span>
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                  {account.planLabel}
                </span>
              </li>
            ))}
            {overview?.recentUsers.length === 0 ? (
              <li className="text-xs text-muted-foreground">
                Nenhum cadastro ainda.
              </li>
            ) : null}
          </ul>
        </section>

        <section className="rounded-2xl border bg-card p-4 shadow-card">
          <h2 className="flex items-center gap-2 text-sm font-extrabold">
            <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
            Como o acesso funciona
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted-foreground">
            <li>
              <strong className="text-foreground">Dar Pro</strong> libera uma
              cortesia por dias (não cobra o motorista).
            </li>
            <li>
              <strong className="text-foreground">Aprovar PIX</strong> confirma o
              pagamento manual e libera o Pro pelo período do plano.
            </li>
            <li>
              <strong className="text-foreground">Tornar admin</strong> dá acesso
              total a este painel. O e-mail do dono é sempre admin.
            </li>
            <li>
              Assinaturas pagas pelo Mercado Pago são ativadas pelo webhook, sem
              ação manual.
            </li>
          </ul>
        </section>
      </div>

      <Modal
        open={Boolean(grantUser)}
        onClose={() => {
          if (!granting) setGrantUser(null);
        }}
        title="Liberar Pro manualmente"
        description={
          grantUser
            ? `Conceda acesso Pro para ${grantUser.email}. A cortesia expira sozinha.`
            : undefined
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[30, 90, 180, 365].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setGrantDays(days)}
                className={cn(
                  'min-h-[44px] rounded-full border px-3 text-sm font-bold transition-colors',
                  grantDays === days
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'bg-card text-muted-foreground hover:bg-secondary',
                )}
              >
                {days} dias
              </button>
            ))}
          </div>

          <label className="block text-sm">
            <span className="font-bold">Dias de acesso</span>
            <Input
              type="number"
              min={1}
              max={3650}
              value={grantDays}
              onChange={(event) => {
                const value = Number(event.target.value);
                setGrantDays(
                  Number.isFinite(value)
                    ? Math.min(Math.max(Math.trunc(value), 1), 3650)
                    : 30,
                );
              }}
              className="mt-1"
            />
          </label>

          <div className="grid gap-2">
            <Button
              variant="accent"
              size="lg"
              onClick={() => void handleGrant()}
              disabled={granting}
            >
              {granting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Crown aria-hidden="true" />
              )}
              {granting ? 'Liberando...' : `Liberar ${grantDays} dias`}
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setGrantUser(null)}
              disabled={granting}
            >
              Cancelar
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
