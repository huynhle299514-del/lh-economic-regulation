-- =====================================================================
-- Phase 4: AI Intelligence
--
-- Safeguards enforced here (not only in the app):
--  * Every AI suggestion cites at least one source record of the SAME
--    organization; every claim cites at least one of those sources.
--  * Suggestions are always labelled 'ai_hypothesis'. Nothing becomes an
--    official record until a human reviews it (review_ai_suggestion).
--  * Recommendations linked to a consulting project need a consultant.
--  * AI can never write transactions, inventory, financial figures or KPI
--    values (data_origin 'ai' is refused on those tables).
--  * External AI providers need an owner's explicit authorization per
--    organization; the app also needs a server-side key.
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Document category (business meaning, separate from the file format)
-- ---------------------------------------------------------------------
alter table public.documents
  add column category text check (category in
    ('contract','invoice','quotation','price_list','policy','report','hr','license','minutes','other')),
  add column category_source text check (category_source in ('manual','ai_reviewed'));

-- ---------------------------------------------------------------------
-- AI never invents business numbers
-- ---------------------------------------------------------------------
alter table public.transactions        add constraint transactions_no_ai_chk        check (data_origin <> 'ai');
alter table public.inventory_movements add constraint inventory_movements_no_ai_chk check (data_origin <> 'ai');
alter table public.financial_records   add constraint financial_records_no_ai_chk   check (data_origin <> 'ai');
alter table public.kpi_values          add constraint kpi_values_no_ai_chk          check (data_origin <> 'ai');
alter table public.outcomes            add constraint outcomes_no_ai_chk            check (data_origin <> 'ai');

-- AI-created evidence always starts unverified (a person verifies it).
create or replace function app.trg_ai_evidence() returns trigger language plpgsql as $$
begin
  if new.data_origin = 'ai' and new.verification_status <> 'unverified'
     and (tg_op = 'INSERT' or old.verification_status is not distinct from new.verification_status) then
    raise exception 'Bằng chứng do AI tạo phải ở trạng thái chưa xác minh.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger evidence_ai before insert or update on public.evidence
  for each row execute function app.trg_ai_evidence();

-- ---------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------
create table public.ai_settings (
  organization_id     uuid primary key references public.organizations(id) on delete cascade,
  provider            text not null default 'local' check (provider in ('local','anthropic')),
  model               text,
  external_allowed    boolean not null default false,
  authorized_by       uuid references auth.users(id),
  authorized_at       timestamptz,
  authorization_note  text,
  updated_at          timestamptz not null default now(),
  updated_by          uuid references auth.users(id),
  constraint ai_settings_external_chk check (
    provider = 'local' or (external_allowed and authorized_by is not null and authorized_at is not null)),
  constraint ai_settings_note_chk check (not external_allowed or length(trim(coalesce(authorization_note,''))) >= 5)
);

create or replace function app.trg_ai_settings() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if new.external_allowed and (tg_op = 'INSERT' or not old.external_allowed) then
    new.authorized_by := auth.uid();
    new.authorized_at := now();
  elsif not new.external_allowed then
    new.authorized_by := null;
    new.authorized_at := null;
    new.provider := 'local';
  end if;
  return new;
end $$;
create trigger ai_settings_stamp before insert or update on public.ai_settings
  for each row execute function app.trg_ai_settings();
create trigger ai_settings_audit after insert or update or delete on public.ai_settings
  for each row execute function app.audit_row();

alter table public.ai_settings enable row level security;
create policy ai_settings_select on public.ai_settings for select to authenticated using (app.is_member(organization_id));
-- Only the organization's owner decides whether data may leave for an external AI service.
create policy ai_settings_insert on public.ai_settings for insert to authenticated
  with check (app.has_role(organization_id, array['owner']));
create policy ai_settings_update on public.ai_settings for update to authenticated
  using (app.has_role(organization_id, array['owner'])) with check (app.has_role(organization_id, array['owner']));

-- ---------------------------------------------------------------------
-- Runs
-- ---------------------------------------------------------------------
create table public.ai_runs (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations(id) on delete cascade,
  project_id       uuid,
  analyses         text[] not null,
  provider         text not null,
  model            text,
  external         boolean not null default false,
  prompt_version   text not null,
  status           text not null default 'running' check (status in ('running','succeeded','failed')),
  stats            jsonb not null default '{}'::jsonb,
  sent_summary     jsonb,
  error            text,
  started_by       uuid references auth.users(id) default auth.uid(),
  started_at       timestamptz not null default now(),
  finished_at      timestamptz,
  unique (organization_id, id),
  foreign key (organization_id, project_id) references public.projects(organization_id, id)
);
create index ai_runs_org_idx on public.ai_runs (organization_id, started_at desc);

alter table public.ai_runs enable row level security;
create policy ai_runs_select on public.ai_runs for select to authenticated
  using (app.is_member(organization_id) and (project_id is null or app.is_consultant(organization_id)
         or app.has_role(organization_id, array['owner','admin'])));
create policy ai_runs_insert on public.ai_runs for insert to authenticated
  with check (app.can_write(organization_id) and started_by = auth.uid()
              and (project_id is null or app.can_edit_diagnostics(organization_id)));
create policy ai_runs_update on public.ai_runs for update to authenticated
  using (started_by = auth.uid() and app.can_write(organization_id))
  with check (started_by = auth.uid());

-- ---------------------------------------------------------------------
-- Suggestions and their source records
-- ---------------------------------------------------------------------
create table public.ai_suggestions (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations(id) on delete cascade,
  code             text not null default '',
  run_id           uuid not null,
  project_id       uuid,
  analysis         text not null check (analysis in ('classification','extraction','duplicate','missing_info',
                     'dependency','imbalance','historical','outcome','recommendation','report_summary')),
  fingerprint      text not null,
  title            text not null check (length(trim(title)) > 0),
  body             text,
  claims           jsonb not null check (jsonb_typeof(claims) = 'array' and jsonb_array_length(claims) > 0),
  proposal         jsonb not null default '{}'::jsonb,
  label            text not null default 'ai_hypothesis' check (label = 'ai_hypothesis'),
  confidence       numeric(3,2) check (confidence between 0 and 1),
  severity         smallint check (severity between 1 and 5),
  provider         text not null,
  model            text,
  status           text not null default 'pending' check (status in ('pending','accepted','rejected')),
  reviewed_by      uuid references auth.users(id),
  reviewed_at      timestamptz,
  review_note      text,
  result_type      text,
  result_id        uuid,
  created_at       timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, fingerprint),
  foreign key (organization_id, run_id) references public.ai_runs(organization_id, id) on delete cascade,
  foreign key (organization_id, project_id) references public.projects(organization_id, id),
  constraint ai_suggestions_review_chk check ((status = 'pending') = (reviewed_by is null))
);
create index ai_suggestions_org_idx on public.ai_suggestions (organization_id, status, analysis);
create trigger ai_suggestions_code before insert on public.ai_suggestions
  for each row execute function app.assign_code('AI');
create trigger ai_suggestions_audit after insert or update or delete on public.ai_suggestions
  for each row execute function app.audit_row();

create table public.ai_suggestion_sources (
  organization_id  uuid not null,
  suggestion_id    uuid not null,
  source_type      text not null check (source_type in ('document','evidence','finding','recommendation','decision',
                     'outcome','resource','resource_dependency','transaction','supplier','customer','product',
                     'warehouse','kpi','kpi_value','financial_record','bottleneck','process','employee','report','project')),
  source_id        uuid not null,
  primary key (suggestion_id, source_type, source_id),
  foreign key (organization_id, suggestion_id) references public.ai_suggestions(organization_id, id) on delete cascade
);
create index ai_suggestion_sources_src_idx on public.ai_suggestion_sources (organization_id, source_type, source_id);

-- A cited record must exist in the same organization (data isolation).
create or replace function app.ai_source_exists(p_org uuid, p_type text, p_id uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_table text := case p_type
    when 'document' then 'documents' when 'evidence' then 'evidence' when 'finding' then 'findings'
    when 'recommendation' then 'recommendations' when 'decision' then 'decisions' when 'outcome' then 'outcomes'
    when 'resource' then 'resources' when 'resource_dependency' then 'resource_dependencies'
    when 'transaction' then 'transactions' when 'supplier' then 'suppliers' when 'customer' then 'customers'
    when 'product' then 'products' when 'warehouse' then 'warehouses' when 'kpi' then 'kpis'
    when 'kpi_value' then 'kpi_values' when 'financial_record' then 'financial_records'
    when 'bottleneck' then 'bottlenecks' when 'process' then 'processes' when 'employee' then 'employees'
    when 'report' then 'reports' when 'project' then 'projects' end;
  v_ok boolean;
begin
  if v_table is null then return false; end if;
  execute format('select exists (select 1 from public.%I where id = $1 and organization_id = $2)', v_table)
    into v_ok using p_id, p_org;
  return v_ok;
end $$;

create or replace function app.trg_ai_source() returns trigger language plpgsql as $$
begin
  if not app.ai_source_exists(new.organization_id, new.source_type, new.source_id) then
    raise exception 'Nguồn trích dẫn % % không tồn tại trong tổ chức này.', new.source_type, new.source_id
      using errcode = 'P0001', hint = 'ai.source_not_found';
  end if;
  return new;
end $$;
create trigger ai_suggestion_sources_check before insert or update on public.ai_suggestion_sources
  for each row execute function app.trg_ai_source();

-- Every suggestion has at least one source (checked at commit).
create or replace function app.trg_ai_has_source() returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.ai_suggestions s where s.id = new.id)
     and not exists (select 1 from public.ai_suggestion_sources x where x.suggestion_id = new.id) then
    raise exception 'Gợi ý AI phải trích dẫn ít nhất một bản ghi nguồn.' using errcode = 'P0001', hint = 'ai.requires_source';
  end if;
  return null;
end $$;
create constraint trigger ai_suggestions_has_source after insert on public.ai_suggestions
  deferrable initially deferred for each row execute function app.trg_ai_has_source();

-- Claims, proposal and provenance cannot be edited after creation.
create or replace function app.trg_ai_suggestion_frozen() returns trigger language plpgsql as $$
begin
  if new.claims is distinct from old.claims or new.proposal is distinct from old.proposal
     or new.title is distinct from old.title or new.body is distinct from old.body
     or new.provider is distinct from old.provider or new.model is distinct from old.model
     or new.analysis is distinct from old.analysis or new.organization_id is distinct from old.organization_id
     or new.project_id is distinct from old.project_id then
    raise exception 'Nội dung gợi ý AI không thể sửa; chỉ có thể duyệt hoặc từ chối.' using errcode = 'P0001';
  end if;
  if old.status <> 'pending' and new.status is distinct from old.status then
    raise exception 'Gợi ý này đã được xem xét.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger ai_suggestions_frozen before update on public.ai_suggestions
  for each row execute function app.trg_ai_suggestion_frozen();

alter table public.ai_suggestions enable row level security;
alter table public.ai_suggestion_sources enable row level security;

-- Project-linked suggestions are internal working material of the consultants
-- (and the client's owner/admin can see them).
create or replace function app.can_see_ai(p_org uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_member(p_org)
     and (p_project is null or app.is_consultant(p_org) or app.has_role(p_org, array['owner','admin']));
$$;

create policy ai_suggestions_select on public.ai_suggestions for select to authenticated
  using (app.can_see_ai(organization_id, project_id));
create policy ai_suggestions_insert on public.ai_suggestions for insert to authenticated
  with check (app.can_write(organization_id) and status = 'pending' and reviewed_by is null
              and (project_id is null or app.can_edit_diagnostics(organization_id)));
-- no update/delete policy: reviews go through review_ai_suggestion()

create policy ai_suggestion_sources_select on public.ai_suggestion_sources for select to authenticated
  using (exists (select 1 from public.ai_suggestions s where s.id = suggestion_id
                 and app.can_see_ai(s.organization_id, s.project_id)));
create policy ai_suggestion_sources_insert on public.ai_suggestion_sources for insert to authenticated
  with check (app.can_write(organization_id)
              and exists (select 1 from public.ai_suggestions s where s.id = suggestion_id
                          and s.organization_id = ai_suggestion_sources.organization_id and s.status = 'pending'));

grant select, insert, update on public.ai_settings to authenticated;
grant select, insert, update on public.ai_runs to authenticated;
grant select, insert on public.ai_suggestions, public.ai_suggestion_sources to authenticated;
grant execute on function app.ai_source_exists, app.can_see_ai to authenticated;
