-- =====================================================================
-- Phase 3 · Migration 1: LH consulting operations (additive only)
--
-- Tenancy (PRODUCT_MASTER_SPEC I-6, DATABASE_DESIGN §5.6):
--   * LH Services is an organization with kind = 'consultancy'. Its own
--     records: service packages, leads, clients.
--   * A consulting project and everything produced in it (tasks,
--     deliverables, audit steps, meetings, diagnostic reports, findings,
--     evidence …) lives in the CLIENT's tenant.
--   * Consultants work in the client tenant through a time-boxed
--     'consultant' membership tied to the project; handover revokes it.
--   * LH staff can still see the project header (name, package, stage,
--     dates, budget) of their own engagements for the portfolio, never the
--     client's data once access is revoked.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function app.is_consultant(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_role(org, array['consultant']);
$$;

-- LH staff who may run engagements (in the consultancy tenant)
create or replace function app.is_lh_staff(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_role(org, array['owner','admin','consultant'])
     and exists (select 1 from public.organizations o where o.id = org and o.kind = 'consultancy');
$$;

-- Diagnostic records tied to a project are read-only for client users
-- unless a consultant or owner grants editing (Business Owner Mode, §5 B).
create or replace function app.can_edit_diagnostics(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_role(org, array['consultant'])
      or exists (
        select 1 from public.memberships m
        where m.organization_id = org and m.user_id = auth.uid()
          and m.role in ('owner','admin','editor') and m.can_edit_diagnostics
          and m.revoked_at is null and (m.expires_at is null or m.expires_at > now()));
$$;

grant execute on function app.is_consultant, app.is_lh_staff, app.can_edit_diagnostics to authenticated;

-- Invitations may now carry the consultant and owner roles (owner only via
-- the lead-conversion RPC, which inserts with definer rights).
alter table public.organization_invitations drop constraint organization_invitations_role_check;
alter table public.organization_invitations add constraint organization_invitations_role_check
  check (role in ('owner','admin','editor','viewer','consultant'));
drop policy invitations_insert on public.organization_invitations;
create policy invitations_insert on public.organization_invitations for insert to authenticated
  with check (app.has_role(organization_id, array['owner','admin']) and role <> 'owner');

-- ---------------------------------------------------------------------
-- LH tenant: service packages, leads, clients
-- ---------------------------------------------------------------------
create table public.service_packages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null check (code in ('BIA','IMS','KPS','EDS','AIBOS')),
  name text not null check (char_length(trim(name)) between 2 and 200),
  name_en text,
  description text,
  default_duration_days integer not null default 14 check (default_duration_days between 1 and 730),
  base_price numeric(18,2) check (base_price is null or base_price >= 0),
  currency char(3) not null default 'VND',
  includes_audit boolean not null default false,
  deliverable_templates jsonb not null default '[]'::jsonb check (jsonb_typeof(deliverable_templates) = 'array'),
  active boolean not null default true,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, code)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  name text not null check (char_length(trim(name)) between 2 and 200),
  contact_name text,
  phone text,
  email text,
  industry text,
  client_org_id uuid references public.organizations(id) on delete set null,
  status text not null default 'active' check (status in ('active','inactive')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  unique (organization_id, client_org_id)
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  company_name text not null check (char_length(trim(company_name)) between 2 and 200),
  contact_name text,
  phone text,
  email text,
  industry text,
  source text not null default 'other' check (source in ('referral','website','event','social','partner','outbound','other')),
  stage text not null default 'new' check (stage in ('new','contacted','qualified','proposal','won','lost')),
  service_package_id uuid,
  estimated_value numeric(18,2) check (estimated_value is null or estimated_value >= 0),
  next_action text,
  next_action_date date,
  owner_user_id uuid references auth.users(id) on delete set null,
  lost_reason text,
  notes text,
  client_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, service_package_id) references public.service_packages (organization_id, id) on delete set null (service_package_id),
  foreign key (organization_id, client_id) references public.clients (organization_id, id) on delete set null (client_id),
  check (stage <> 'lost' or lost_reason is not null)
);

-- ---------------------------------------------------------------------
-- Client tenant: projects and their work
-- ---------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,  -- the client
  consultancy_org_id uuid not null references public.organizations(id) on delete restrict,
  client_id uuid not null,
  service_package_id uuid not null,
  code text not null default '',
  name text not null check (char_length(trim(name)) between 2 and 200),
  scope text,
  objectives text,
  budget numeric(18,2) check (budget is null or budget >= 0),
  currency char(3) not null default 'VND',
  start_date date not null default current_date,
  end_date date,
  stage text not null default 'discovery'
    check (stage in ('discovery','diagnosis','architecture','implementation','verification','handover')),
  status text not null default 'active' check (status in ('active','on_hold','closed','cancelled')),
  closed_at timestamptz,
  handover_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, code),
  check (end_date is null or end_date >= start_date),
  check ((status = 'closed') = (closed_at is not null)),
  foreign key (consultancy_org_id, client_id) references public.clients (organization_id, id) on delete restrict,
  foreign key (consultancy_org_id, service_package_id) references public.service_packages (organization_id, id) on delete restrict
);
create index projects_consultancy_idx on public.projects(consultancy_org_id, status);

create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_role text not null default 'consultant' check (project_role in ('lead','consultant')),
  added_at timestamptz not null default now(),
  added_by uuid references auth.users(id) on delete set null,
  removed_at timestamptz,
  unique (project_id, user_id),
  foreign key (organization_id, project_id) references public.projects (organization_id, id) on delete cascade
);

alter table public.memberships
  add constraint memberships_project_fk foreign key (organization_id, project_id)
  references public.projects (organization_id, id) on delete set null (project_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  description text,
  stage text not null default 'discovery'
    check (stage in ('discovery','diagnosis','architecture','implementation','verification','handover')),
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done')),
  priority smallint not null default 3 check (priority between 1 and 5),
  due_date date,
  assignee_user_id uuid references auth.users(id) on delete set null,
  assignee_employee_id uuid,
  finding_id uuid,
  recommendation_id uuid,
  visible_to_client boolean not null default true,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, project_id) references public.projects (organization_id, id) on delete cascade,
  foreign key (organization_id, assignee_employee_id) references public.employees (organization_id, id) on delete set null (assignee_employee_id),
  foreign key (organization_id, finding_id) references public.findings (organization_id, id) on delete set null (finding_id),
  foreign key (organization_id, recommendation_id) references public.recommendations (organization_id, id) on delete set null (recommendation_id)
);
create index tasks_project_idx on public.tasks(organization_id, project_id, status);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  kind text not null default 'interview' check (kind in ('interview','workshop','observation','review','handover')),
  held_on date not null default current_date,
  participants text,
  notes text,
  audit_step_no smallint check (audit_step_no between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, project_id) references public.projects (organization_id, id) on delete cascade
);
alter table public.evidence
  add constraint evidence_meeting_fk foreign key (organization_id, meeting_id)
  references public.meetings (organization_id, id) on delete set null (meeting_id);

create table public.audit_steps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  step_no smallint not null check (step_no between 1 and 10),
  name text not null,
  status text not null default 'not_started' check (status in ('not_started','in_progress','done','skipped')),
  notes text,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (project_id, step_no),
  foreign key (organization_id, project_id) references public.projects (organization_id, id) on delete cascade
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  code text not null default '',
  report_type text not null default 'diagnostic' check (report_type in ('diagnostic')),
  title text not null,
  version integer not null,
  status text not null default 'draft' check (status in ('draft','published','superseded')),
  executive_summary text,
  content jsonb not null,
  generated_at timestamptz not null default now(),
  generated_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  published_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, code),
  unique (project_id, version),
  foreign key (organization_id, project_id) references public.projects (organization_id, id) on delete cascade
);

create table public.project_deliverables (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 300),
  description text,
  stage text not null default 'diagnosis'
    check (stage in ('discovery','diagnosis','architecture','implementation','verification','handover')),
  due_date date,
  status text not null default 'planned' check (status in ('planned','in_progress','submitted','accepted','waived')),
  document_id uuid,
  report_id uuid,
  sort smallint not null default 0,
  submitted_at timestamptz,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  waived_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, project_id) references public.projects (organization_id, id) on delete cascade,
  foreign key (organization_id, document_id) references public.documents (organization_id, id) on delete set null (document_id),
  foreign key (organization_id, report_id) references public.reports (organization_id, id) on delete set null (report_id),
  check (status <> 'waived' or waived_reason is not null)
);

create table public.access_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  project_id uuid,
  action text not null check (action in ('view','grant','revoke','handover')),
  path text,
  detail text,
  at timestamptz not null default now()
);
create index access_events_org_idx on public.access_events(organization_id, at desc);

-- ---------------------------------------------------------------------
-- Link the evidence chain to projects; client visibility
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['findings','evidence','recommendations','decisions','outcomes','documents'] loop
    execute format('alter table public.%I add column project_id uuid', t);
    execute format('alter table public.%I add constraint %I foreign key (organization_id, project_id)
                    references public.projects (organization_id, id) on delete set null (project_id)', t, t || '_project_fk');
    execute format('create index %I on public.%I(organization_id, project_id) where project_id is not null', t || '_project_idx', t);
  end loop;
  foreach t in array array['findings','evidence','recommendations'] loop
    execute format('alter table public.%I add column visibility text not null default ''client''
                    check (visibility in (''client'',''internal''))', t);
  end loop;
end $$;

-- Client users do not see a consultant's internal working records; records
-- tied to a project are read-only for them unless editing was granted.
do $$
declare t text;
begin
  foreach t in array array['findings','evidence','recommendations'] loop
    execute format('drop policy %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated
                    using (app.is_member(organization_id) and (visibility = ''client'' or app.is_consultant(organization_id)))', t || '_select', t);
    execute format('drop policy %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated
                    with check (app.can_write(organization_id) and (project_id is null or app.can_edit_diagnostics(organization_id))
                                and (visibility = ''client'' or app.is_consultant(organization_id)))', t || '_insert', t);
    execute format('drop policy %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated
                    using (app.can_write(organization_id) and (project_id is null or app.can_edit_diagnostics(organization_id)))
                    with check (app.can_write(organization_id) and (project_id is null or app.can_edit_diagnostics(organization_id))
                                and (visibility = ''client'' or app.is_consultant(organization_id)))', t || '_update', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Codes, timestamps, audit
-- ---------------------------------------------------------------------
create trigger clients_code before insert on public.clients for each row execute function app.assign_code('KTV');
create trigger leads_code before insert on public.leads for each row execute function app.assign_code('LD');
create trigger projects_code before insert on public.projects for each row execute function app.assign_code('DA');
create trigger tasks_code before insert on public.tasks for each row execute function app.assign_code('NV');
create trigger meetings_code before insert on public.meetings for each row execute function app.assign_code('BB');
create trigger reports_code before insert on public.reports for each row execute function app.assign_code('CD');

do $$
declare t text;
begin
  foreach t in array array['service_packages','clients','leads','projects','tasks','meetings','audit_steps','project_deliverables'] loop
    execute format('create trigger %I before update on public.%I for each row execute function app.touch_updated_at()', t || '_touch', t);
  end loop;
  foreach t in array array['service_packages','clients','leads','projects','project_members','tasks','meetings',
                           'audit_steps','reports','project_deliverables'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row
                    when (current_setting(''app.seeding'', true) is distinct from ''on'')
                    execute function app.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- task completion timestamp
create or replace function app.trg_task_done() returns trigger language plpgsql as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then new.completed_at := now();
  elsif new.status <> 'done' then new.completed_at := null; end if;
  return new;
end $$;
create trigger tasks_done before insert or update of status on public.tasks for each row execute function app.trg_task_done();

create or replace function app.trg_audit_step_done() returns trigger language plpgsql as $$
begin
  if new.status = 'done' and old.status <> 'done' then new.completed_at := now();
  elsif new.status <> 'done' then new.completed_at := null; end if;
  return new;
end $$;
create trigger audit_steps_done before update of status on public.audit_steps for each row execute function app.trg_audit_step_done();

-- a published report is a frozen snapshot
create or replace function app.trg_report_frozen() returns trigger language plpgsql as $$
begin
  if old.status <> 'draft' and (new.content is distinct from old.content or new.executive_summary is distinct from old.executive_summary
                                or new.version <> old.version or new.project_id <> old.project_id) then
    raise exception 'Báo cáo đã phát hành không thể sửa nội dung. Hãy tạo phiên bản mới.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger reports_frozen before update on public.reports for each row execute function app.trg_report_frozen();

-- project rows: stage 'handover' and status 'closed' only through handover_project()
create or replace function app.trg_project_guard() returns trigger language plpgsql as $$
begin
  if current_setting('app.handover', true) is distinct from 'on' then
    if old.status = 'closed' then
      raise exception 'Dự án đã bàn giao, không thể sửa.' using errcode = 'P0001';
    end if;
    if new.status = 'closed' or new.stage = 'handover' then
      raise exception 'Dùng chức năng Bàn giao để đóng dự án.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger projects_guard before update on public.projects for each row execute function app.trg_project_guard();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.service_packages enable row level security;
create policy service_packages_select on public.service_packages for select to authenticated using (app.is_member(organization_id));
create policy service_packages_update on public.service_packages for update to authenticated
  using (app.has_role(organization_id, array['owner','admin'])) with check (app.has_role(organization_id, array['owner','admin']));

alter table public.clients enable row level security;
create policy clients_select on public.clients for select to authenticated using (app.is_member(organization_id));
create policy clients_insert on public.clients for insert to authenticated with check (app.is_lh_staff(organization_id));
create policy clients_update on public.clients for update to authenticated
  using (app.is_lh_staff(organization_id)) with check (app.is_lh_staff(organization_id));

alter table public.leads enable row level security;
create policy leads_select on public.leads for select to authenticated using (app.is_member(organization_id));
create policy leads_insert on public.leads for insert to authenticated with check (app.can_write(organization_id) and client_id is null);
create policy leads_update on public.leads for update to authenticated
  using (app.can_write(organization_id)) with check (app.can_write(organization_id));
create policy leads_delete on public.leads for delete to authenticated using (app.can_govern(organization_id) and client_id is null);

alter table public.projects enable row level security;
create policy projects_select on public.projects for select to authenticated
  using (app.is_member(organization_id) or app.is_lh_staff(consultancy_org_id));
create policy projects_update on public.projects for update to authenticated
  using (app.is_consultant(organization_id)) with check (app.is_consultant(organization_id));

alter table public.project_members enable row level security;
create policy project_members_select on public.project_members for select to authenticated
  using (app.is_member(organization_id)
         or exists (select 1 from public.projects p where p.id = project_id and app.is_lh_staff(p.consultancy_org_id)));

alter table public.tasks enable row level security;
create policy tasks_select on public.tasks for select to authenticated
  using (app.is_member(organization_id) and (visible_to_client or app.is_consultant(organization_id)));
create policy tasks_insert on public.tasks for insert to authenticated with check (app.can_govern(organization_id));
create policy tasks_update on public.tasks for update to authenticated
  using (app.can_govern(organization_id)) with check (app.can_govern(organization_id));
create policy tasks_delete on public.tasks for delete to authenticated using (app.is_consultant(organization_id));

alter table public.meetings enable row level security;
create policy meetings_select on public.meetings for select to authenticated
  using (app.has_role(organization_id, array['owner','admin','consultant']));
create policy meetings_insert on public.meetings for insert to authenticated with check (app.is_consultant(organization_id));
create policy meetings_update on public.meetings for update to authenticated
  using (app.is_consultant(organization_id)) with check (app.is_consultant(organization_id));
create policy meetings_delete on public.meetings for delete to authenticated using (app.is_consultant(organization_id));

alter table public.audit_steps enable row level security;
create policy audit_steps_select on public.audit_steps for select to authenticated
  using (app.has_role(organization_id, array['owner','admin','consultant']));
create policy audit_steps_update on public.audit_steps for update to authenticated
  using (app.is_consultant(organization_id)) with check (app.is_consultant(organization_id));

alter table public.reports enable row level security;
create policy reports_select on public.reports for select to authenticated
  using (app.is_member(organization_id) and (status <> 'draft' or app.is_consultant(organization_id)));
create policy reports_insert on public.reports for insert to authenticated
  with check (app.is_consultant(organization_id) and status = 'draft');
create policy reports_update on public.reports for update to authenticated
  using (app.is_consultant(organization_id) and status = 'draft') with check (app.is_consultant(organization_id));
create policy reports_delete on public.reports for delete to authenticated
  using (app.is_consultant(organization_id) and status = 'draft');

alter table public.project_deliverables enable row level security;
create policy project_deliverables_select on public.project_deliverables for select to authenticated using (app.is_member(organization_id));
create policy project_deliverables_insert on public.project_deliverables for insert to authenticated with check (app.is_consultant(organization_id));
create policy project_deliverables_update on public.project_deliverables for update to authenticated
  using (app.is_consultant(organization_id)) with check (app.is_consultant(organization_id) and status <> 'accepted');
create policy project_deliverables_delete on public.project_deliverables for delete to authenticated
  using (app.is_consultant(organization_id) and status in ('planned','in_progress'));

alter table public.access_events enable row level security;
create policy access_events_select on public.access_events for select to authenticated
  using (app.has_role(organization_id, array['owner','admin']) or user_id = auth.uid());
create policy access_events_insert on public.access_events for insert to authenticated
  with check (user_id = auth.uid() and action = 'view' and app.is_member(organization_id));
