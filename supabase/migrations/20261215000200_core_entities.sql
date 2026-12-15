-- =====================================================================
-- Migration 2: core entities shared by all phases
-- departments, employees, resources, dependencies, documents,
-- evidence, findings, recommendations, decisions, outcomes + link tables
-- Pattern (DATABASE_DESIGN D2): every tenant table has
--   unique (organization_id, id) and references parents through
--   (organization_id, parent_id), so cross-tenant links are impossible.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Departments (tree)
-- ---------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text,
  name text not null check (char_length(trim(name)) between 1 and 200),
  description text,
  parent_department_id uuid,
  head_employee_id uuid,          -- FK added after employees exists
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  foreign key (organization_id, parent_department_id)
    references public.departments (organization_id, id) on delete set null (parent_department_id),
  check (parent_department_id is distinct from id)
);
create unique index departments_name_uidx on public.departments(organization_id, lower(name)) where archived_at is null;

-- ---------------------------------------------------------------------
-- Resource categories (global lookup)
-- ---------------------------------------------------------------------
create table public.resource_categories (
  key text primary key,
  label_vi text not null,
  label_en text not null,
  flow_stage text not null check (flow_stage in ('input','operations','distribution','cash')),
  sort_order smallint not null default 0
);
insert into public.resource_categories (key, label_vi, label_en, flow_stage, sort_order) values
  ('supplier',              'Nhà cung cấp',          'Supplier',              'input',        10),
  ('personnel',             'Nhân sự chủ chốt',      'Critical personnel',    'input',        20),
  ('equipment',             'Máy móc, thiết bị',     'Equipment',             'input',        30),
  ('infrastructure',        'Hạ tầng vận hành',      'Infrastructure',        'operations',   40),
  ('process',               'Quy trình thiết yếu',   'Essential process',     'operations',   50),
  ('information_asset',     'Tài sản thông tin',     'Information asset',     'operations',   60),
  ('intellectual_property', 'Sở hữu trí tuệ',        'Intellectual property', 'operations',   70),
  ('inventory',             'Hàng tồn kho',          'Inventory',             'distribution', 80),
  ('distribution_channel',  'Kênh phân phối',        'Distribution channel',  'distribution', 90),
  ('customer',              'Khách hàng chiến lược', 'Strategic customer',    'distribution', 100),
  ('cash',                  'Tiền và vốn lưu động',  'Cash & working capital','cash',         110),
  ('other',                 'Khác',                  'Other',                 'operations',   120);

-- ---------------------------------------------------------------------
-- Resources (supertype — DATABASE_DESIGN D3)
-- ---------------------------------------------------------------------
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  name text not null check (char_length(trim(name)) between 1 and 200),
  category text not null references public.resource_categories(key),
  description text,
  owner_employee_id uuid,
  department_id uuid,
  status text not null default 'active' check (status in ('active','at_risk','inactive','retired')),
  importance_level smallint not null default 3 check (importance_level between 1 and 5),
  dependency_level smallint not null default 3 check (dependency_level between 1 and 5),
  replacement_difficulty smallint not null default 3 check (replacement_difficulty between 1 and 5),
  location text,
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, department_id)
    references public.departments (organization_id, id) on delete set null (department_id)
);
create index resources_org_category_idx on public.resources(organization_id, category);

-- ---------------------------------------------------------------------
-- Employees
-- ---------------------------------------------------------------------
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 1 and 200),
  title text,
  email text,
  phone text,
  department_id uuid,
  user_id uuid references auth.users(id) on delete set null,
  employment_status text not null default 'active' check (employment_status in ('active','on_leave','left')),
  resource_id uuid,              -- set when registered as critical personnel
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (resource_id),
  foreign key (organization_id, department_id)
    references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, resource_id)
    references public.resources (organization_id, id) on delete set null (resource_id)
);

alter table public.departments add foreign key (organization_id, head_employee_id)
  references public.employees (organization_id, id) on delete set null (head_employee_id);
alter table public.resources add foreign key (organization_id, owner_employee_id)
  references public.employees (organization_id, id) on delete set null (owner_employee_id);

-- ---------------------------------------------------------------------
-- Resource dependencies (graph edges)
-- from_resource "depends on" to_resource
-- ---------------------------------------------------------------------
create table public.resource_dependencies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  from_resource_id uuid not null,
  to_resource_id uuid not null,
  dependency_type text not null default 'other'
    check (dependency_type in ('supplies','operates','stores','sells_through','knows','hosts','approves','finances','other')),
  strength smallint not null default 3 check (strength between 1 and 5),
  is_single_point boolean not null default false,
  description text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, from_resource_id, to_resource_id, dependency_type),
  check (from_resource_id <> to_resource_id),
  foreign key (organization_id, from_resource_id) references public.resources (organization_id, id) on delete cascade,
  foreign key (organization_id, to_resource_id) references public.resources (organization_id, id) on delete cascade
);

-- ---------------------------------------------------------------------
-- Documents (information layer)
-- ---------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  doc_type text not null default 'file'
    check (doc_type in ('file','spreadsheet','link','note','record','paper_reference')),
  description text,
  storage_path text,
  file_name text,
  mime_type text,
  size_bytes bigint,
  external_url text check (external_url is null or external_url ~* '^https?://'),
  source_system text,
  owner_employee_id uuid,
  department_id uuid,
  document_date date,
  valid_until date,
  last_reviewed_at date,
  content_hash text,
  resource_id uuid,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  unique (resource_id),
  check (storage_path is null or storage_path like organization_id::text || '/%'),
  foreign key (organization_id, owner_employee_id) references public.employees (organization_id, id) on delete set null (owner_employee_id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete set null (resource_id)
);

-- ---------------------------------------------------------------------
-- Evidence
-- ---------------------------------------------------------------------
create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  description text,
  source_type text not null
    check (source_type in ('document','data_record','observation','interview','meeting','system_export','knowledge_record')),
  source_description text not null check (char_length(trim(source_description)) >= 1),
  document_id uuid,
  knowledge_record_id uuid,       -- Phase 2 FK
  meeting_id uuid,                -- Phase 3 FK
  data_ref jsonb,
  collected_at date not null default current_date,
  collected_by_employee_id uuid,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','disputed','superseded')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  verification_note text,
  basis text not null default 'actual' check (basis in ('actual','estimate','forecast')),
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  check (collected_at <= current_date + 1),
  foreign key (organization_id, document_id) references public.documents (organization_id, id) on delete restrict,
  foreign key (organization_id, collected_by_employee_id) references public.employees (organization_id, id) on delete set null (collected_by_employee_id)
);
create index evidence_org_status_idx on public.evidence(organization_id, verification_status);

create table public.evidence_resources (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  evidence_id uuid not null,
  resource_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (evidence_id, resource_id),
  foreign key (organization_id, evidence_id) references public.evidence (organization_id, id) on delete cascade,
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete restrict
);

-- ---------------------------------------------------------------------
-- Findings (risks, issues, bottlenecks, … — DATABASE_DESIGN D4)
-- ---------------------------------------------------------------------
create table public.findings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  description text,
  kind text not null default 'observation'
    check (kind in ('risk','dependency','concentration','bottleneck','duplicate_information','outdated_document',
                    'unused_resource','process_delay','department_imbalance','gap','observation')),
  principle smallint check (principle between 13 and 17),
  assertion_type text not null default 'hypothesis' check (assertion_type in ('fact','hypothesis','interpretation')),
  severity smallint not null default 3 check (severity between 1 and 5),
  location text,
  estimated_impact text,
  impact_amount numeric(18,2),
  impact_basis text check (impact_basis in ('actual','estimate','forecast')),
  responsible_employee_id uuid,
  department_id uuid,
  status text not null default 'detected'
    check (status in ('detected','analyzed','approved','in_progress','verified','closed')),
  status_changed_at timestamptz not null default now(),
  status_note text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  check (impact_amount is null or impact_basis is not null),
  foreign key (organization_id, responsible_employee_id) references public.employees (organization_id, id) on delete set null (responsible_employee_id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id)
);
create index findings_org_status_idx on public.findings(organization_id, status);

create table public.finding_evidence (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  finding_id uuid not null,
  evidence_id uuid not null,
  relevance_note text,
  created_at timestamptz not null default now(),
  primary key (finding_id, evidence_id),
  foreign key (organization_id, finding_id) references public.findings (organization_id, id) on delete cascade,
  foreign key (organization_id, evidence_id) references public.evidence (organization_id, id) on delete restrict
);
create index finding_evidence_evidence_idx on public.finding_evidence(evidence_id);

create table public.finding_resources (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  finding_id uuid not null,
  resource_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (finding_id, resource_id),
  foreign key (organization_id, finding_id) references public.findings (organization_id, id) on delete cascade,
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete restrict
);
create index finding_resources_resource_idx on public.finding_resources(resource_id);

-- ---------------------------------------------------------------------
-- Recommendations
-- ---------------------------------------------------------------------
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  description text not null check (char_length(trim(description)) >= 1),  -- recommended action
  rationale text,                -- why it matters
  expected_benefit text,
  priority smallint not null default 3 check (priority between 1 and 5),
  effort text check (effort in ('low','medium','high')),
  responsible_employee_id uuid,
  due_date date,
  status text not null default 'proposed'
    check (status in ('proposed','accepted','rejected','in_progress','done','cancelled')),
  status_changed_at timestamptz not null default now(),
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, responsible_employee_id) references public.employees (organization_id, id) on delete set null (responsible_employee_id)
);

create table public.recommendation_findings (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  recommendation_id uuid not null,
  finding_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (recommendation_id, finding_id),
  foreign key (organization_id, recommendation_id) references public.recommendations (organization_id, id) on delete cascade,
  foreign key (organization_id, finding_id) references public.findings (organization_id, id) on delete restrict
);
create index recommendation_findings_finding_idx on public.recommendation_findings(finding_id);

-- ---------------------------------------------------------------------
-- Decisions and outcomes
-- ---------------------------------------------------------------------
create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  description text not null check (char_length(trim(description)) >= 1),
  expected_impact text,
  risk text,
  decision_owner_employee_id uuid,
  decided_by uuid references auth.users(id) on delete set null,
  decision_date date,
  review_date date,
  status text not null default 'draft'
    check (status in ('draft','decided','implementing','completed','reversed')),
  status_changed_at timestamptz not null default now(),
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  check (status = 'draft' or decision_date is not null),
  foreign key (organization_id, decision_owner_employee_id) references public.employees (organization_id, id) on delete set null (decision_owner_employee_id)
);

create table public.decision_evidence (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  decision_id uuid not null,
  evidence_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (decision_id, evidence_id),
  foreign key (organization_id, decision_id) references public.decisions (organization_id, id) on delete cascade,
  foreign key (organization_id, evidence_id) references public.evidence (organization_id, id) on delete restrict
);
create index decision_evidence_evidence_idx on public.decision_evidence(evidence_id);

create table public.decision_recommendations (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  decision_id uuid not null,
  recommendation_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (decision_id, recommendation_id),
  foreign key (organization_id, decision_id) references public.decisions (organization_id, id) on delete cascade,
  foreign key (organization_id, recommendation_id) references public.recommendations (organization_id, id) on delete restrict
);
create index decision_recommendations_rec_idx on public.decision_recommendations(recommendation_id);

create table public.outcomes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  decision_id uuid not null,
  expected_outcome text not null check (char_length(trim(expected_outcome)) >= 1),
  actual_outcome text,
  metric_name text,
  unit text,
  expected_value numeric(18,2),
  actual_value numeric(18,2),
  variance numeric(18,2) generated always as (actual_value - expected_value) stored,
  measured_at date,
  lessons_learned text,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','disputed')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, code),
  check (verification_status <> 'verified' or (actual_outcome is not null and measured_at is not null)),
  foreign key (organization_id, decision_id) references public.decisions (organization_id, id) on delete restrict
);
create index outcomes_decision_idx on public.outcomes(decision_id);

-- ---------------------------------------------------------------------
-- Codes, updated_at and audit triggers for every tenant table
-- ---------------------------------------------------------------------
create trigger resources_code before insert on public.resources for each row execute function app.assign_code('NL');
create trigger documents_code before insert on public.documents for each row execute function app.assign_code('TL');
create trigger evidence_code before insert on public.evidence for each row execute function app.assign_code('BC');
create trigger findings_code before insert on public.findings for each row execute function app.assign_code('PH');
create trigger recommendations_code before insert on public.recommendations for each row execute function app.assign_code('KN');
create trigger decisions_code before insert on public.decisions for each row execute function app.assign_code('QD');
create trigger outcomes_code before insert on public.outcomes for each row execute function app.assign_code('KQ');

do $$
declare t text;
begin
  foreach t in array array['departments','employees','resources','resource_dependencies','documents','evidence',
                           'findings','recommendations','decisions','outcomes']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function app.touch_updated_at()', t || '_touch', t);
  end loop;
  foreach t in array array['departments','employees','resources','resource_dependencies','documents','evidence',
                           'evidence_resources','findings','finding_evidence','finding_resources','recommendations',
                           'recommendation_findings','decisions','decision_evidence','decision_recommendations','outcomes']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function app.audit_row()', t || '_audit', t);
  end loop;
end $$;
