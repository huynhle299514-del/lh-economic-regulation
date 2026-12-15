-- =====================================================================
-- Phase 2 · Migration 1: economic data (additive only)
-- Suppliers, customers, products, warehouses (each linkable to a strategic
-- resource), procurement & sales records with lines, an inventory ledger,
-- financial records, the bottleneck registry, processes / RACI / KPIs,
-- and rebalancing fields on recommendations.
-- Conventions follow DATABASE_DESIGN §3: organization_id + composite FKs,
-- data_origin, basis (actual / estimate / forecast), audit and RLS.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Master data
-- ---------------------------------------------------------------------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  name text not null check (char_length(trim(name)) between 1 and 200),
  tax_code text,
  contact_name text,
  phone text,
  email text,
  address text,
  category text,
  payment_terms_days integer not null default 30 check (payment_terms_days between 0 and 365),
  resource_id uuid,
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete set null (resource_id)
);
create unique index suppliers_name_uidx on public.suppliers(organization_id, lower(name)) where archived_at is null;

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  name text not null check (char_length(trim(name)) between 1 and 200),
  segment text not null default 'other' check (segment in ('contractor','retailer','developer','individual','other')),
  tax_code text,
  contact_name text,
  phone text,
  email text,
  address text,
  credit_terms_days integer not null default 30 check (credit_terms_days between 0 and 365),
  credit_limit numeric(18,2) check (credit_limit is null or credit_limit >= 0),
  resource_id uuid,
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete set null (resource_id)
);
create unique index customers_name_uidx on public.customers(organization_id, lower(name)) where archived_at is null;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  sku text,
  name text not null check (char_length(trim(name)) between 1 and 200),
  category text,
  unit text not null default 'cái' check (char_length(trim(unit)) between 1 and 30),
  standard_cost numeric(18,2) check (standard_cost is null or standard_cost >= 0),
  list_price numeric(18,2) check (list_price is null or list_price >= 0),
  reorder_point numeric(18,4) not null default 0 check (reorder_point >= 0),
  lead_time_days integer check (lead_time_days is null or lead_time_days between 0 and 365),
  resource_id uuid,
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete set null (resource_id)
);
create unique index products_sku_uidx on public.products(organization_id, lower(sku)) where sku is not null and archived_at is null;

create table public.warehouses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 200),
  location text,
  department_id uuid,
  resource_id uuid,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete set null (resource_id)
);
create unique index warehouses_name_uidx on public.warehouses(organization_id, lower(name)) where archived_at is null;

-- ---------------------------------------------------------------------
-- Procurement and sales records
-- ---------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  txn_type text not null check (txn_type in ('purchase','sale')),
  supplier_id uuid,
  customer_id uuid,
  department_id uuid,
  document_date date not null,
  due_date date,
  settled_date date,
  status text not null default 'confirmed' check (status in ('draft','confirmed','cancelled')),
  basis text not null default 'actual' check (basis in ('actual','estimate','forecast')),
  total_amount numeric(18,2) not null default 0,   -- maintained from lines
  cost_amount numeric(18,2) not null default 0,    -- sales: cost of goods sold at moving average cost
  currency char(3) not null default 'VND',
  external_ref text,                               -- invoice / delivery note number
  document_id uuid,
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, code),
  check ((txn_type = 'purchase' and supplier_id is not null and customer_id is null)
      or (txn_type = 'sale' and customer_id is not null and supplier_id is null)),
  check (due_date is null or due_date >= document_date),
  check (settled_date is null or settled_date >= document_date),
  check (document_date <= current_date + 366),
  foreign key (organization_id, supplier_id) references public.suppliers (organization_id, id) on delete restrict,
  foreign key (organization_id, customer_id) references public.customers (organization_id, id) on delete restrict,
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, document_id) references public.documents (organization_id, id) on delete set null (document_id)
);
create index transactions_org_type_date_idx on public.transactions(organization_id, txn_type, document_date);
create index transactions_supplier_idx on public.transactions(supplier_id);
create index transactions_customer_idx on public.transactions(customer_id);

create table public.transaction_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  transaction_id uuid not null,
  product_id uuid not null,
  warehouse_id uuid not null,
  quantity numeric(18,4) not null check (quantity > 0),
  unit_price numeric(18,2) not null check (unit_price >= 0),
  unit_cost numeric(18,2) check (unit_cost is null or unit_cost >= 0),
  amount numeric(18,2) generated always as (round(quantity * unit_price, 2)) stored,
  cost_amount numeric(18,2) generated always as (round(quantity * coalesce(unit_cost, 0), 2)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, transaction_id) references public.transactions (organization_id, id) on delete cascade,
  foreign key (organization_id, product_id) references public.products (organization_id, id) on delete restrict,
  foreign key (organization_id, warehouse_id) references public.warehouses (organization_id, id) on delete restrict
);
create index transaction_lines_txn_idx on public.transaction_lines(transaction_id);
create index transaction_lines_product_idx on public.transaction_lines(product_id);

-- The inventory ledger. Rows with transaction_line_id are derived from
-- confirmed actual transactions; rows without it are opening balances and
-- stock-count adjustments entered by hand.
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null,
  warehouse_id uuid not null,
  movement_date date not null,
  quantity numeric(18,4) not null check (quantity <> 0),
  unit_cost numeric(18,2) not null default 0 check (unit_cost >= 0),
  value numeric(18,2) generated always as (round(quantity * unit_cost, 2)) stored,
  reason text not null check (reason in ('opening','purchase','sale','adjustment','return')),
  transaction_id uuid,
  transaction_line_id uuid,
  basis text not null default 'actual' check (basis in ('actual','estimate','forecast')),
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  check ((transaction_line_id is null) = (reason in ('opening','adjustment','return'))),
  check (movement_date <= current_date + 1),
  foreign key (organization_id, product_id) references public.products (organization_id, id) on delete restrict,
  foreign key (organization_id, warehouse_id) references public.warehouses (organization_id, id) on delete restrict,
  foreign key (organization_id, transaction_id) references public.transactions (organization_id, id) on delete cascade,
  foreign key (organization_id, transaction_line_id) references public.transaction_lines (organization_id, id) on delete cascade
);
create index inventory_movements_pw_idx on public.inventory_movements(organization_id, product_id, warehouse_id, movement_date);
create index inventory_movements_txn_idx on public.inventory_movements(transaction_id);

-- Period figures for businesses without a transaction ledger, and for
-- balances the ledger cannot know (cash, operating expenses).
create table public.financial_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric text not null check (metric in ('revenue','cogs','accounts_receivable','accounts_payable','inventory_value',
                                         'cash','operating_expense','purchases')),
  period_start date not null,
  period_end date not null,
  amount numeric(18,2) not null,
  basis text not null default 'actual' check (basis in ('actual','estimate','forecast')),
  department_id uuid,
  evidence_id uuid,
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  check (period_end >= period_start),
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, evidence_id) references public.evidence (organization_id, id) on delete set null (evidence_id)
);
create index financial_records_org_metric_idx on public.financial_records(organization_id, metric, period_end desc);

-- ---------------------------------------------------------------------
-- Accountability: processes, steps, RACI, KPIs
-- ---------------------------------------------------------------------
create table public.processes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  name text not null check (char_length(trim(name)) between 1 and 200),
  description text,
  department_id uuid,
  owner_employee_id uuid,
  resource_id uuid,
  criticality smallint not null default 3 check (criticality between 1 and 5),
  target_cycle_days numeric(8,2) check (target_cycle_days is null or target_cycle_days >= 0),
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, owner_employee_id) references public.employees (organization_id, id) on delete set null (owner_employee_id),
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete set null (resource_id)
);

create table public.process_steps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  process_id uuid not null,
  seq smallint not null check (seq between 1 and 99),
  name text not null check (char_length(trim(name)) between 1 and 200),
  expected_output text,
  department_id uuid,
  sla_days numeric(8,2) check (sla_days is null or sla_days >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (process_id, seq),
  foreign key (organization_id, process_id) references public.processes (organization_id, id) on delete cascade,
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id)
);

create table public.responsibilities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  process_id uuid not null,
  process_step_id uuid,
  employee_id uuid,
  department_id uuid,
  raci_role char(1) not null check (raci_role in ('R','A','C','I')),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  check ((employee_id is null) <> (department_id is null)),
  foreign key (organization_id, process_id) references public.processes (organization_id, id) on delete cascade,
  foreign key (organization_id, process_step_id) references public.process_steps (organization_id, id) on delete cascade,
  foreign key (organization_id, employee_id) references public.employees (organization_id, id) on delete cascade,
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete cascade
);
-- one Accountable per process (or per step)
create unique index responsibilities_one_a_uidx on public.responsibilities
  (process_id, coalesce(process_step_id, '00000000-0000-0000-0000-000000000000'::uuid)) where raci_role = 'A';
create unique index responsibilities_uidx on public.responsibilities
  (process_id, coalesce(process_step_id, '00000000-0000-0000-0000-000000000000'::uuid),
   coalesce(employee_id, department_id), raci_role);

create table public.kpis (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  name text not null check (char_length(trim(name)) between 1 and 200),
  description text,
  unit text not null default '' ,
  direction text not null default 'higher_better' check (direction in ('higher_better','lower_better')),
  target numeric(18,4),
  frequency text not null default 'monthly' check (frequency in ('weekly','monthly','quarterly')),
  owner_employee_id uuid,
  department_id uuid,
  process_id uuid,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, owner_employee_id) references public.employees (organization_id, id) on delete set null (owner_employee_id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, process_id) references public.processes (organization_id, id) on delete set null (process_id)
);

create table public.kpi_values (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kpi_id uuid not null,
  period_start date not null,
  period_end date not null,
  value numeric(18,4) not null,
  basis text not null default 'actual' check (basis in ('actual','estimate','forecast')),
  evidence_id uuid,
  notes text,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (kpi_id, period_start),
  check (period_end >= period_start),
  foreign key (organization_id, kpi_id) references public.kpis (organization_id, id) on delete cascade,
  foreign key (organization_id, evidence_id) references public.evidence (organization_id, id) on delete set null (evidence_id)
);

-- ---------------------------------------------------------------------
-- Bottleneck registry (Module 5). A bottleneck becomes part of the
-- evidence chain through finding_id.
-- ---------------------------------------------------------------------
create table public.bottlenecks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 300),
  description text,
  area text not null default 'process'
    check (area in ('approval','capacity','information','inventory','cash','people','process','supplier','customer','other')),
  process_id uuid,
  department_id uuid,
  resource_id uuid,
  owner_employee_id uuid,
  queue_size numeric(12,2) check (queue_size is null or queue_size >= 0),
  avg_delay_days numeric(8,2) check (avg_delay_days is null or avg_delay_days >= 0),
  impact_amount numeric(18,2),
  impact_basis text check (impact_basis in ('actual','estimate','forecast')),
  measurement_basis text not null default 'estimate' check (measurement_basis in ('actual','estimate','forecast')),
  measured_at date not null default current_date,
  severity smallint not null default 3 check (severity between 1 and 5),
  status text not null default 'open' check (status in ('open','monitoring','resolved')),
  finding_id uuid,
  data_origin text not null default 'manual' check (data_origin in ('manual','import','integration','system','ai','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, code),
  check (impact_amount is null or impact_basis is not null),
  foreign key (organization_id, process_id) references public.processes (organization_id, id) on delete set null (process_id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id) on delete set null (department_id),
  foreign key (organization_id, resource_id) references public.resources (organization_id, id) on delete set null (resource_id),
  foreign key (organization_id, owner_employee_id) references public.employees (organization_id, id) on delete set null (owner_employee_id),
  foreign key (organization_id, finding_id) references public.findings (organization_id, id) on delete set null (finding_id)
);
create index bottlenecks_org_status_idx on public.bottlenecks(organization_id, status);

-- ---------------------------------------------------------------------
-- Rebalancing recommendations (additive columns)
-- ---------------------------------------------------------------------
alter table public.recommendations
  add column kind text not null default 'general'
    check (kind in ('general','rebalancing','procurement_timing','collection','pricing','process')),
  add column from_resource_id uuid,
  add column to_resource_id uuid,
  add column expected_amount numeric(18,2),
  add column expected_amount_basis text check (expected_amount_basis in ('actual','estimate','forecast')),
  add constraint recommendations_amount_basis_chk check (expected_amount is null or expected_amount_basis is not null),
  add constraint recommendations_rebalance_chk check (from_resource_id is null or from_resource_id is distinct from to_resource_id),
  add constraint recommendations_from_res_fk foreign key (organization_id, from_resource_id)
    references public.resources (organization_id, id) on delete set null (from_resource_id),
  add constraint recommendations_to_res_fk foreign key (organization_id, to_resource_id)
    references public.resources (organization_id, id) on delete set null (to_resource_id);

-- ---------------------------------------------------------------------
-- Codes
-- ---------------------------------------------------------------------
create trigger suppliers_code before insert on public.suppliers for each row execute function app.assign_code('NCC');
create trigger customers_code before insert on public.customers for each row execute function app.assign_code('KH');
create trigger products_code before insert on public.products for each row execute function app.assign_code('SP');
create trigger processes_code before insert on public.processes for each row execute function app.assign_code('QT');
create trigger kpis_code before insert on public.kpis for each row execute function app.assign_code('CS');
create trigger bottlenecks_code before insert on public.bottlenecks for each row execute function app.assign_code('DN');

create or replace function app.assign_txn_code() returns trigger
language plpgsql as $$
begin
  if new.code is null or new.code = '' then
    new.code := app.next_code(new.organization_id, case new.txn_type when 'purchase' then 'MH' else 'BH' end);
  end if;
  return new;
end $$;
create trigger transactions_code before insert on public.transactions for each row execute function app.assign_txn_code();

-- ---------------------------------------------------------------------
-- Inventory: moving average cost and ledger sync
-- ---------------------------------------------------------------------
create or replace function app.avg_cost(p_org uuid, p_product uuid) returns numeric
language sql stable security invoker set search_path = '' as $$
  -- moving average of what is on hand; if the books show no positive stock
  -- (e.g. sales recorded before the purchase), use the latest receipt cost
  select coalesce(
    (select case when sum(quantity) > 0 and sum(value) > 0 then round(sum(value) / sum(quantity), 2) end
       from public.inventory_movements
      where organization_id = p_org and product_id = p_product and basis = 'actual'),
    (select unit_cost from public.inventory_movements
      where organization_id = p_org and product_id = p_product and basis = 'actual' and quantity > 0
      order by movement_date desc, created_at desc limit 1),
    (select standard_cost from public.products where id = p_product and organization_id = p_org),
    0)
$$;

create or replace function app.txn_line_cost() returns trigger
language plpgsql as $$
declare v_type text;
begin
  select txn_type into v_type from public.transactions where id = new.transaction_id and organization_id = new.organization_id;
  if v_type = 'purchase' then
    new.unit_cost := new.unit_price;
  elsif new.unit_cost is null or (tg_op = 'UPDATE' and new.product_id is distinct from old.product_id) then
    new.unit_cost := app.avg_cost(new.organization_id, new.product_id);
  end if;
  return new;
end $$;
create trigger transaction_lines_cost before insert or update on public.transaction_lines
  for each row execute function app.txn_line_cost();

-- Recompute totals and regenerate derived movements for one transaction.
-- Security definer: derived movements are not writable by users directly.
create or replace function app.sync_txn(p_txn uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.transactions where id = p_txn;
  if v_org is null then return; end if;
  if auth.uid() is not null and not app.can_write(v_org) then
    raise exception 'Bạn không có quyền chỉnh sửa giao dịch này.' using errcode = '42501';
  end if;
  update public.transactions t set
    total_amount = coalesce((select sum(amount) from public.transaction_lines where transaction_id = p_txn), 0),
    cost_amount  = coalesce((select sum(cost_amount) from public.transaction_lines where transaction_id = p_txn), 0)
  where t.id = p_txn;

  delete from public.inventory_movements where transaction_id = p_txn;

  insert into public.inventory_movements (organization_id, product_id, warehouse_id, movement_date, quantity, unit_cost,
                                          reason, transaction_id, transaction_line_id, basis, data_origin, created_by)
  select l.organization_id, l.product_id, l.warehouse_id, t.document_date,
         case t.txn_type when 'purchase' then l.quantity else -l.quantity end,
         coalesce(l.unit_cost, 0),
         t.txn_type, t.id, l.id, 'actual', t.data_origin, t.created_by
    from public.transaction_lines l
    join public.transactions t on t.id = l.transaction_id
   where t.id = p_txn and t.status = 'confirmed' and t.basis = 'actual';
end $$;

create or replace function app.trg_line_sync() returns trigger
language plpgsql as $$
begin
  perform app.sync_txn(coalesce(new.transaction_id, old.transaction_id));
  if tg_op = 'UPDATE' and new.transaction_id is distinct from old.transaction_id then
    perform app.sync_txn(old.transaction_id);
  end if;
  return null;
end $$;
create trigger transaction_lines_sync after insert or update or delete on public.transaction_lines
  for each row execute function app.trg_line_sync();

create or replace function app.trg_txn_sync() returns trigger
language plpgsql as $$
begin
  perform app.sync_txn(new.id);
  return null;
end $$;
create trigger transactions_sync after update of status, basis, txn_type, document_date on public.transactions
  for each row execute function app.trg_txn_sync();

-- ---------------------------------------------------------------------
-- touch + audit
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['suppliers','customers','products','warehouses','transactions','transaction_lines',
                           'inventory_movements','financial_records','processes','process_steps','kpis','kpi_values','bottlenecks']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function app.touch_updated_at()', t || '_touch', t);
  end loop;
  foreach t in array array['suppliers','customers','products','warehouses','transactions','transaction_lines',
                           'financial_records','processes','process_steps','responsibilities','kpis','kpi_values','bottlenecks']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row
                    when (current_setting(''app.seeding'', true) is distinct from ''on'')
                    execute function app.audit_row()', t || '_audit', t);
  end loop;
end $$;
-- only hand-entered movements are audited; derived ones follow their transaction
create trigger inventory_movements_audit_iu after insert or update on public.inventory_movements
  for each row when (new.transaction_line_id is null and current_setting('app.seeding', true) is distinct from 'on')
  execute function app.audit_row();
create trigger inventory_movements_audit_d after delete on public.inventory_movements
  for each row when (old.transaction_line_id is null and current_setting('app.seeding', true) is distinct from 'on')
  execute function app.audit_row();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  -- entities: members read, writers create/update, governors delete
  foreach t in array array['suppliers','customers','products','warehouses','transactions','financial_records',
                           'processes','kpis','bottlenecks']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (app.is_member(organization_id))', t||'_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (app.can_write(organization_id))', t||'_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (app.can_write(organization_id)) with check (app.can_write(organization_id))', t||'_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (app.can_govern(organization_id))', t||'_delete', t);
  end loop;
  -- parts of a record: writers edit them freely
  foreach t in array array['transaction_lines','process_steps','responsibilities','kpi_values']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (app.is_member(organization_id))', t||'_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (app.can_write(organization_id))', t||'_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (app.can_write(organization_id)) with check (app.can_write(organization_id))', t||'_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (app.can_write(organization_id))', t||'_delete', t);
  end loop;
end $$;

alter table public.inventory_movements enable row level security;
create policy inventory_movements_select on public.inventory_movements for select to authenticated
  using (app.is_member(organization_id));
create policy inventory_movements_insert on public.inventory_movements for insert to authenticated
  with check (app.can_write(organization_id) and transaction_line_id is null);
create policy inventory_movements_update on public.inventory_movements for update to authenticated
  using (app.can_write(organization_id) and transaction_line_id is null)
  with check (app.can_write(organization_id) and transaction_line_id is null);
create policy inventory_movements_delete on public.inventory_movements for delete to authenticated
  using (app.can_write(organization_id) and transaction_line_id is null);

revoke all on public.suppliers, public.customers, public.products, public.warehouses, public.transactions,
  public.transaction_lines, public.inventory_movements, public.financial_records, public.processes,
  public.process_steps, public.responsibilities, public.kpis, public.kpi_values, public.bottlenecks from anon;

revoke execute on function app.sync_txn(uuid), app.avg_cost(uuid, uuid) from public, anon;
grant execute on function app.sync_txn(uuid), app.avg_cost(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- save_recommendation: now also stores kind and rebalancing fields
-- ---------------------------------------------------------------------
create or replace function public.save_recommendation(
  p_org uuid, p_id uuid, p jsonb, p_finding_ids uuid[]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if p_finding_ids is null or cardinality(p_finding_ids) = 0 then
    raise exception 'Khuyến nghị phải liên kết với ít nhất 1 phát hiện.' using errcode = 'P0001', hint = 'chain.recommendation_requires_finding';
  end if;
  if p_id is null then
    insert into public.recommendations (organization_id, title, description, rationale, expected_benefit, priority,
      effort, responsible_employee_id, due_date, status, kind, from_resource_id, to_resource_id,
      expected_amount, expected_amount_basis, created_by)
    values (p_org, p->>'title', p->>'description', nullif(p->>'rationale',''), nullif(p->>'expected_benefit',''),
      coalesce(nullif(p->>'priority','')::smallint, 3), nullif(p->>'effort',''),
      nullif(p->>'responsible_employee_id','')::uuid, nullif(p->>'due_date','')::date,
      coalesce(nullif(p->>'status',''), 'proposed'), coalesce(nullif(p->>'kind',''), 'general'),
      nullif(p->>'from_resource_id','')::uuid, nullif(p->>'to_resource_id','')::uuid,
      nullif(p->>'expected_amount','')::numeric, nullif(p->>'expected_amount_basis',''), auth.uid())
    returning id into v_id;
  else
    update public.recommendations set
      title = p->>'title', description = p->>'description', rationale = nullif(p->>'rationale',''),
      expected_benefit = nullif(p->>'expected_benefit',''),
      priority = coalesce(nullif(p->>'priority','')::smallint, priority), effort = nullif(p->>'effort',''),
      responsible_employee_id = nullif(p->>'responsible_employee_id','')::uuid,
      due_date = nullif(p->>'due_date','')::date, status = coalesce(nullif(p->>'status',''), status),
      kind = coalesce(nullif(p->>'kind',''), kind),
      from_resource_id = nullif(p->>'from_resource_id','')::uuid,
      to_resource_id = nullif(p->>'to_resource_id','')::uuid,
      expected_amount = nullif(p->>'expected_amount','')::numeric,
      expected_amount_basis = nullif(p->>'expected_amount_basis','')
    where id = p_id and organization_id = p_org
    returning id into v_id;
    if v_id is null then raise exception 'Không tìm thấy khuyến nghị.' using errcode = 'P0002'; end if;
  end if;

  delete from public.recommendation_findings where recommendation_id = v_id and finding_id <> all(p_finding_ids);
  insert into public.recommendation_findings (organization_id, recommendation_id, finding_id)
    select p_org, v_id, f from unnest(p_finding_ids) f on conflict do nothing;
  return v_id;
end $$;
