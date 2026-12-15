# LH Economic Regulation System — Architecture

> **Status:** Proposed (v1.0, 2026-12-15) · awaiting owner approval
> **Derives from:** PRODUCT_MASTER_SPEC.md · **Companion docs:** DATABASE_DESIGN.md, IMPLEMENTATION_ROADMAP.md

---

## 1. Current project and environment (inspected 2026-12-15)

| Item | Finding | Consequence |
|---|---|---|
| Existing repository | None attached; no GitHub account linked to this workspace | Greenfield. Need a repo before Phase 1 (open question Q1). |
| Existing code / stack | None | Use the spec's preferred stack (Section 2). |
| Project files | Empty apart from these docs | — |
| OS / runtime | Ubuntu 24.04, 4 vCPU, 15 GB RAM | Sufficient for local Supabase + Next.js dev. |
| Node / package mgr | Node 22, npm 10, pnpm 10 | Use **pnpm**. |
| Python / Java | Python 3.13, OpenJDK 21 | Not needed for the app. |
| PostgreSQL | v16 client and server binaries present | Can run raw SQL tests; Supabase local stack preferred. |
| Docker | Installed (29.x); daemon not running by default but starts with sudo | Required for `supabase start` (local Postgres + Auth + Storage). |
| Supabase CLI / Vercel CLI | Not installed | Install as dev dependency (`supabase` npm package). |
| Latest package versions checked | next 16.5, react 19.3, tailwindcss 4.3, @supabase/supabase-js 2.120, @supabase/ssr 0.12, supabase CLI 3.6, recharts 3.11, @xyflow/react 13.1, zod 4.6 | Pin these at scaffold time. |

**Note:** this cloud workspace is temporary; code must be pushed to a Git repository to persist.

---

## 2. Technology decisions

| Concern | Choice | Rationale |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript (strict)** | Spec preference; server components keep data access server-side. |
| UI | **Tailwind CSS v4 + shadcn-style components on Radix primitives** (`src/components/ui`) | Owned components, no runtime lock-in. Written by hand in the shadcn/ui pattern because the shadcn registry was unreachable from the build environment. |
| Charts | **Recharts** | Spec preference. |
| Dependency graph | **@xyflow/react (React Flow)** | Interactive node/edge graph for Module 1; MIT licensed. |
| Database | **Supabase PostgreSQL** | Spec preference; RLS gives DB-enforced tenant isolation. |
| Auth | **Supabase Auth** (email + password, magic link; OAuth Google later) | Spec preference. No client passwords ever stored by the app itself. |
| File storage | **Supabase Storage**, private bucket, path prefixed by `organization_id` | Client-isolated evidence storage. |
| Data access | **supabase-js** with generated TypeScript types; SQL migrations via Supabase CLI | One source of truth (SQL), RLS applies to every query. No ORM layer to keep in sync. |
| Validation | **zod** schemas shared by forms and server actions | Same rules client + server. |
| Forms | Server actions + `useActionState`; zod validates on the server and field errors come back to the form | Fewer client dependencies; the server is the single source of validation. |
| i18n | **Typed vi/en label dictionary** (`src/lib/labels.ts`), Vietnamese primary, English as secondary text | Phase 1 ships Vietnamese only, so a full i18n framework was not needed. Moving to next-intl later is a mechanical change. |
| Testing | Vitest (unit), pgTAP or SQL tests via Supabase CLI (RLS & constraints), Playwright (E2E) | Isolation and evidence rules are tested at the DB level. |
| Hosting | Vercel (or Cloudflare / small VPS) + Supabase hosted | Free tiers for development; see open question Q4 for commercial use. |
| AI (Phase 4) | Claude API behind an adapter; pgvector for embeddings | Additive; never writes facts directly (Section 7). |

**Deliberately not used in Phase 1:** separate backend service, message queue, ORM, microservices, GraphQL. Next.js server actions + Postgres functions are enough; the adapter boundaries below let us add workers later.

---

## 3. System context — the three environments

```
┌──────────────────────────┐   read-only, OAuth/API,    ┌──────────────────────────────┐
│ 1. CLIENT ENVIRONMENT    │   guest access, supervised  │ 2. LH PROCESSING ENVIRONMENT │
│ Notion · Drive · Sheets  │ ─────────────────────────▶ │ Integration adapters         │
│ existing software        │   (no passwords / OTPs)     │ Normalization · structuring  │
│ client-approved AI       │                             │ Analysis · verification      │
└──────────────────────────┘                             └──────────────┬───────────────┘
                                                                        │ writes metadata,
                                                                        ▼ evidence, audit trail
                                          ┌──────────────────────────────────────────────┐
                                          │ 3. LH EVIDENCE INFRASTRUCTURE                │
                                          │ Supabase Postgres (RLS per organization)     │
                                          │ Supabase Storage (org-prefixed private paths)│
                                          │ Audit log · Report generation                │
                                          └──────────────────────────────────────────────┘
                                                                        ▲
                                                Next.js web app ────────┘
                                   (Business Owner Mode · LH Consultant Mode)
```

- Phase 1 implements environment 3 and the web app, with **manual entry and file upload** as the only "adapter".
- Phase 4 adds real adapters for environment 1 and background processing for environment 2.

---

## 4. Application architecture

### 4.1 Layers

```
app/ (routes, server components, server actions)      ← UI + request handling
  └── features/<domain>/ (components, actions, queries, schemas)
        └── lib/domain/ (pure rules: evidence chain, metrics, status machines)
              └── lib/db/ (supabase clients, generated types, query helpers)
                    └── Postgres (tables, RLS, constraints, triggers, views)
```

Rules:
- **Business invariants live in the database** when they protect data integrity (tenant isolation, evidence chain, status transitions, audit log). The app repeats them only for friendly validation messages.
- **Metrics are computed in SQL views/functions**, not in React, so the dashboard, reports and Phase 4 AI read the same numbers.
- **Every query runs as the signed-in user** (anon key + user JWT), so RLS always applies. The service-role key is used only in seed scripts and future background workers, never in request handlers.

### 4.2 Proposed repository layout

```
lh-economic-regulation/
├── docs/                         # these four documents
├── supabase/
│   ├── migrations/               # ordered SQL migrations (source of truth)
│   ├── tests/                    # RLS + constraint tests
│   └── seed/                     # demo org (Vietnamese SME) seed
├── src/
│   ├── app/
│   │   ├── (auth)/               # sign-in, sign-up, callback
│   │   ├── (app)/[orgSlug]/      # tenant-scoped area
│   │   │   ├── overview/
│   │   │   ├── resources/        # Module 1
│   │   │   ├── organization/     # Module 2
│   │   │   ├── market/           # Module 3
│   │   │   ├── timing/           # Module 4
│   │   │   ├── decongestion/     # Module 5
│   │   │   ├── evidence/         # Information & Evidence
│   │   │   ├── decisions/
│   │   │   ├── reports/
│   │   │   ├── settings/
│   │   │   └── (consultant)/     # Phase 3: leads, packages, projects, audit
│   │   └── onboarding/           # create first organization
│   ├── features/                 # per-domain components/actions/schemas
│   ├── lib/                      # supabase clients, org context, labels, format, actions helpers
│   ├── components/{ui,shell}/    # shadcn-style primitives, app shell
│   └── proxy.ts                  # session refresh + auth redirect (Next 16 proxy)
└── tests/e2e/                    # Playwright
```

### 4.3 Routing and tenancy in the URL
- Tenant-scoped routes live under `/[orgSlug]/…`. `[org]/layout.tsx` (via `getOrgContext`) resolves the slug to an organization the user is a member of; otherwise 404 (never 403, to avoid confirming existence).
- RLS remains the real guard; the URL only selects which tenant the user is viewing.

### 4.4 Module → route → principle map

| Sidebar (vi / en) | Route | Principle | State after Phase 2 |
|---|---|---|---|
| Tổng quan / Overview | `overview` | all | **Functional** (from stored records) |
| Nguồn lực chiến lược / Strategic Resources | `resources` | 13 | **Functional**: registry, dependencies, graph, risks, concentration panel, linked business data |
| Tổ chức & Trách nhiệm / Organization & Accountability | `organization`, `organization/processes[/id]`, `organization/kpis` | 14 | **Functional**: departments, employees, processes + RACI, KPIs |
| Thị trường & Cân bằng / Market & Equilibrium | `market` | 15 | **Functional**: stock, margin, turnover, equilibrium table, signals |
| Tích lũy & Thời điểm / Accumulation & Timing | `timing` | 16 | **Functional**: DIO/DSO/DPO/CCC, working capital, aging, receivables, price trend |
| Khơi thông & Tối ưu / Decongestion & Optimization | `decongestion`, `decongestion/{bottlenecks,signals,rebalancing}` | 17 | **Functional**: improvement board, bottleneck registry, data signals, rebalancing |
| Dữ liệu kinh doanh / Business Data | `data/{transactions,inventory,products,suppliers,customers,warehouses,financials}` | source | **Functional**: master data, purchase/sale documents, inventory ledger, financial records |
| Thông tin & Bằng chứng / Information & Evidence | `evidence` | chain | **Functional**: evidence register, documents, chain view |
| Quyết định / Decisions | `decisions` | chain | **Functional**: decisions + outcomes |
| Báo cáo / Reports | `reports` | — | Evidence register view; diagnostic reports live in project workspaces (Phase 3) |
| Cài đặt / Settings | `settings` | — | **Functional**: org profile, members |

Phase 2 code lives in `src/features/economic` (business data, signals, governance panels, charts) and `src/features/regulation` (bottlenecks, processes, RACI, KPIs). Metrics are computed in SQL functions (`working_capital`, `inventory_aging`, `product_margin`, `customer_margin`, `receivables`, `purchase_prices`, `concentration`, `economic_signals`) that run with the caller's rights, so RLS still applies. Shared display components (`BasisBadge`, `Money`, `MetricTile`) keep actual, estimate, forecast and demo values visually distinct everywhere.

### 4.5 Phase 3: consultant and client interfaces

`getOrgContext` returns a `mode`, and `navFor(mode)` builds the sidebar from it:

| Mode | Who | Navigation |
|---|---|---|
| `consultancy` | LH owner/admin/consultant in the LH workspace | Command Center, Khách hàng tiềm năng (`leads`), Khách hàng (`clients[/id]`), Gói dịch vụ (`packages`), Dự án tư vấn (`projects`), Kiểm toán thông tin (`audits`), Cài đặt |
| `consultant` | LH consultant inside a client workspace (time-boxed membership) | the client's modules plus Dự án tư vấn; header badge "Tư vấn viên LH"; every page view logged to `access_events` |
| `client` | Client owner/staff of an organization with consulting projects | the business modules plus Dự án cùng LH (`portal`) |
| `business` | Any other organization | the Phase 1–2 modules (unchanged) |

Project workspace: `[org]/projects/[id]` with tabs Tổng quan (stage, team, client users, handover), Công việc (`tasks`), Kiểm toán (`audit`), Bàn giao phẩm (`deliverables`), Hồ sơ (`records`: linked findings, evidence, recommendations, decisions, outcomes, with visibility), Báo cáo (`reports[/rid]`). Client side: `portal` and `portal/reports/[rid]` (published reports only). Code: `src/features/consulting` (actions, forms, data, Command Center, report view, project tag). `src/proxy.ts` forwards the path in `x-pathname` so the layout can log consultant views (prefetches are skipped).

Server actions call RPCs for every multi-step change (convert lead, create project, assign/remove consultant, generate/publish report, accept deliverable, handover), so the rules live in Postgres and RLS. The UI hides actions a role cannot perform, but the database refuses them anyway.

### 4.6 Phase 4: AI Intelligence

Route `[org]/intelligence` (sidebar "Phân tích AI", in business, client and consultant modes): suggestions with filters, `intelligence/[id]` (claims, sources, what approval does, provenance), `intelligence/runs` (run log, what was sent externally), `intelligence/settings` (owner-only provider authorization). Code: `src/features/intelligence`.

```
 analyzers (SQL, invoker: RLS applies)      provider (classify / extract / reword only)
  ai_candidates(org, analysis, project)      LocalProvider (rules, default, nothing leaves)
  document heuristics (documents.ts)         AnthropicProvider (Claude, @anthropic-ai/sdk)
                 \                                /
                  ---> evidence guard (validate.ts) ---> record_ai_suggestion ---> human review_ai_suggestion
```

- **Facts come only from stored records.** Each analyzer returns claims with their sources and the exact figures they quote. The evidence guard re-checks every number (Vietnamese formats, ratio × 100, display rounding), date, record code and quoted text in a claim against those figures; a claim that fails is dropped, and a candidate with no surviving claim (or an unsupported title) is not saved. Drops are counted in the run log.
- **Providers are modular** (`providers/types.ts`). `selectProvider` uses the external provider only when `ai_settings` says the owner authorized it and `LH_AI_ANTHROPIC_API_KEY` is set; otherwise the built-in analyzer runs and the run records why. Adding another model means implementing `AIProvider` (classify, extract, compose) and registering it in `selectProvider`.
- **What an external model sees:** document title, description and file name (for classification/extraction) and claim texts (for rewording), with emails, phone numbers and long identifiers redacted, and short references (`D1`, `F1`) instead of record ids. Its output must quote the input verbatim (classification), contain the date in the quote (extraction), or cite fact references whose figures cover every number (rewording); anything else falls back to the rule-based text. Calls use structured outputs, low effort and server-side refusal fallbacks.
- **Approval paths:** detection results → hypothesis finding + unverified AI evidence; recommendation proposals → `proposed` recommendation linked to the cited finding; classification/extraction → document fields (only empty ones); report summary → the project's draft report (`content.ai_summary`, shown labelled with the approver's name). Project-linked suggestions are internal and need an LH consultant; others need an owner, admin or consultant.

---

## 5. Security and tenant isolation

### 5.1 Defence in depth
1. **Postgres RLS** on every tenant table: `organization_id` must be in the caller's active memberships.
2. **Composite foreign keys** `(organization_id, x_id)` make cross-tenant references impossible even for service-role code (see DATABASE_DESIGN §4.2).
3. **Storage policies**: object path `org/<organization_id>/…`; policy checks membership on the first path segment.
4. **Server-only secrets**: service-role key never shipped to the browser; never used in request handlers.
5. **Audit log** written by DB triggers, append-only (no UPDATE/DELETE policy).

### 5.2 Roles (per membership)

| Role | Who | Can |
|---|---|---|
| `owner` | Business owner | Everything in their org, manage members |
| `admin` | Delegated manager | Everything except deleting the org / transferring ownership |
| `editor` | Staff contributor | Create/update operational records; cannot verify evidence or approve decisions |
| `viewer` | Read-only stakeholder | Read non-restricted records |
| `consultant` | LH staff (Phase 3) | Edit diagnostic records within the engagement; membership has `expires_at` and is revoked at project closure |

Sensitivity: findings/evidence/reports carry `visibility` ∈ {`internal`, `client`} (Phase 3). Business Owner Mode reads diagnostic records read-only unless the owner grants edit rights — implemented as role checks, not UI hiding.

### 5.3 Spec security requirements → mechanism

| Requirement | Mechanism |
|---|---|
| Least privilege, read-only default | Default invite role `viewer`; integration scopes read-only |
| No client passwords/OTPs | Only OAuth tokens/API keys the client issues, stored in Supabase Vault; UI never asks for third-party passwords |
| Record access & processing | `audit_logs` (writes, via triggers) + `access_events` (consultant reads of sensitive records, Phase 3) |
| Revocation at closure | `memberships.revoked_at` + `integrations.revoked_at`; closing a project revokes both in one transaction |
| No cross-client exposure | RLS + composite FKs + storage policies + automated isolation tests in CI |

---

## 6. Cross-cutting design rules

1. **Demo vs. live:** demo data lives only in organizations with `is_demo = true`. The app shows a persistent amber "Dữ liệu mẫu" banner in such orgs. Alerts and metrics in live orgs never draw on demo rows.
2. **Missing data is explicit:** metric functions return `NULL` with a reason code when inputs are missing; the UI renders "Chưa có dữ liệu (Not available)" — never zero, never an estimate.
3. **Epistemic labels everywhere:** `assertion_type` on findings, `verification_status` on evidence, `basis` (actual/estimate/forecast) on numeric records. Badges use the same colours app-wide.
4. **Evidence chain enforced in DB** (constraint triggers, see DATABASE_DESIGN §6).
5. **Status machines** for findings, recommendations, decisions are enforced by DB triggers (`20261215000300_chain_rules.sql`); the UI only offers the moves the DB accepts.
6. **Human-readable IDs:** per-organization sequential codes with Vietnamese prefixes: `NL-0001` resource, `TL` document, `BC` evidence, `PH` finding, `KN` recommendation, `QD` decision, `KQ` outcome.
7. **Soft archive** (`archived_at`) instead of hard delete for chain entities, so traceability never breaks.
8. **Time:** store `timestamptz` (UTC); display Asia/Ho_Chi_Minh. Money: `numeric(18,2)` + `currency` (default VND).

---

## 7. Extension architecture for later phases

### 7.1 Integration adapters (Phase 4, shape fixed now)
```ts
interface SourceAdapter {
  provider: 'notion' | 'google_drive' | 'google_sheets' | 'manual_upload' | string;
  listItems(cfg): AsyncIterable<ExternalItem>;    // read-only
  fetchItem(cfg, externalId): Promise<ExternalContent>;
}
```
- Each adapter writes into `source_records` (raw, hashed) → normalizers create `documents` / `transactions` / `knowledge_records`.
- An `integrations` row only shows "Đã kết nối / Connected" when a real credential exists and the last health check passed. No fake connections.

### 7.2 Background processing
Phase 1–3: synchronous server actions. Phase 4: a job table (`processing_jobs`) polled by a worker (Supabase Edge Function cron or a small Node worker). No queue infrastructure until needed.

### 7.3 AI boundary (Phase 4, as built)
- AI output is stored in `ai_suggestions` (label always `ai_hypothesis`), with provider, model, prompt version (`ai_runs.prompt_version`) and the cited source records (`ai_suggestion_sources`).
- A human must review a suggestion (`review_ai_suggestion`) to turn it into a record; the record keeps a link back (`result_type/result_id`, and the AI code in the evidence text and `data_ref`).
- AI can never mark evidence verified, create a `fact` finding, or write transactions, inventory, financial records, KPI values or outcomes (check constraints on `data_origin`).
- Only data of the active organization is read (RLS, invoker functions); an external model is called only when the owner authorized it **and** the server has a key. Every run is logged in `ai_runs`, with what was sent externally.

### 7.4 Reporting (Phase 3)
Diagnostic reports are **snapshots**: generation copies the referenced findings/evidence/recommendations' current text into `report_items` so a delivered report never changes when the underlying records do, while still linking back to the live records.

---

## 8. UI architecture
- **Shell:** dark navy (`slate-900`-ish) sidebar, neutral `zinc-50` content background, green (healthy) / amber (attention) / red reserved for critical only.
- **Header:** organization switcher, mode indicator (Business Owner / LH Consultant), demo banner when applicable, language toggle.
- **Patterns:** data table (sort, filter, pagination, empty state), detail drawer, form sheet with zod validation, status badges, evidence-chain panel (shows upstream evidence and downstream recommendations/decisions for any record).
- **Responsive:** sidebar collapses to bottom/hamburger nav under `md`; tables become stacked cards; graph view offers a list fallback on small screens.
- **Accessibility:** shadcn/Radix primitives, colour never the only signal (badges have text), keyboard navigable.
