-- =============================================================================
-- RotaRendaComLucro 3.0 — SaaS: planos, assinaturas, cobrança e administração
-- =============================================================================
-- COMO USAR
--   Supabase → SQL Editor → New query → cole TODO este arquivo → Run.
--   O script é reexecutável e preserva corridas, abastecimentos e perfis PIX.
--
-- O que este script cria:
--   1. `profiles`        — papel (user/admin), plano, teste e cortesia.
--   2. `subscriptions`   — assinatura Pro (Mercado Pago ou manual).
--   3. `billing_payments`— histórico de cobranças (PIX/cartão/manual).
--   4. `billing_events`  — log idempotente de webhooks.
--   5. `audit_log`       — auditoria das ações do administrador.
--   6. Trigger de novo usuário + backfill de contas existentes.
--   7. Trigger que aplica o limite de 30 corridas/mês no plano gratuito.
--   8. RLS: cada usuário vê o próprio perfil/assinatura/pagamentos; somente
--      administradores veem todos. Escritas acontecem via service role
--      (webhook e painel admin), nunca pelo navegador.
--
-- IMPORTANTE
--   • Troque/estenda a lista `v_admin_emails` abaixo pelo e-mail do dono.
--   • O app também reconhece administradores pela variável ADMIN_EMAILS.
-- =============================================================================

create extension if not exists pgcrypto;

-- Lista usada para promover automaticamente o dono da conta.
-- (Também configurável em .env.local / Vercel por ADMIN_EMAILS.)
do $$
declare
  v_admin_emails text[] := array['amaduqueu@gmail.com'];
begin
  -- Marcador de migração: evita conceder Pro novamente a cada execução.
  create table if not exists public.app_migrations (
    id          text primary key,
    applied_at  timestamptz not null default now()
  );

  -- ---------------------------------------------------------------------------
  -- 1. Perfis
  -- ---------------------------------------------------------------------------
  create table if not exists public.profiles (
    id             uuid primary key references auth.users (id) on delete cascade,
    email          text not null default '',
    full_name      text,
    role           text not null default 'user'
                   check (role in ('user', 'admin')),
    plan           text not null default 'free'
                   check (plan in ('free', 'pro')),
    -- Teste grátis do Pro (7 dias por padrão, definido no trigger).
    trial_ends_at  timestamptz,
    -- Cortesia/legado: Pro garantido até esta data, sem cobrança.
    pro_until      timestamptz,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now()
  );

  alter table public.profiles add column if not exists email text not null default '';
  alter table public.profiles add column if not exists full_name text;
  alter table public.profiles add column if not exists role text not null default 'user';
  alter table public.profiles add column if not exists plan text not null default 'free';
  alter table public.profiles add column if not exists trial_ends_at timestamptz;
  alter table public.profiles add column if not exists pro_until timestamptz;
  alter table public.profiles add column if not exists created_at timestamptz not null default now();
  alter table public.profiles add column if not exists updated_at timestamptz not null default now();

  -- ---------------------------------------------------------------------------
  -- 2. Assinaturas
  -- ---------------------------------------------------------------------------
  create table if not exists public.subscriptions (
    id                  uuid primary key default gen_random_uuid(),
    user_id             uuid not null unique references auth.users (id) on delete cascade,
    plan_id             text not null default 'manual'
                        check (plan_id in ('pro_monthly', 'pro_annual', 'manual')),
    status              text not null default 'pending'
                        check (status in ('pending', 'active', 'past_due', 'canceled', 'expired')),
    provider            text not null default 'manual'
                        check (provider in ('mercadopago', 'manual', 'legacy')),
    provider_ref        text,
    started_at          timestamptz,
    current_period_end  timestamptz,
    canceled_at         timestamptz,
    created_at          timestamptz not null default now(),
    updated_at          timestamptz not null default now()
  );

  -- ---------------------------------------------------------------------------
  -- 3. Pagamentos
  -- ---------------------------------------------------------------------------
  create table if not exists public.billing_payments (
    id                      uuid primary key default gen_random_uuid(),
    user_id                 uuid references auth.users (id) on delete set null,
    provider                text not null default 'manual'
                            check (provider in ('mercadopago', 'manual')),
    provider_payment_id     text,
    provider_preference_id  text,
    amount_cents            integer not null check (amount_cents >= 0),
    currency                text not null default 'BRL',
    plan_id                 text not null
                            check (plan_id in ('pro_monthly', 'pro_annual', 'manual')),
    status                  text not null default 'pending'
                            check (status in ('pending', 'approved', 'rejected', 'refunded', 'canceled')),
    method                  text,
    description             text,
    paid_at                 timestamptz,
    raw_payload             jsonb,
    created_at              timestamptz not null default now(),
    updated_at              timestamptz not null default now()
  );

  -- ---------------------------------------------------------------------------
  -- 4. Eventos de webhook (idempotência)
  -- ---------------------------------------------------------------------------
  create table if not exists public.billing_events (
    id            uuid primary key default gen_random_uuid(),
    provider      text not null,
    event_id      text not null,
    event_type    text,
    payload       jsonb,
    processed_at  timestamptz,
    error         text,
    created_at    timestamptz not null default now(),
    unique (provider, event_id)
  );

  -- ---------------------------------------------------------------------------
  -- 5. Auditoria do administrador
  -- ---------------------------------------------------------------------------
  create table if not exists public.audit_log (
    id              uuid primary key default gen_random_uuid(),
    actor_id        uuid references auth.users (id) on delete set null,
    action          text not null,
    target_user_id  uuid references auth.users (id) on delete set null,
    metadata        jsonb not null default '{}'::jsonb,
    created_at      timestamptz not null default now()
  );

  -- Índices de consulta do painel.
  create index if not exists profiles_role_idx on public.profiles (role);
  create index if not exists profiles_plan_idx on public.profiles (plan);
  create index if not exists subscriptions_status_idx on public.subscriptions (status);
  create index if not exists billing_payments_user_idx on public.billing_payments (user_id, created_at desc);
  create index if not exists billing_payments_status_idx on public.billing_payments (status, created_at desc);
  create unique index if not exists billing_payments_provider_payment_idx
    on public.billing_payments (provider, provider_payment_id)
    where provider_payment_id is not null;
  create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

  -- ---------------------------------------------------------------------------
  -- 6. Funções auxiliares
  -- ---------------------------------------------------------------------------
  create or replace function public.set_updated_at()
  returns trigger
  language plpgsql
  as $fn$
  begin
    new.updated_at = now();
    return new;
  end;
  $fn$;

  create or replace function public.is_admin()
  returns boolean
  language sql
  stable
  security definer
  set search_path = public
  as $fn$
    select exists (
      select 1
      from public.profiles
      where id = auth.uid()
        and role = 'admin'
    );
  $fn$;

  /**
   * Verdadeiro quando o usuário tem acesso Pro naquele instante:
   * admin, assinatura ativa, cortesia/legado ou teste grátis.
   */
  create or replace function public.user_has_pro_access(
    target_user_id uuid,
    at_time timestamptz default now()
  )
  returns boolean
  language sql
  stable
  security definer
  set search_path = public
  as $fn$
    select
      exists (
        select 1
        from public.profiles p
        where p.id = target_user_id
          and (
            p.role = 'admin'
            or p.plan = 'pro'
            or (p.pro_until is not null and p.pro_until > at_time)
            or (p.trial_ends_at is not null and p.trial_ends_at > at_time)
          )
      )
      or exists (
        select 1
        from public.subscriptions s
        where s.user_id = target_user_id
          and s.status in ('active', 'canceled')
          and s.current_period_end is not null
          and s.current_period_end > at_time
      );
  $fn$;

  revoke all on function public.is_admin() from public;
  revoke all on function public.user_has_pro_access(uuid, timestamptz) from public;
  grant execute on function public.is_admin() to authenticated;
  grant execute on function public.user_has_pro_access(uuid, timestamptz) to authenticated;

  -- ---------------------------------------------------------------------------
  -- 7. Trigger de novo usuário
  -- ---------------------------------------------------------------------------
  create or replace function public.handle_new_user()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  declare
    v_admin_emails text[] := array['amaduqueu@gmail.com'];
    v_role text;
  begin
    v_role := case
      when lower(coalesce(new.email, '')) = any (v_admin_emails) then 'admin'
      else 'user'
    end;

    insert into public.profiles (id, email, role, plan, trial_ends_at)
    values (
      new.id,
      coalesce(new.email, ''),
      v_role,
      'free',
      now() + interval '7 days'
    )
    on conflict (id) do update
      set email = excluded.email,
          updated_at = now();

    return new;
  end;
  $fn$;

  drop trigger if exists on_auth_user_created on auth.users;
  create trigger on_auth_user_created
    after insert on auth.users
    for each row
    execute function public.handle_new_user();

  -- ---------------------------------------------------------------------------
  -- 8. Backfill (executa apenas uma vez)
  -- ---------------------------------------------------------------------------
  if not exists (
    select 1 from public.app_migrations where id = '3.0-backfill'
  ) then
    insert into public.profiles (id, email, role, plan, trial_ends_at, pro_until)
    select
      u.id,
      coalesce(u.email, ''),
      case
        when lower(coalesce(u.email, '')) = any (v_admin_emails) then 'admin'
        else 'user'
      end,
      'free',
      null,
      -- Contas antigas ganham 12 meses de Pro (migração sem quebrar ninguém).
      now() + interval '12 months'
    from auth.users u
    on conflict (id) do update
      set role = case
            when lower(coalesce(excluded.email, '')) = any (v_admin_emails) then 'admin'
            else public.profiles.role
          end,
          pro_until = coalesce(public.profiles.pro_until, excluded.pro_until),
          updated_at = now();

    insert into public.app_migrations (id) values ('3.0-backfill');
  end if;

  -- Sempre reafirma os administradores pelo e-mail (idempotente).
  update public.profiles
  set role = 'admin',
      updated_at = now()
  where lower(email) = any (v_admin_emails)
    and role <> 'admin';
end $$;

-- ---------------------------------------------------------------------------
-- 9. Triggers de updated_at
-- ---------------------------------------------------------------------------
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  when (old.* is distinct from new.*)
  execute function public.set_updated_at();

drop trigger if exists subscriptions_set_updated_at on public.subscriptions;
create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row
  when (old.* is distinct from new.*)
  execute function public.set_updated_at();

drop trigger if exists billing_payments_set_updated_at on public.billing_payments;
create trigger billing_payments_set_updated_at
  before update on public.billing_payments
  for each row
  when (old.* is distinct from new.*)
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 10. Limite do plano gratuito (30 corridas por mês)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_free_ride_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_limit integer := 30;
  v_count integer;
begin
  -- Operações administrativas/service role não passam por auth.uid().
  if auth.uid() is null then
    return new;
  end if;

  if public.user_has_pro_access(new.user_id) then
    return new;
  end if;

  select count(*) into v_count
  from public.rides
  where user_id = new.user_id
    and created_at >= date_trunc('month', now());

  if v_count >= v_limit then
    raise exception
      'RIDE_LIMIT_REACHED: o plano gratuito permite % corridas por mês. Assine o Pro para continuar sem limites.',
      v_limit
      using errcode = 'P0001',
            hint = 'Assine em /assinatura';
  end if;

  return new;
end;
$fn$;

drop trigger if exists rides_enforce_free_limit on public.rides;
create trigger rides_enforce_free_limit
  before insert on public.rides
  for each row
  execute function public.enforce_free_ride_limit();

-- ---------------------------------------------------------------------------
-- 11. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.billing_payments enable row level security;
alter table public.billing_events enable row level security;
alter table public.audit_log enable row level security;
alter table public.app_migrations enable row level security;

-- Perfis: o dono lê o próprio; administrador lê todos.
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

-- Assinaturas: o dono lê a própria; administrador lê todas.
drop policy if exists "subscriptions_select_own_or_admin" on public.subscriptions;
create policy "subscriptions_select_own_or_admin"
  on public.subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- Pagamentos: o dono lê os próprios; administrador lê todos.
drop policy if exists "billing_payments_select_own_or_admin" on public.billing_payments;
create policy "billing_payments_select_own_or_admin"
  on public.billing_payments
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- Auditoria: somente administrador.
drop policy if exists "audit_log_select_admin" on public.audit_log;
create policy "audit_log_select_admin"
  on public.audit_log
  for select
  to authenticated
  using (public.is_admin());

-- Webhooks e controle de migração: nenhuma política para o navegador.
-- O service role (usado nas rotas do servidor) ignora RLS.

revoke all on public.profiles from anon;
revoke all on public.subscriptions from anon;
revoke all on public.billing_payments from anon;
revoke all on public.billing_events from anon;
revoke all on public.audit_log from anon;
revoke all on public.app_migrations from anon;

revoke all on public.billing_events from authenticated;
revoke all on public.app_migrations from authenticated;

grant select on public.profiles to authenticated;
grant select on public.subscriptions to authenticated;
grant select on public.billing_payments to authenticated;
grant select on public.audit_log to authenticated;

-- ---------------------------------------------------------------------------
-- 12. Comentários
-- ---------------------------------------------------------------------------
comment on table public.profiles is
  'Perfil SaaS de cada motorista: papel, plano, teste grátis e cortesia.';
comment on column public.profiles.role is
  'user = motorista; admin = dono do SaaS (vê e gerencia todas as contas).';
comment on column public.profiles.pro_until is
  'Cortesia/legado: acesso Pro garantido até esta data, sem cobrança.';
comment on column public.profiles.trial_ends_at is
  'Fim do teste grátis do Pro. NULL = sem teste.';

comment on table public.subscriptions is
  'Assinatura Pro do motorista. Uma linha por usuário; o histórico fica em billing_payments.';
comment on table public.billing_payments is
  'Cobranças do SaaS (Mercado Pago ou ativação manual por PIX).';
comment on table public.billing_events is
  'Log idempotente dos webhooks recebidos do Mercado Pago.';
comment on table public.audit_log is
  'Auditoria das ações do administrador (conceder Pro, promover, revogar...).';

notify pgrst, 'reload schema';
