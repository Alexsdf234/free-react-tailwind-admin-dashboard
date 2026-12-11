-- PANTHER CASINO: initial administrative schema.
-- Apply through the Supabase SQL editor as a database owner.
-- Browser clients receive no direct table policies; the API uses the service-role key.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  role text not null check (role in ('owner', 'admin', 'operator', 'auditor')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.demo_users (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  email text not null unique,
  status text not null default 'active' check (status in ('active', 'review', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.demo_credit_accounts (
  user_id uuid primary key references public.demo_users(id) on delete restrict,
  balance bigint not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.demo_users(id) on delete restrict,
  actor_admin_id uuid not null references public.admin_users(id) on delete restrict,
  entry_type text not null check (entry_type in ('grant', 'revoke')),
  amount bigint not null check ((entry_type = 'grant' and amount > 0) or (entry_type = 'revoke' and amount < 0)),
  balance_after bigint not null check (balance_after >= 0),
  reason text not null check (length(trim(reason)) between 5 and 500),
  request_id uuid not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  status text not null default 'paused' check (status in ('available', 'paused', 'testing')),
  rtp_percent numeric(5,2) check (rtp_percent is null or (rtp_percent > 0 and rtp_percent <= 100)),
  rules_version text not null default '1.0',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.demo_users(id) on delete restrict,
  game_id uuid not null references public.games(id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = 'active' and ended_at is null) or (status <> 'active'))
);

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_admin_id uuid references public.admin_users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  request_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  setting_key text primary key,
  value jsonb not null,
  updated_by uuid references public.admin_users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings(setting_key, value)
values ('maintenance_mode', 'false'::jsonb), ('confirm_sensitive_actions', 'true'::jsonb), ('demo_banner', 'true'::jsonb)
on conflict (setting_key) do nothing;

create index if not exists demo_users_created_idx on public.demo_users(created_at desc);
create index if not exists demo_users_status_idx on public.demo_users(status);
create index if not exists credit_ledger_user_created_idx on public.credit_ledger(user_id, created_at desc);
create index if not exists game_sessions_started_idx on public.game_sessions(started_at desc);
create index if not exists game_sessions_status_idx on public.game_sessions(status);
create index if not exists admin_audit_created_idx on public.admin_audit_logs(created_at desc);
create index if not exists admin_audit_actor_created_idx on public.admin_audit_logs(actor_admin_id, created_at desc);

-- Browser-authenticated roles cannot directly read or mutate application tables.
alter table public.admin_users enable row level security;
alter table public.demo_users enable row level security;
alter table public.demo_credit_accounts enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.games enable row level security;
alter table public.game_sessions enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.platform_settings enable row level security;

-- The API service role may read through PostgREST; browser roles receive no table grants.
revoke all on table
  public.admin_users, public.demo_users, public.demo_credit_accounts, public.credit_ledger,
  public.games, public.game_sessions, public.admin_audit_logs, public.platform_settings
from anon, authenticated;
grant usage on schema public to service_role;
grant select on table
  public.admin_users, public.demo_users, public.demo_credit_accounts, public.credit_ledger,
  public.games, public.game_sessions, public.admin_audit_logs, public.platform_settings
to service_role;
alter default privileges for role postgres in schema public
  grant select on tables to service_role;

-- Immutable financial-style ledger: corrections are compensating entries, never edits/deletes.
create or replace function public.prevent_credit_ledger_mutation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'credit_ledger is append-only; create a compensating entry instead';
end;
$$;

drop trigger if exists credit_ledger_immutable on public.credit_ledger;
create trigger credit_ledger_immutable
before update or delete on public.credit_ledger
for each row execute function public.prevent_credit_ledger_mutation();

create or replace function public.admin_adjust_demo_credits(
  p_actor_auth_user_id uuid,
  p_user_id uuid,
  p_direction text,
  p_amount bigint,
  p_reason text,
  p_request_id uuid
)
returns table(user_id uuid, balance bigint, ledger_entry_id bigint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.admin_users%rowtype;
  v_balance bigint;
  v_delta bigint;
  v_entry_id bigint;
  v_existing public.credit_ledger%rowtype;
begin
  select * into v_admin from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;
  if not found or v_admin.role not in ('owner', 'admin', 'operator') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_direction is null or p_direction not in ('grant', 'revoke') or p_amount is null or p_amount < 1 or p_amount > 1000000 then
    raise exception 'invalid_credit_adjustment' using errcode = '22023';
  end if;
  if p_reason is null or length(trim(p_reason)) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  if p_request_id is null then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  v_delta := case when p_direction = 'grant' then p_amount else -p_amount end;
  select cl.* into v_existing from public.credit_ledger as cl where cl.request_id = p_request_id;
  if found then
    if v_existing.actor_admin_id <> v_admin.id or v_existing.user_id <> p_user_id or v_existing.entry_type <> p_direction
       or v_existing.amount <> v_delta or v_existing.reason <> trim(p_reason) then
      raise exception 'idempotency_key_reused_with_different_payload' using errcode = '22023';
    end if;
    return query select v_existing.user_id, v_existing.balance_after, v_existing.id;
    return;
  end if;
  perform 1 from public.demo_users where id = p_user_id for update;
  if not found then raise exception 'user_not_found' using errcode = 'P0002'; end if;

  insert into public.demo_credit_accounts(user_id, balance)
  values (p_user_id, 0) on conflict on constraint demo_credit_accounts_pkey do nothing;
  select a.balance into v_balance
  from public.demo_credit_accounts a where a.user_id = p_user_id for update;

  if v_balance + v_delta < 0 then
    raise exception 'insufficient_demo_credit_balance' using errcode = '22023';
  end if;

  update public.demo_credit_accounts a
    set balance = v_balance + v_delta, updated_at = now()
    where a.user_id = p_user_id
    returning a.balance into v_balance;

  insert into public.credit_ledger(user_id, actor_admin_id, entry_type, amount, balance_after, reason, request_id)
  values (p_user_id, v_admin.id, p_direction, v_delta, v_balance, trim(p_reason), p_request_id)
  returning id into v_entry_id;

  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_admin.id, 'demo_credit_' || p_direction, 'demo_user', p_user_id::text,
          jsonb_build_object('amount', p_amount, 'balance_after', v_balance, 'reason', trim(p_reason)),
          p_request_id::text);

  return query select p_user_id, v_balance, v_entry_id;
end;
$$;

create or replace function public.admin_update_demo_user_status(
  p_actor_auth_user_id uuid,
  p_user_id uuid,
  p_status text,
  p_reason text default null,
  p_request_id text default null
)
returns public.demo_users
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.admin_users%rowtype;
  v_user public.demo_users%rowtype;
begin
  select * into v_admin from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;
  if not found or v_admin.role not in ('owner', 'admin', 'operator') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('active', 'review', 'suspended') then
    raise exception 'invalid_user_status' using errcode = '22023';
  end if;
  update public.demo_users set status = p_status, updated_at = now()
  where id = p_user_id returning * into v_user;
  if not found then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_admin.id, 'demo_user_status_changed', 'demo_user', p_user_id::text,
          jsonb_build_object('status', p_status, 'reason', left(coalesce(p_reason, ''), 500)), p_request_id);
  return v_user;
end;
$$;

create or replace function public.admin_update_game_status(
  p_actor_auth_user_id uuid,
  p_game_id uuid,
  p_status text,
  p_request_id text default null
)
returns public.games
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.admin_users%rowtype;
  v_game public.games%rowtype;
begin
  select * into v_admin from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;
  if not found or v_admin.role not in ('owner', 'admin') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('available', 'paused', 'testing') then
    raise exception 'invalid_game_status' using errcode = '22023';
  end if;
  update public.games set status = p_status, updated_at = now()
  where id = p_game_id returning * into v_game;
  if not found then raise exception 'game_not_found' using errcode = 'P0002'; end if;
  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_admin.id, 'game_status_changed', 'game', p_game_id::text,
          jsonb_build_object('status', p_status), p_request_id);
  return v_game;
end;
$$;

revoke all on function public.admin_adjust_demo_credits(uuid, uuid, text, bigint, text, uuid) from public, anon, authenticated;
revoke all on function public.admin_update_demo_user_status(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_update_game_status(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_adjust_demo_credits(uuid, uuid, text, bigint, text, uuid) to service_role;
grant execute on function public.admin_update_demo_user_status(uuid, uuid, text, text, text) to service_role;
grant execute on function public.admin_update_game_status(uuid, uuid, text, text) to service_role;

comment on table public.credit_ledger is 'Append-only ledger for non-monetary demonstration credits. No deposits or withdrawals.';
comment on table public.admin_audit_logs is 'Server-side administrative audit trail. Never accept audit events directly from the browser.';

-- Administrative audit records are append-only too.
drop trigger if exists admin_audit_logs_immutable on public.admin_audit_logs;
create trigger admin_audit_logs_immutable
before update or delete on public.admin_audit_logs
for each row execute function public.prevent_credit_ledger_mutation();

create or replace function public.admin_create_demo_user(
  p_actor_auth_user_id uuid,
  p_display_name text,
  p_email text,
  p_request_id text default null
)
returns public.demo_users
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.admin_users%rowtype;
  v_user public.demo_users%rowtype;
begin
  select * into v_admin from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;
  if not found or v_admin.role not in ('owner', 'admin', 'operator') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_display_name is null or length(trim(p_display_name)) < 2 or length(trim(p_display_name)) > 100
     or p_email is null or length(trim(p_email)) > 254 or p_email !~* '^[A-Z0-9._%+ -]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception 'invalid_demo_user' using errcode = '22023';
  end if;
  insert into public.demo_users(display_name, email)
  values (trim(p_display_name), lower(trim(p_email)))
  returning * into v_user;
  insert into public.demo_credit_accounts(user_id, balance) values (v_user.id, 0);
  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_admin.id, 'demo_user_created', 'demo_user', v_user.id::text,
          jsonb_build_object('email', v_user.email), p_request_id);
  return v_user;
end;
$$;

create or replace function public.admin_update_platform_setting(
  p_actor_auth_user_id uuid,
  p_setting_key text,
  p_value jsonb,
  p_request_id text default null
)
returns public.platform_settings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.admin_users%rowtype;
  v_setting public.platform_settings%rowtype;
begin
  select * into v_admin from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;
  if not found or v_admin.role not in ('owner', 'admin') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_setting_key is null or p_setting_key not in ('maintenance_mode', 'confirm_sensitive_actions', 'demo_banner')
     or p_value is null then
    raise exception 'invalid_platform_setting' using errcode = '22023';
  end if;
  if jsonb_typeof(p_value) <> 'boolean' then
    raise exception 'setting_value_must_be_boolean' using errcode = '22023';
  end if;
  insert into public.platform_settings(setting_key, value, updated_by, updated_at)
  values (p_setting_key, p_value, v_admin.id, now())
  on conflict (setting_key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()
  returning * into v_setting;
  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_admin.id, 'platform_setting_changed', 'setting', p_setting_key,
          jsonb_build_object('value', p_value), p_request_id);
  return v_setting;
end;
$$;

revoke all on function public.admin_create_demo_user(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_update_platform_setting(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.admin_create_demo_user(uuid, text, text, text) to service_role;
grant execute on function public.admin_update_platform_setting(uuid, text, jsonb, text) to service_role;

create or replace function public.admin_create_game(
  p_actor_auth_user_id uuid,
  p_slug text,
  p_name text,
  p_category text,
  p_rtp_percent numeric default null,
  p_request_id text default null
)
returns public.games
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.admin_users%rowtype;
  v_game public.games%rowtype;
begin
  select * into v_admin from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;
  if not found or v_admin.role not in ('owner', 'admin') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 64
     or p_name is null or length(trim(p_name)) < 2 or length(trim(p_name)) > 100
     or p_category is null or length(trim(p_category)) < 2 or length(trim(p_category)) > 40
     or (p_rtp_percent is not null and (p_rtp_percent <= 0 or p_rtp_percent > 100)) then
    raise exception 'invalid_game' using errcode = '22023';
  end if;
  insert into public.games(slug, name, category, status, rtp_percent)
  values (p_slug, trim(p_name), trim(p_category), 'paused', p_rtp_percent)
  returning * into v_game;
  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_admin.id, 'game_created', 'game', v_game.id::text,
          jsonb_build_object('slug', v_game.slug, 'status', v_game.status), p_request_id);
  return v_game;
end;
$$;

revoke all on function public.admin_create_game(uuid, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.admin_create_game(uuid, text, text, text, numeric, text) to service_role;
