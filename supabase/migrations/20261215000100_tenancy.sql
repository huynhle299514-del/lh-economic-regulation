-- =====================================================================
-- LH Economic Regulation System — Phase 1
-- Migration 1: extensions, helper schema, tenancy, profiles, audit log
-- See docs/DATABASE_DESIGN.md §2–4, §7
-- =====================================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
grant usage on schema app to authenticated, anon, service_role;

-- ---------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------
create or replace function app.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Organizations (tenants)
-- ---------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind text not null default 'business' check (kind in ('business','consultancy')),
  is_demo boolean not null default false,
  industry text,
  employee_count_range text check (employee_count_range in ('1-9','10-49','50-99','100-249','250+')),
  tax_code text,
  address text,
  description text,
  default_currency char(3) not null default 'VND',
  locale text not null default 'vi-VN',
  timezone text not null default 'Asia/Ho_Chi_Minh',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz
);
create trigger organizations_touch before update on public.organizations
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  preferred_locale text not null default 'vi',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function app.touch_updated_at();

create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

-- ---------------------------------------------------------------------
-- Memberships
-- ---------------------------------------------------------------------
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','editor','viewer','consultant')),
  can_edit_diagnostics boolean not null default false,
  granted_by uuid references auth.users(id) on delete set null,
  project_id uuid,               -- Phase 3: FK to projects added then
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id);
create trigger memberships_touch before update on public.memberships
  for each row execute function app.touch_updated_at();

-- Pending invitations: the invitee signs up / signs in with this email and accepts.
create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null check (role in ('admin','editor','viewer')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  revoked_at timestamptz
);
create unique index organization_invitations_open_uidx
  on public.organization_invitations (organization_id, lower(email))
  where accepted_at is null and revoked_at is null;

-- ---------------------------------------------------------------------
-- Membership helpers (security definer so RLS policies can call them
-- without recursing into memberships' own RLS)
-- ---------------------------------------------------------------------
create or replace function app.is_member(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org
      and m.user_id = auth.uid()
      and m.revoked_at is null
      and (m.expires_at is null or m.expires_at > now()));
$$;

create or replace function app.has_role(org uuid, roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org
      and m.user_id = auth.uid()
      and m.role = any(roles)
      and m.revoked_at is null
      and (m.expires_at is null or m.expires_at > now()));
$$;

-- editors and above may create / update operational records
create or replace function app.can_write(org uuid) returns boolean
language sql stable as $$
  select app.has_role(org, array['owner','admin','editor','consultant']);
$$;

-- governors verify evidence, approve, verify outcomes, delete
create or replace function app.can_govern(org uuid) returns boolean
language sql stable as $$
  select app.has_role(org, array['owner','admin','consultant']);
$$;

grant execute on all functions in schema app to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Per-organization human-readable codes (EV-0001, FD-0001 …)
-- ---------------------------------------------------------------------
create table public.org_counters (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  prefix text not null,
  next_value integer not null default 1,
  primary key (organization_id, prefix)
);

create or replace function app.next_code(p_org uuid, p_prefix text) returns text
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  insert into public.org_counters as c (organization_id, prefix, next_value)
  values (p_org, p_prefix, 2)
  on conflict (organization_id, prefix) do update set next_value = c.next_value + 1
  returning c.next_value - 1 into v;
  return p_prefix || '-' || lpad(v::text, 4, '0');
end $$;

-- Trigger factory argument = prefix
create or replace function app.assign_code() returns trigger
language plpgsql as $$
begin
  if new.code is null or new.code = '' then
    new.code := app.next_code(new.organization_id, tg_argv[0]);
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null,
  actor_user_id uuid,
  actor_kind text not null default 'user' check (actor_kind in ('user','system','integration','ai')),
  action text not null,
  table_name text not null,
  record_id uuid,
  record_label text,
  changes jsonb,
  occurred_at timestamptz not null default now()
);
create index audit_logs_org_time_idx on public.audit_logs(organization_id, occurred_at desc);

create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_id uuid;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changes jsonb;
  v_action text := lower(tg_op);
begin
  v_org := coalesce((v_row->>'organization_id')::uuid,
                    case when tg_table_name = 'organizations' then (v_row->>'id')::uuid end);
  v_id := nullif(v_row->>'id', '')::uuid;
  if v_org is null then return null; end if;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_array(v_old->k, v_new->k))
      into v_changes
      from jsonb_object_keys(v_new) k
     where k not in ('updated_at') and (v_old->k) is distinct from (v_new->k);
    if v_changes is null then return null; end if;
    if v_changes ? 'status' then v_action := 'status_change'; end if;
    if v_changes ? 'verification_status' then v_action := 'verify'; end if;
    if v_changes ? 'archived_at' then v_action := case when v_new->>'archived_at' is null then 'restore' else 'archive' end; end if;
  elsif tg_op = 'INSERT' then
    v_changes := v_new - 'organization_id' - 'created_at' - 'updated_at';
  else
    v_changes := v_old - 'organization_id' - 'created_at' - 'updated_at';
  end if;

  insert into public.audit_logs (organization_id, actor_user_id, actor_kind, action, table_name, record_id, record_label, changes)
  values (v_org, auth.uid(),
          case when auth.uid() is null then 'system' else 'user' end,
          v_action, tg_table_name, v_id,
          coalesce(v_row->>'code', v_row->>'name', v_row->>'title', v_row->>'full_name', v_row->>'description'),
          v_changes);
  return null;
end $$;

create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function app.audit_row();
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function app.audit_row();
create trigger organization_invitations_audit after insert or update or delete on public.organization_invitations
  for each row execute function app.audit_row();
