-- =============================================================================
-- RotaRendaComLucro 3.1 — Sinistros com foto/vídeo e indicador de troca de óleo
-- =============================================================================
-- COMO USAR
--   Supabase → SQL Editor → New query → cole TODO este arquivo → Run.
--   O script é reexecutável e preserva corridas, abastecimentos, PIX e perfis.
--
-- O que este script cria/altera:
--   1. `vehicle_incidents`  — sinistro com perdas financeiras opcionais.
--   2. `incident_media`      — mídia (foto/vídeo) vinculada ao sinistro.
--   3. Bucket privado `incident-media` + policies de storage.
--   4. `driver_profiles`: campos de manutenção (óleo).
--
-- IMPORTANTE
--   • Fotos/vídeos ficam em storage privado com signed URL.
--   • O prejuízo financeiro do sinistro fica separado do lucro das corridas.
--   • O indicador de óleo usa o maior KM conhecido (corridas/abastecimentos).
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Sinistros
-- ---------------------------------------------------------------------------
create table if not exists public.vehicle_incidents (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  occurred_at  timestamptz not null,
  incident_type text not null
    check (incident_type in (
      'colisao',
      'furto_roubo',
      'vandalismo',
      'avaria_mecanica',
      'multa',
      'outro'
    )),
  title         text not null check (char_length(btrim(title)) between 1 and 120),
  description  text check (description is null or char_length(description) <= 2000),
  financial_loss numeric(12,2) null
    check (financial_loss is null or financial_loss >= 0),
  odometer_km  numeric(12,1) null check (odometer_km is null or odometer_km >= 0),
  status        text not null default 'aberto'
    check (status in ('aberto', 'em_andamento', 'resolvido')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists vehicle_incidents_user_occurred_idx
  on public.vehicle_incidents (user_id, occurred_at desc);

alter table public.vehicle_incidents
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists user_id uuid,
  add column if not exists occurred_at timestamptz,
  add column if not exists incident_type text,
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists financial_loss numeric(12,2),
  add column if not exists odometer_km numeric(12,1),
  add column if not exists status text default 'aberto',
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

alter table public.vehicle_incidents
  drop constraint if exists vehicle_incidents_incident_type_check;
alter table public.vehicle_incidents
  add constraint vehicle_incidents_incident_type_check
  check (incident_type is null or incident_type in (
    'colisao',
    'furto_roubo',
    'vandalismo',
    'avaria_mecanica',
    'multa',
    'outro'
  ));

alter table public.vehicle_incidents
  drop constraint if exists vehicle_incidents_title_length;
alter table public.vehicle_incidents
  add constraint vehicle_incidents_title_length
  check (title is null or char_length(btrim(title)) between 1 and 120);

alter table public.vehicle_incidents
  drop constraint if exists vehicle_incidents_status_check;
alter table public.vehicle_incidents
  add constraint vehicle_incidents_status_check
  check (status is null or status in ('aberto', 'em_andamento', 'resolvido'));

create trigger vehicle_incidents_set_updated_at
  before update on public.vehicle_incidents
  for each row
  when (old.* is distinct from new.*)
  execute function public.set_updated_at();

alter table public.vehicle_incidents enable row level security;

drop policy if exists "vehicle_incidents_select_own" on public.vehicle_incidents;
create policy "vehicle_incidents_select_own"
  on public.vehicle_incidents
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "vehicle_incidents_insert_own" on public.vehicle_incidents;
create policy "vehicle_incidents_insert_own"
  on public.vehicle_incidents
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "vehicle_incidents_update_own" on public.vehicle_incidents;
create policy "vehicle_incidents_update_own"
  on public.vehicle_incidents
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "vehicle_incidents_delete_own" on public.vehicle_incidents;
create policy "vehicle_incidents_delete_own"
  on public.vehicle_incidents
  for delete
  to authenticated
  using (auth.uid() = user_id);

revoke all on public.vehicle_incidents from anon;
grant select, insert, update, delete on public.vehicle_incidents to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Mídia dos incidentes (fotos/vídeos do Storage)
-- ---------------------------------------------------------------------------
create table if not exists public.incident_media (
  id            uuid primary key default gen_random_uuid(),
  incident_id  uuid not null references public.vehicle_incidents (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  storage_path text not null,
  media_kind    text not null check (media_kind in ('image', 'video')),
  mime_type     text not null,
  size_bytes    integer not null check (size_bytes > 0),
  file_name     text,
  created_at    timestamptz not null default now()
);

create index if not exists incident_media_incident_idx
  on public.incident_media (incident_id);

create index if not exists incident_media_user_idx
  on public.incident_media (user_id, created_at desc);

alter table public.incident_media
  drop constraint if exists incident_media_kind_check;
alter table public.incident_media
  add constraint incident_media_kind_check
  check (media_kind is null or media_kind in ('image', 'video'));

alter table public.incident_media
  drop constraint if exists incident_media_size_check;
alter table public.incident_media
  add constraint incident_media_size_check
  check (size_bytes is null or size_bytes > 0);

alter table public.incident_media enable row level security;

drop policy if exists "incident_media_select_own" on public.incident_media;
create policy "incident_media_select_own"
  on public.incident_media
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "incident_media_insert_own" on public.incident_media;
create policy "incident_media_insert_own"
  on public.incident_media
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.vehicle_incidents i
      where i.id = incident_id
        and i.user_id = auth.uid()
    )
  );

drop policy if exists "incident_media_delete_own" on public.incident_media;
create policy "incident_media_delete_own"
  on public.incident_media
  for delete
  to authenticated
  using (auth.uid() = user_id);

revoke all on public.incident_media from anon;
grant select, insert, delete on public.incident_media to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Storage privado: fotos/vídeos de sinistro
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'incident-media',
  'incident-media',
  false,
  52428800,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "incident_media_storage_select" on storage.objects;
create policy "incident_media_storage_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'incident-media'
    and owner = auth.uid()
  );

drop policy if exists "incident_media_storage_insert" on storage.objects;
create policy "incident_media_storage_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'incident-media'
    and owner = auth.uid()
  );

drop policy if exists "incident_media_storage_delete" on storage.objects;
create policy "incident_media_storage_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'incident-media'
    and owner = auth.uid()
  );

-- ---------------------------------------------------------------------------
-- 4. Manutenção do veículo: indicador de troca de óleo
-- ---------------------------------------------------------------------------
alter table public.driver_profiles
  add column if not exists oil_last_change_date date,
  add column if not exists oil_last_change_odometer numeric(12,1) check (oil_last_change_odometer is null or oil_last_change_odometer >= 0),
  add column if not exists oil_interval_km integer default 10000,
  add column if not exists oil_interval_months integer;

alter table public.driver_profiles
  drop constraint if exists driver_profiles_oil_interval_positive;
alter table public.driver_profiles
  add constraint driver_profiles_oil_interval_positive
  check (oil_interval_km is null or oil_interval_km between 1000 and 100000);

alter table public.driver_profiles
  drop constraint if exists driver_profiles_oil_interval_months_positive;
alter table public.driver_profiles
  add constraint driver_profiles_oil_interval_months_positive
  check (oil_interval_months is null or (oil_interval_months between 1 and 60));

comment on column public.driver_profiles.oil_last_change_date is
  'Última troca de óleo (data ISO). NULL = ainda não informado.';
comment on column public.driver_profiles.oil_last_change_odometer is
  'Odômetro do último serviço de óleo. NULL = não informado.';
comment on column public.driver_profiles.oil_interval_km is
  'Intervalo padrão de troca por KM (ex.: 10000).';
comment on column public.driver_profiles.oil_interval_months is
  'Intervalo opcional de troca por data (ex.: 6).';

-- ---------------------------------------------------------------------------
-- 5. Storage: bucket público de mídia não é usado; limites definidos no cliente
--    (10 MB foto / 50 MB vídeo / 10 arquivos por sinistro) — versionados aqui
--    apenas como documentação para o Supabase.
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';
