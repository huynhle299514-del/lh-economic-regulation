# LH Economic Regulation System — Database Design

> **Status:** Proposed (v1.0, 2026-12-15) · awaiting owner approval
> **Engine:** PostgreSQL 15+ on Supabase · **Derives from:** PRODUCT_MASTER_SPEC.md §4, §7 · ARCHITECTURE.md §5–6

**Design goal:** decide now the few things that are expensive to change later (tenancy, identity, the resource supertype, the evidence chain, provenance labels), so every later phase only **adds** tables and nullable columns. No phase should need to rename, split or re-key an existing table.

---

## 1. The core spine shared by all four phases

These entities and relationships are used by every phase. They are built in Phase 1 and never restructured.

```
                       ┌──────────────┐
       auth.users ───▶ │ profiles     │
                       └──────┬───────┘
                              │ memberships (role, expires_at, revoked_at)
                              ▼
                       ┌──────────────┐  kind: business | consultancy ; is_demo
                       │ organizations│◀──────────── every tenant table has organization_id
                       └──────┬───────┘
          ┌───────────────────┼──────────────────────────────────────────────┐
          ▼                   ▼                                              ▼
   ┌────────────┐      ┌────────────┐   resource_dependencies (graph)  ┌───────────┐
   │ departments│◀─────│ employees  │        ┌──────────────┐          │ documents │
   │ (tree)     │      └─────┬──────┘        ▼              │          └─────┬─────┘
   └─────┬──────┘            │ owner   ┌────────────┐──────┘                │
         └───────────────────┴────────▶│ resources  │◀── optional 1:1 link from
                                       │ (supertype)│    employees, documents,
                                       └─────┬──────┘    suppliers, customers,
                                             │           products, processes, …
                         INFORMATION         │ related resource
   documents/meetings/ ───▶ knowledge_records │
   transactions             │                ▼
                            └──────▶ ┌────────────┐  M:N  ┌────────────┐  M:N  ┌─────────────────┐
                                     │ evidence   │──────▶│ findings   │──────▶│ recommendations │
                                     └─────┬──────┘       └────────────┘       └────────┬────────┘
                                           │ M:N                                        │ M:N (optional)
                                           ▼                                            ▼
                                     ┌────────────┐ 1:N ┌──────────┐            ┌────────────┐
                                     │ decisions  │────▶│ outcomes │            │ tasks      │
                                     └────────────┘     └──────────┘            └────────────┘
                                                 audit_logs (every write, every table)
```

### 1.1 Shared entities (all phases)

| Entity | Role across phases |
|---|---|
| `organizations` | Tenant. Client businesses, LH itself (`kind = consultancy`) and demo orgs. |
| `profiles` / `memberships` | Users and their per-tenant role. Consultant access in Phase 3 is just a time-boxed membership. |
| `departments`, `employees` | Who owns, who is responsible — referenced by resources, findings, tasks, RACI, KPIs. |
| `resources` | Universal strategic registry (Module 1) and the node set of the dependency graph. Phase 2 suppliers/customers/products/warehouses plug in as resources. |
| `resource_dependencies` | Graph edges; concentration and single-point-of-failure analysis. |
| `documents` | Information layer: files, spreadsheets, links, notes. Phase 4 duplicate/outdated detection runs on it. |
| `knowledge_records` | Knowledge layer. |
| `evidence` | Evidence layer — the hinge of the whole product. |
| `findings` | Facts/hypotheses/interpretations about the business: risks (M1), issues & bottlenecks (M5), audit findings (Phase 3), AI-suggested findings once accepted (Phase 4). |
| `recommendations` | Proposed actions, always tied to findings. |
| `decisions`, `outcomes` | Decision and verified result; Phase 4 outcome verification compares them. |
| `tasks` | Implementation tracking for recommendations/decisions (Phase 1 minimal, Phase 3 project tasks). |
| `audit_logs` | Accountability and access trail. |

---

## 2. Key architectural decisions (made now to avoid redesign)

| # | Decision | Alternative rejected | Why it prevents redesign |
|---|---|---|---|
| D1 | **Shared schema, row-level tenancy** with `organization_id NOT NULL` on every tenant table + RLS | Schema-per-tenant / DB-per-tenant | Works on Supabase free tier; one migration path; scales to thousands of SMEs. Can move a large tenant out later by `organization_id`. |
| D2 | **Composite tenant keys**: every tenant table has `UNIQUE (organization_id, id)` and child FKs reference `(organization_id, parent_id)` | Plain `parent_id` FKs | DB guarantees a row can never point at another tenant's row, even from service-role code or AI workers. Painful to retrofit, trivial to start with. |
| D3 | **`resources` as supertype** with typed tables pointing to it (`supplier.resource_id`, `employee.resource_id`, …) — class-table inheritance | Separate unrelated registries; polymorphic `subject_type/subject_id` | One dependency graph and one risk model over all resource kinds; adding a new typed table never alters `resources`. Real FKs, no polymorphic integrity holes. |
| D4 | **One `findings` table** with `kind` for risks, issues, bottlenecks, duplicates, audit findings | Separate `risks`, `issues`, `bottlenecks` tables | One evidence rule, one improvement board, one report source. Phase 2/4 detectors just insert new kinds. |
| D5 | **Many-to-many link tables** for the chain (`finding_evidence`, `recommendation_findings`, `decision_evidence`, `decision_recommendations`, `*_resources`) | Single FK columns | Real audits have N:M relationships; single FKs would force a migration as soon as a second piece of evidence appears. |
| D6 | **Provenance columns from day one**: `data_origin` (manual, import, integration, system, ai, seed), `basis` on numeric facts (actual, estimate, forecast) | Add later | Spec's "never fabricate / separate forecasts" rules would otherwise require back-filling unknowable provenance. |
| D7 | **Ledger for inventory and money** (`inventory_movements`, `transactions` + lines) with snapshots/periodic balances alongside | Mutable "current stock" columns | DIO/DSO/DPO/aging/history all derive from a ledger; snapshots cover SMEs that only have period totals. |
| D8 | **Projects live in the client tenant**; LH relationship via `organization_relationships` and consultant memberships | Consulting data in LH's tenant | Findings/evidence created during an audit belong to the client from the start; handover = revoke LH memberships, nothing to copy. |
| D9 | **Text + CHECK constraints** (or small lookup tables) for statuses/kinds, not Postgres ENUM types | ENUM | Values can be added *and removed* with a simple migration. |
| D10 | **UUID primary keys** (`gen_random_uuid()`), plus per-org human codes | Serial IDs | Safe to generate client-side/offline, no ID leakage between tenants, safe merges from integrations. |
| D11 | **Soft archive** (`archived_at`) for chain entities; hard delete only for drafts with no links | Hard delete | Traceability chain never breaks; reports stay valid. |
| D12 | **Append-only `audit_logs`** via generic trigger, JSON diffs | App-level logging | Covers every writer (UI, seed, workers, AI) uniformly. |

---

## 3. Conventions

Every tenant table has:

```sql
id               uuid primary key default gen_random_uuid(),
organization_id  uuid not null references organizations(id) on delete cascade,
created_at       timestamptz not null default now(),
updated_at       timestamptz not null default now(),   -- maintained by trigger
created_by       uuid references auth.users(id),
data_origin      text not null default 'manual'
                 check (data_origin in ('manual','import','integration','system','ai','seed')),
unique (organization_id, id)                           -- target for composite FKs
```

Chain entities additionally have `code text not null` (unique per org, e.g. `BC-0001` for evidence) and `archived_at timestamptz`.

- Names: `snake_case`, plural tables, `<entity>_id` FKs, link tables `<a>_<b>` in chain order.
- Money: `numeric(18,2)` + `currency char(3) default 'VND'`. Quantities: `numeric(18,4)`.
- Levels (importance, dependency, replacement difficulty, severity): `smallint check (between 1 and 5)` with labels in i18n.
- Indexes: every FK; `(organization_id, <status>)` on board-style tables; `(organization_id, code)` unique.

---

## 4. Tenancy and access

### 4.1 Tables

```sql
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  kind text not null default 'business' check (kind in ('business','consultancy')),
  is_demo boolean not null default false,
  industry text, employee_count_range text, tax_code text,
  default_currency char(3) not null default 'VND',
  locale text not null default 'vi-VN',
  timezone text not null default 'Asia/Ho_Chi_Minh',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  archived_at timestamptz
);

create table profiles (                 -- 1:1 with auth.users
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, preferred_locale text default 'vi',
  created_at timestamptz not null default now()
);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','editor','viewer','consultant')),
  can_edit_diagnostics boolean not null default false,  -- Business Owner Mode grant
  granted_by uuid references auth.users(id),
  project_id uuid,                                       -- Phase 3: FK added then
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table org_counters (              -- human-readable codes
  organization_id uuid references organizations(id) on delete cascade,
  prefix text, next_value int not null default 1,
  primary key (organization_id, prefix)
);
```

### 4.2 Composite FK pattern (D2)

```sql
create table employees (
  ...,
  department_id uuid,
  foreign key (organization_id, department_id)
    references departments (organization_id, id)
);
```
A row in org A cannot reference a department in org B; Postgres rejects it.

### 4.3 RLS pattern

```sql
create function app.is_member(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = auth.uid()
      and m.revoked_at is null
      and (m.expires_at is null or m.expires_at > now()));
$$;

create function app.has_role(org uuid, roles text[]) returns boolean ...;  -- same + role = any(roles)

-- applied to every tenant table:
alter table resources enable row level security;
create policy sel on resources for select using (app.is_member(organization_id));
create policy ins on resources for insert with check (app.has_role(organization_id, array['owner','admin','editor','consultant']));
create policy upd on resources for update using (app.has_role(organization_id, array['owner','admin','editor','consultant']));
-- no delete policy on chain tables (archive instead); drafts deleted via security-definer function
```
Evidence verification and decision approval use narrower role sets (`owner`, `admin`, `consultant`).

---

## 5. Entity catalogue by phase

Legend: **P1** built in Phase 1 · P2/P3/P4 added later (additive only).

### 5.1 Organization & accountability (Module 2)

| Table | Phase | Key columns |
|---|---|---|
| `departments` | **P1** | name, code, parent_department_id (tree), head_employee_id, description |
| `employees` | **P1** | full_name, title, department_id, user_id (nullable — not every employee logs in), employment_status, resource_id (nullable, set when registered as critical personnel) |
| `processes` | P2 | name, department_id, owner_employee_id, description, criticality, resource_id |
| `process_steps` | P2 | process_id, seq, input, required_action, expected_output, verification_method, sla_days |
| `responsibilities` | P2 | RACI: process_id / process_step_id, employee_id or department_id, raci_role ∈ {R,A,C,I} |
| `workflow_runs` | P2 | process_id, started_at, due_at, completed_at, status, responsible_employee_id |
| `kpis`, `kpi_values` | P2 | definition (formula/unit/owner), period values with `basis` |

### 5.2 Strategic resources (Module 1)

| Table | Phase | Key columns |
|---|---|---|
| `resources` | **P1** | code, name, category (see below), description, owner_employee_id, department_id, status ∈ {active, at_risk, inactive, retired}, importance_level 1–5, dependency_level 1–5, replacement_difficulty 1–5, location, notes |
| `resource_dependencies` | **P1** | from_resource_id, to_resource_id, dependency_type ∈ {supplies, operates, stores, sells_through, knows, hosts, approves, other}, strength 1–5, is_single_point boolean, description; `check (from <> to)`, unique pair+type |
| `resource_categories` | **P1** (seeded lookup) | key, label_vi, label_en: supplier, customer, distribution_channel, personnel, information_asset, intellectual_property, infrastructure, process, inventory, cash, equipment, other |

Typed tables that link back to `resources` via nullable unique `resource_id`:
`employees` (P1), `documents` (P1), `suppliers` (P2), `customers` (P2), `products` (P2), `warehouses` (P2), `processes` (P2).

"Identified risks" on a resource = `findings` with `kind = 'risk'` linked through `finding_resources` (D4). Derived risk score = view combining importance × dependency × replacement difficulty × open-risk severity.

### 5.3 Information, knowledge and evidence

| Table | Phase | Key columns |
|---|---|---|
| `documents` | **P1** | code, title, doc_type ∈ {file, spreadsheet, link, note, record, paper_reference}, storage_path (Supabase Storage), external_url, source_system (e.g. "Google Drive (client)", "paper binder"), owner_employee_id, department_id, document_date, valid_until, last_reviewed_at, content_hash (P4 duplicate detection), resource_id |
| `meetings` | P3 (table may be created P1 if needed) | title, held_at, participants (link table), notes, project_id |
| `knowledge_records` | P2 (schema reserved) | code, kind ∈ {rule, procedure, dependency, workflow, concentration, other}, title, body, assertion_type, status; links `knowledge_sources` to documents/meetings |
| `evidence` | **P1** | code (Evidence ID), title, description, source_type ∈ {document, data_record, observation, interview, meeting, system_export, knowledge_record}, source_description, document_id, knowledge_record_id (P2), meeting_id (P3), data_ref jsonb (e.g. `{"table":"transactions","ids":[...],"query":"…"}`), collected_at, collected_by, verification_status ∈ {unverified, verified, disputed, superseded}, verified_by, verified_at, verification_note, `basis` |
| `evidence_resources` | **P1** | evidence_id, resource_id (related resource; M:N) |

### 5.4 Findings → recommendations → decisions → outcomes

| Table | Phase | Key columns |
|---|---|---|
| `findings` | **P1** | code, title, description, kind ∈ {risk, dependency, concentration, bottleneck, duplicate_information, outdated_document, unused_resource, process_delay, department_imbalance, gap, observation}, principle ∈ {13,14,15,16,17} (nullable), assertion_type ∈ {fact, hypothesis, interpretation}, severity 1–5, location, estimated_impact (text) + impact_amount (numeric, nullable) + impact_basis, responsible_employee_id, status ∈ {detected, analyzed, approved, in_progress, verified, closed}, status_changed_at, project_id (P3), visibility (P3) |
| `finding_evidence` | **P1** | finding_id, evidence_id, relevance_note |
| `finding_resources` | **P1** | finding_id, resource_id (affected resources) |
| `recommendations` | **P1** | code, title, description (recommended action), rationale (why it matters), expected_benefit, priority 1–5, effort, responsible_employee_id, due_date, status ∈ {proposed, accepted, rejected, in_progress, done, cancelled}, project_id (P3), ai_suggestion_id (P4) |
| `recommendation_findings` | **P1** | recommendation_id, finding_id (≥1 required) |
| `decisions` | **P1** | code, description, expected_impact, risk, decision_owner_employee_id, decided_by (user), decision_date, status ∈ {draft, decided, implementing, completed, reversed}, review_date |
| `decision_evidence` | **P1** | decision_id, evidence_id |
| `decision_recommendations` | **P1** | decision_id, recommendation_id (optional) |
| `outcomes` | **P1** | decision_id, expected_outcome, actual_outcome, expected_value / actual_value (numeric, nullable) + unit, variance (generated), measured_at, lessons_learned, verification_status, verified_by |
| `outcome_evidence` | P4 (reserved name) | outcome_id, evidence_id — for outcome verification |
| `tasks` | **P3** (deferred from P1; recommendation/decision follow-up is tracked through decision status and outcomes for now) | title, description, assignee_employee_id, due_date, status ∈ {todo, doing, blocked, done}, recommendation_id, decision_id, finding_id, project_id (P3), parent_task_id |

### 5.5 Economic data (Modules 3 & 4) — Phase 2

| Table | Key columns |
|---|---|
| `suppliers` | resource_id, name, tax_code, contact, payment_terms_days, category |
| `customers` | resource_id, name, segment, credit_terms_days |
| `products` | resource_id, sku, name, category, unit, standard_cost, list_price, reorder_point |
| `warehouses` | resource_id, name, location, department_id |
| `transactions` | code, txn_type ∈ {purchase, sale, receipt, payment, transfer, adjustment, expense}, counterparty supplier_id / customer_id, department_id, document_date, due_date, settled_date, status, total_amount, currency, basis, external_ref, source_record_id (P4) |
| `transaction_lines` | transaction_id, product_id, warehouse_id, quantity, unit_price, unit_cost, amount |
| `inventory_movements` | product_id, warehouse_id, movement_date, quantity (+/-), unit_cost, transaction_line_id, reason — the ledger |
| `inventory_snapshots` | product_id, warehouse_id, as_of_date, quantity, value, basis — for clients who only have periodic counts |
| `price_observations` | product_id, supplier_id/customer_id, observed_at, price, price_type ∈ {purchase, sale, market}, source |
| `financial_records` | period_start, period_end, metric ∈ {revenue, cogs, accounts_receivable, accounts_payable, inventory_value, cash, operating_expense, …}, amount, basis, department_id, evidence_id (where the number came from) |

Metric views (P2): `v_inventory_value`, `v_inventory_aging` (FIFO layers from movements), `v_turnover`, `v_dio_dso_dpo_ccc` (prefers ledger, falls back to `financial_records`, returns `NULL` + reason when neither exists), `v_supplier_concentration`, `v_customer_concentration`.

### 5.6 Consulting operations — Phase 3

| Table | Key columns |
|---|---|
| `organization_relationships` | consultancy_org_id, client_org_id, status, started_at, ended_at |
| `leads` (in LH org) | name, company, source, stage, converted_org_id |
| `service_packages` (in LH org) | code (BIA, IMS, KPS, EDS, AIBOS), name, description, default_duration_days, deliverable templates |
| `projects` (in client org) | consultancy_org_id, service_package_id, name, scope, budget, currency, start_date, end_date, stage ∈ {discovery, diagnosis, architecture, implementation, verification, handover}, status, closed_at |
| `project_deliverables` | project_id, title, due_date, status, document_id |
| `audit_steps` | project_id, step_no 1–10, name, status, notes (Business Information Audit checklist) |
| `meetings`, `meeting_participants` | as above |
| `reports`, `report_items` | report_type = diagnostic, chapter (1–5), snapshot text + link to finding/evidence/recommendation, generated_at, version, published_to_client_at |
| `access_events` | user_id, organization_id, record_type, record_id, action = 'view', at — consultant read trail |

Additive columns in P3: `project_id` (nullable FK) on findings, evidence, recommendations, decisions, tasks, documents; `visibility` on findings, evidence, recommendations; FK on `memberships.project_id`.

### 5.7 Intelligence — Phase 4

| Table | Key columns |
|---|---|
| `integrations` | provider, display_name, status ∈ {not_configured, connected, error, revoked}, scopes, vault_secret_id (Supabase Vault — never plaintext), granted_by, last_checked_at, revoked_at, project_id |
| `source_records` | integration_id, external_id, external_url, content_hash, fetched_at, raw jsonb / storage_path, normalized_at |
| `processing_jobs` | job_type, status, payload, attempts, error, started_at, finished_at |
| `ai_suggestions` | target_type, suggested_payload jsonb, assertion_type = 'hypothesis', model, prompt_version, input_refs jsonb, confidence, status ∈ {pending, accepted, rejected}, reviewed_by |
| `document_embeddings` / `knowledge_embeddings` | pgvector embeddings for similarity & duplicate detection |
| `duplicate_candidates` | document_a_id, document_b_id, similarity, status |

---

## 6. Evidence-chain integrity (enforced in the database)

Implemented as `constraint trigger ... deferrable initially deferred`, so a form can insert the parent and its links in one transaction.

| Rule | Enforcement |
|---|---|
| A finding cannot leave `detected` without ≥1 linked evidence | trigger on `findings` (status change) and on `finding_evidence` delete |
| A finding with `assertion_type = 'fact'` needs ≥1 **verified** evidence | same trigger |
| A recommendation must link to ≥1 finding | deferred trigger on `recommendations` insert and `recommendation_findings` delete |
| A decision with status ≥ `decided` must link to ≥1 evidence | deferred trigger on `decisions` |
| An outcome can be `verified` only by owner/admin/consultant | RLS + trigger |
| Status transitions follow the board order (forward one step, or back to any earlier step with a note) | `check_status_transition()` trigger using a transitions table |
| Archived evidence cannot be newly linked | trigger on link tables |
| Links must stay within one tenant | composite FKs (D2) |

Read-side helpers:
- `v_finding_chain` — finding with evidence count, verified evidence count, recommendation count, decision count.
- `fn_record_lineage(record_type, id)` — returns upstream and downstream chain for the evidence-chain panel and reports.

---

## 7. Audit logging

```sql
create table audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null,
  actor_user_id uuid,              -- null for system/seed
  actor_kind text not null default 'user' check (actor_kind in ('user','system','integration','ai')),
  action text not null,            -- insert | update | delete | status_change | verify | access_revoked …
  table_name text not null,
  record_id uuid,
  changes jsonb,                   -- {column: [old, new]}
  occurred_at timestamptz not null default now()
);
-- generic AFTER INSERT/UPDATE/DELETE trigger attached to every tenant table
-- RLS: members with owner/admin/consultant can SELECT; nobody can UPDATE or DELETE
```
Partition by month when volume requires (P4); no schema change for callers.

---

## 8. Dashboard metrics — Phase 1 sources

| Dashboard tile | Phase 1 source | If no data |
|---|---|---|
| Total resources | `count(resources where archived_at is null)` | 0 is real (shows empty-state CTA) |
| Critical dependencies | resources with importance ≥4 and dependency ≥4, or with a `is_single_point` dependency | 0 |
| Operational bottlenecks | open findings with kind ∈ {bottleneck, process_delay} | 0 |
| Inventory imbalance | — | "Chưa có dữ liệu" (Phase 2) |
| Outstanding receivables | — | "Chưa có dữ liệu" (Phase 2) |
| Open issues | findings with status not in {verified, closed} | 0 |
| Critical alerts | rule-based on stored records (e.g. resource with single-point dependency + no backup; finding severity ≥4 open > 14 days; recommendation without decision > 30 days) | "No alerts" |
| Recommended actions | top recommendations by priority & status, with evidence count | empty state |
| Historical performance | weekly snapshot of counts from `audit_logs` / status history | shown from first week of use |

---

## 9. Schema evolution rules

1. Migrations are forward-only SQL files in `supabase/migrations`, reviewed in PRs.
2. Allowed without discussion: new tables, new nullable columns, new CHECK values, new indexes, new views.
3. Requires a written migration plan: renaming/dropping columns, changing a column's meaning, tightening a constraint on existing data.
4. Every new tenant table must: include the standard columns (§3), `unique (organization_id, id)`, composite FKs, RLS policies, audit trigger, and an isolation test.
5. Generated TypeScript types are regenerated in the same PR as the migration.

## 10. Phase 1 table list (to be created first)

`organizations`, `profiles`, `memberships`, `org_counters`, `departments`, `employees`, `resource_categories`, `resources`, `resource_dependencies`, `documents`, `evidence`, `evidence_resources`, `findings`, `finding_evidence`, `finding_resources`, `recommendations`, `recommendation_findings`, `decisions`, `decision_evidence`, `decision_recommendations`, `outcomes`, `organization_invitations`, `audit_logs` (`tasks` and `status_transitions` deferred: status history is read from `audit_logs`) — plus helper functions, RLS policies, chain triggers, `v_finding_chain`, dashboard views.


## 13. As built in Phase 1 (2026-12-15)

Migrations in `supabase/migrations/`:

| File | Contents |
|---|---|
| `20261215000100_tenancy.sql` | organizations, profiles, memberships, organization_invitations, role helpers (`app.is_member/has_role/can_write/can_govern`), per-org codes, audit log |
| `20261215000200_core_entities.sql` | departments, employees, resource_categories, resources, resource_dependencies, documents, evidence, findings, recommendations, decisions, outcomes and their link tables |
| `20261215000300_chain_rules.sql` | evidence-chain constraint triggers, finding/decision status machines, verification rules |
| `20261215000400_security_and_rpc.sql` | RLS policies, storage bucket `evidence`, `create_organization`, `accept_invitation`, `save_evidence/finding/recommendation/decision` RPCs |
| `20261215000500_dashboard.sql` | `v_finding_chain`, `v_resource_risk`, `dashboard_summary(org)` |
| `20261215000600_demo_seed.sql` | `app.seed_demo(org)`: fictional Vietnamese SME, every row `data_origin='seed'`, only into `is_demo` orgs |

Differences from the plan above: codes use Vietnamese prefixes (NL, TL, BC, PH, KN, QD, KQ); `tasks` and `status_transitions` are deferred; `organization_invitations` was added. Roles that may write: owner, admin, editor, consultant. Roles that may verify, approve and delete: owner, admin, consultant.

## 14. As built in Phase 2 (2026-12-16)

All changes are additive. Phase 1 tables, rules and tests are unchanged.

| File | Contents |
|---|---|
| `20261216000100_economic_data.sql` | suppliers (NCC), customers (KH), products (SP), warehouses, transactions (MH purchase / BH sale) and transaction_lines, inventory_movements, financial_records, processes (QT), process_steps, responsibilities (RACI), kpis (CS) and kpi_values, bottlenecks (DN); new recommendation columns `kind`, `from_resource_id`, `to_resource_id`, `expected_amount`, `expected_amount_basis`; RLS and audit triggers |
| `20261216000200_economic_metrics.sql` | `v_inventory_position`, `inventory_aging`, `working_capital`, `monthly_flows`, `product_margin`, `customer_margin`, `receivables`, `purchase_prices`, `concentration`, `economic_signals`, `create_finding_from_signal`; `dashboard_summary` extended with inventory imbalance, receivables, signal alerts and `economics` |
| `20261216000300_demo_seed_economic.sql` | `app.seed_demo_economic(org)`: 2 warehouses, 6 suppliers, 7 customers, 10 products, ~6 months of simulated purchases and sales (fixed random seed), processes with RACI, KPIs, bottlenecks. Demo-only, `data_origin='seed'` |
| `20261216000400_economic_rpc.sql` | `save_transaction` (header + lines in one atomic call), `create_finding_from_bottleneck` |

**Key rules enforced in the database**

- Every table carries `organization_id` with composite foreign keys, so a row can only point at rows of the same organisation.
- `basis` (`actual | estimate | forecast`) on transactions, financial records, KPI values, bottleneck measurements and recommendation amounts.
- `transactions.total_amount` and `cost_amount` are maintained from lines; line `amount` and `cost_amount` are generated columns.
- Inventory movements for documents are written only by `app.sync_txn` when a document is *confirmed* and *actual*; cancelling, deleting or changing basis removes them. Users can insert only `opening`, `adjustment` and `return` movements, and cannot edit derived ones (RLS).
- Sale cost = moving average cost at the sale date (`app.avg_cost`), falling back to the last receipt cost, then the product's standard cost.
- Metrics read only confirmed actual documents. `working_capital` falls back to `financial_records` when there are no documents, and reports which source and basis it used. Estimates are returned separately. Any figure that cannot be computed is `null` with a reason code.
- `responsibilities_one_a_uidx`: one Accountable per process or per step.
- A rebalancing recommendation needs two different resources (`recommendations_rebalance_chk`); an amount needs its basis (`recommendations_amount_basis_chk`).
- Signals (`economic_signals`) are computed on read, keyed by a stable `signal_key`. `create_finding_from_signal` is idempotent: it creates one data evidence record (`data_origin='system'`, `data_ref.signal_key`) and one *hypothesis* finding, and links the resource or bottleneck.

**Signal rules:** shortage (stock at or below reorder point), slow stock (> 90 days), supplier concentration (one supplier ≥ 70% of a category that is ≥ 20% of purchases), customer concentration (≥ 30% of revenue), overdue receivable (> 30 days), negative margin, bottleneck (severity ≥ 4, not yet a finding), KPI off target (> 10%).

## 15. As built in Phase 3 (2026-12-17)

All changes are additive: Phase 1–2 tables keep working without a project.

| File | Contents |
|---|---|
| `20261217000100_consulting.sql` | helpers `app.is_consultant`, `app.is_lh_staff`, `app.can_edit_diagnostics`, `app.can_manage_project`; `memberships.project_id`, `expires_at`, `can_edit_diagnostics`; tables `service_packages`, `clients` (KTV), `leads` (LD), `projects` (DA), `project_members`, `tasks` (NV), `meetings` (BB), `audit_steps`, `reports` (CD), `project_deliverables`, `access_events`; `project_id` on findings, evidence, recommendations, decisions, outcomes, documents; `visibility` on findings, evidence, recommendations; RLS, code, touch and audit triggers; guards (`trg_project_guard`, `trg_report_frozen`, task/audit-step completion stamps) |
| `20261217000200_consulting_rpc.sql` | `app.seed_service_packages`, `create_organization(..., p_kind)`, `app.grant_consultant` / `app.revoke_consultant`, `convert_lead`, `invite_client_owner`, `create_project`, `assign_consultant`, `remove_consultant`, `set_diagnostic_edit`, `app.report_content`, `generate_report`, `publish_report`, `accept_deliverable`, `handover_project`; policy `service_packages_select_client` |

**Tenancy (I-6):** leads, clients and service packages belong to the LH organization. A project and all its work belong to the **client** organization and point back with `consultancy_org_id` plus composite FKs to the LH `clients` and `service_packages` rows. LH staff see project headers through `projects_select` (`is_member(org) OR is_lh_staff(consultancy_org_id)`); they see project content only through a `consultant` membership in the client organization, limited by `expires_at`. The organization, consultancy and client of a project cannot be changed.

**Key rules enforced in the database**

- Only `handover_project` can set a project to `handover`/`closed` (GUC `app.handover`), and only when every deliverable is accepted or waived. It revokes that project's consultant memberships and logs `access_events`.
- Consultant grants and revocations are always logged in `access_events`; consultant page views in a client tenant are logged by the app.
- Select on findings, evidence and recommendations requires `visibility = 'client'` or a consultant; writes to project-linked records require `can_edit_diagnostics`.
- A published report is frozen (`trg_report_frozen`); publishing supersedes the previous version of that project.
- Only client owners/admins accept deliverables. Invitations can never grant `owner` except through `convert_lead`/`invite_client_owner`.

## 16. As built in Phase 4 (2026-12-18)

All changes are additive. The planned `integrations`, `source_records`, `processing_jobs` and embedding tables (§5.7) are **not** built yet: Phase 4 analyses records already in the system.

| File | Contents |
|---|---|
| `20261218000100_intelligence.sql` | `pg_trgm`; `documents.category` + `category_source`; `data_origin <> 'ai'` checks on transactions, inventory_movements, financial_records, kpi_values, outcomes; trigger keeping AI evidence unverified; tables `ai_settings` (owner-only, authorization stamped by trigger), `ai_runs`, `ai_suggestions` (AI-codes, label `ai_hypothesis`, unique fingerprint per org, frozen content), `ai_suggestion_sources` (source must exist in the same org: `app.ai_source_exists`); deferred check that every suggestion has a source; RLS (`app.can_see_ai`) |
| `20261218000200_intelligence_rpc.sql` | Vietnamese number helpers, `ai_candidates(org, analysis, project)` for duplicate, missing_info, dependency, imbalance, historical, outcome, recommendation, report_summary; `record_ai_suggestion(run, jsonb)`; `review_ai_suggestion(id, accept, note)` |

**Rules enforced in the database**

- A suggestion cannot be saved without at least one claim, each claim citing at least one source, and each source existing in the same organization.
- A fingerprint is suggested once per organization: pending, accepted or rejected suggestions are never proposed again.
- Suggestions cannot be edited; only `review_ai_suggestion` changes their status, once. Rejecting needs a reason.
- Reviewers: owner, admin or consultant; project-linked suggestions and report summaries need a consultant. Accepted findings are `hypothesis`, `data_origin = 'ai'`, with `unverified` evidence; accepted recommendations are `proposed`.
- `ai_settings.provider = 'anthropic'` requires `external_allowed`, a recorded authorizer and time, and a scope note; only the owner can write it. Turning it off clears the authorization.
