# LH Economic Regulation System — Implementation Roadmap

> **Status:** Proposed (v1.0, 2026-12-15) · **Phase 1 awaiting owner approval — no application code has been written.**
> **Derives from:** PRODUCT_MASTER_SPEC.md §10 · ARCHITECTURE.md · DATABASE_DESIGN.md

---

## 0. Before Phase 1 starts (owner inputs)

| # | Needed | Default if owner has no preference |
|---|---|---|
| Q1 | GitHub repository for the code | New private repo `lh-economic-regulation` in the owner's account |
| Q2 | Hosted Supabase project now, or local only | Local Supabase (Docker) during Phase 1; owner creates a free hosted project for the first deploy |
| Q3 | Confirm evidence strictness (spec §11 I-3) and Module 2 placement (I-7) | As proposed |
| Q4 | Hosting for commercial use | Decide before Phase 3; Phase 1 demo can run on any free tier |

---

## Phase 1 — Foundation (MVP)

**Goal:** a working application with a coherent data model; the evidence chain works end to end on real stored records.

### 1.1 In scope

| Area | What the user can do |
|---|---|
| **Authentication** | Sign up, sign in (email + password, magic link), sign out, reset password. Supabase Auth. |
| **Organization management** | Create an organization (becomes owner), switch between organizations, edit profile (name, industry, size), list members, invite a member by email with a role (owner/admin/editor/viewer). Demo org available, clearly labelled. |
| **App shell** | Vietnamese-first layout with all 10 sidebar items, org switcher, demo banner, vi/en toggle, responsive (desktop + mobile). |
| **Overview dashboard** | Business Health tiles (Section 8 of DATABASE_DESIGN), Critical Alerts from rules over stored records, top Recommended Actions with evidence counts, Resource Flow diagram showing counts per stage that exist today (others "Chưa có dữ liệu"), simple history chart once data exists. Phase-2 metrics show "Chưa có dữ liệu (Not available)". |
| **Strategic Resources (M1)** | Resource Registry CRUD with all spec fields; filters by category/department/status/level; register dependencies between resources; **interactive dependency graph**; per-resource risk view (risk findings + evidence). |
| **Organization & Accountability (M2, partial)** | Department Registry CRUD (tree), Employee list CRUD (minimal fields), mark an employee as critical personnel (creates linked resource), resource ownership. |
| **Information & Evidence** | Evidence Registry CRUD with auto Evidence ID, source type, file upload (private, org-isolated) or external link or data reference, related resources, verification workflow (unverified → verified/disputed) restricted to owner/admin. Documents list (uploaded files/links). |
| **Findings** | Create/update findings with kind, assertion type (Fact / Hypothesis / Interpretation badge), severity, affected resources, responsible person; link/unlink evidence; chain rules enforced. |
| **Decongestion & Optimization (M5, board)** | Improvement board: Detected → Analyzed → Approved → In Progress → Verified → Closed, drag or button moves, blocked moves explain why (e.g. "Cần ít nhất 1 bằng chứng"). |
| **Recommendations** | Create from a finding (or select ≥1 findings), priority, expected benefit, responsible person, status. |
| **Decisions (basic)** | Create decision with description, expected impact, risk, owner, date, status; link supporting evidence and optional recommendations; record an outcome (expected vs actual, variance, lessons learned). |
| **Evidence chain panel** | On any finding/recommendation/decision: see upstream evidence and downstream items. |
| **Market & Equilibrium / Accumulation & Timing** | Navigable pages explaining what will appear and showing "Chưa có dữ liệu" — no action buttons. |
| **Reports** | On-screen Evidence Register (all evidence with linked findings) — printable via browser. |
| **Audit log** | Recorded for every write; owners/admins can view a simple activity list in Settings. |
| **Demo data** | Seeded fictional Vietnamese SME: *"Công ty TNHH Thương mại Vật liệu An Phát (Dữ liệu mẫu)"* — building-materials distributor, ~6 departments, ~20 employees, ~30 resources, ~25 dependencies, ~20 evidence, ~12 findings across all five principles, ~8 recommendations, ~4 decisions, 2 outcomes. Fictional names; every view shows the demo banner. |

### 1.2 Explicitly out of scope for Phase 1
Inventory/transactions/prices/financial metrics (Phase 2) · RACI, workflow runs, KPIs (Phase 2) · leads, service packages, projects, audit workspace, generated Diagnostic Reports, client portal (Phase 3) · any external integration, AI, duplicate detection (Phase 4) · OAuth sign-in · email notifications beyond Supabase invite/reset emails.

### 1.3 Build sequence (each step ends in a runnable state)

| Step | Work | Done when |
|---|---|---|
| 1 | Scaffold: Next.js + TS strict + Tailwind v4 + shadcn-style components + Supabase local; lint/format; CI (lint, typecheck, unit, DB tests) | `pnpm dev` shows a page; CI green |
| 2 | Migrations: tenancy, helper functions, RLS, audit trigger, counters | DB tests prove user A cannot read/write org B |
| 3 | Migrations: departments, employees, resources, dependencies, documents, evidence, findings, recommendations, decisions, outcomes, link tables, chain triggers, views | DB tests for every chain rule pass |
| 4 | Auth pages + onboarding (create organization) + org switcher + app shell + i18n | New user can sign up and land in their new org |
| 5 | Resources + departments + employees CRUD; dependency editor + graph | Acceptance: register resources and dependencies |
| 6 | Evidence registry + uploads + verification | Evidence with file stored under org path |
| 7 | Findings + board + evidence linking; recommendations | Acceptance: finding↔evidence, recommendation↔finding |
| 8 | Decisions + outcomes + chain panel | Acceptance: decision↔evidence |
| 9 | Dashboard (tiles, alerts, actions, history) + placeholder modules + evidence register report | Dashboard numbers match DB counts |
| 10 | Demo seed, settings (members, invite, activity log) | Demo org browsable with banner |
| 11 | Playwright E2E for all acceptance criteria, mobile viewport pass, empty/validation states pass | All tests green |
| 12 | README: local setup, env vars, seeding, deploy to Supabase + Vercel | A fresh machine can run it from README |

### 1.4 Phase 1 acceptance (from spec §10.2, each mapped to a test)

| Criterion | Verified by |
|---|---|
| Create an organization | E2E: sign up → onboarding → org visible |
| Register resources | E2E: create/edit/archive resource |
| Register critical dependencies | E2E: add dependency; graph shows edge |
| Create/update findings | E2E |
| Finding ↔ evidence | E2E + DB test (cannot leave Detected without evidence) |
| Recommendation ↔ finding | E2E + DB test (cannot create without finding) |
| Decision ↔ evidence | E2E + DB test |
| Dashboard reflects stored records | E2E compares tiles with created counts |
| Client data isolated | DB tests (RLS + composite FK) + E2E with two users/orgs |
| Navigate five modules | E2E nav test |
| Desktop + mobile | Playwright at 1440px and 390px |
| No decorative buttons | Review checklist; every button has a handler test or is absent |
| Empty states & validation | Component tests + E2E on empty org |

### 1.5 Rough effort
Roughly 3–5 focused working weeks for one developer with AI assistance; steps 2–3 (schema + RLS + chain rules) are the critical path and the part not to rush.

---

## Phase 2 — Economic Regulation

**Goal:** make resource circulation visible.

- **Data:** suppliers, customers, products, warehouses (all linkable as resources), transactions + lines, inventory movements + snapshots, price observations, financial records; processes, process steps, responsibilities (RACI), workflow runs, KPIs; knowledge records.
- **Data entry:** forms + **CSV/Excel import** with mapping and preview (the realistic SME path; Minimum Friction). Imported rows get `data_origin = import`.
- **Module 3:** inventory overview, by-category, slow/fast movers, shortages, purchasing and sales trends, gross margin, turnover; filters (period, department, product, warehouse, supplier, customer).
- **Module 4:** inventory aging, working capital, DIO/DSO/DPO/CCC, capital locked in inventory, procurement timing, price history, procure→stock→sale→receivable→cash timeline. Actual vs estimate visually distinct.
- **Module 5:** bottleneck and process-delay analysis from workflow runs; department imbalance; rule-based detectors that create **draft findings** (`data_origin = 'system'`, `assertion_type = 'hypothesis'`) with the triggering data attached as evidence.
- **Module 2 complete:** RACI matrix, workflow monitoring, accountability tracking, KPIs — framed as process transparency, not surveillance (no per-person activity tracking, no screen/time monitoring).
- **Dashboard:** inventory imbalance and receivables tiles become live; supplier/customer concentration alerts.
- **Schema impact:** additive only (new tables, new views, `resource_id` links).

## Phase 3 — LH Consulting Operations

**Goal:** turn the platform into LH Services' operating environment.

- LH org (`kind = consultancy`), Consultant Mode navigation (Leads & Clients, Service Packages, Projects, Audit Workspace).
- Lead → client conversion creates the client organization + relationship + time-boxed consultant memberships.
- Five service packages catalogue with deliverable templates.
- Projects in the client tenant; stages Discovery → Diagnosis → Architecture → Implementation → Verification → Handover; budget, timeline, deliverables.
- **Audit Workspace** for the 1–2 week Business Information Audit: the 10-step checklist, digital asset inventory (documents/resources), meetings and interview notes, evidence capture, analysis board.
- **Diagnostic Report generation** (5 chapters) as versioned snapshots; export to PDF; every recommendation traceable to findings.
- **Client portal / Business Owner Mode:** plain-Vietnamese dashboard answering the five questions; read-only on diagnostics unless granted; visibility flags.
- **Handover:** closing a project revokes consultant memberships and integrations in one step; access events logged.
- **Schema impact:** new tables + nullable `project_id` / `visibility` columns.

## Phase 4 — Intelligence

**Goal:** AI-enabled Business Operating System.

- Real adapters: Google Drive, Google Sheets, Notion (OAuth, read-only scopes, client-approved), with honest connection status.
- Ingestion pipeline: source records → normalization → documents/transactions/knowledge.
- AI-assisted classification of documents and resources; duplicate detection (hash + embeddings); outdated-document detection (validity dates, review age).
- Evidence-assisted analysis and recommendation generation — always as **suggestions** requiring human acceptance, labelled as hypotheses, citing source evidence.
- Historical comparisons and period-over-period views; outcome verification (expected vs actual, with evidence).
- **Schema impact:** new tables (integrations, source_records, processing_jobs, ai_suggestions, embeddings, duplicate_candidates); pgvector extension.

---

## Cross-phase quality gates
- Every migration ships with RLS policies, audit trigger and an isolation test (DATABASE_DESIGN §9).
- No metric shows a number without data; "Chưa có dữ liệu" otherwise.
- No feature claims an integration is connected unless a real credential passed a health check.
- Demo orgs are the only place demo data exists.
- Vietnamese copy reviewed by the owner before each phase release.


## Phase 1 status (2026-12-15): functional and verified

- Database tests: 15/15 pass (`pnpm test:db`): isolation, composite FKs, codes, every chain rule, role limits, full workflow, audit, demo seed.
- Browser tests: 9/9 desktop + 1 mobile pass (`pnpm test:e2e`): signup and org creation, department/employee CRUD, resource CRUD and dependencies with graph, the full Resource → Finding → Evidence → Recommendation → Decision → Outcome chain, dashboard counts from stored records, navigation across all modules, delete protection, cross-user 404, demo-org separation, mobile menu with no sideways scrolling.
- Deferred to later phases on purpose: `tasks`, Market & Timing modules (placeholders say so), inventory and receivables tiles (shown as "Chưa có dữ liệu").

## Phase 2 status (2026-12-16): functional and verified

**Built (all on the Phase 1 database, auth, design system and isolation; no Phase 1 rewrite):**

- **Business data** (`/data`): products, suppliers, customers, warehouses, purchase and sale documents with lines, inventory ledger (opening balances and stock-count adjustments by hand; every other movement derived from confirmed actual documents), financial records (period figures with basis and source evidence).
- **Strategic Resource Governance (13):** supplier and customer concentration panel on the resource registry; each resource shows the suppliers, customers and products linked to it.
- **Incentive & Accountability (14):** processes and steps, RACI matrix with exactly one Accountable per process or step (enforced in the database), accountability load per person, KPIs with dated values marked actual or estimate.
- **Market & Equilibrium (15):** stock value, revenue, gross margin, turnover, shortages, excess/idle stock (weeks of cover), purchase vs sales trend, product and customer margins.
- **Accumulation & Timing (16):** DIO, DSO, DPO, CCC, net working capital, inventory aging (FIFO buckets), slow stock, receivables aging per customer, purchase price trend.
- **Decongestion & Rebalancing (17):** bottleneck registry (queue size, delay, impact, basis), data signals (8 rules), rebalancing recommendations from a surplus resource to a shortage resource with an expected amount and its basis.
- **Evidence Core link:** every signal and bottleneck becomes a *hypothesis* finding with a system-generated data evidence record in one click; the finding then follows the normal chain (verify → recommend → decide → outcome).
- **Dashboard:** inventory imbalance and outstanding receivables tiles are live; signal alerts; money per stage on the flow card.
- **Actual vs estimate:** metrics use only confirmed *actual* documents. Estimates and forecasts are stored, shown with their own badge and italic "~" amounts, and reported separately. Missing inputs show "Chưa có dữ liệu" with the reason, never 0. Demo figures are labelled.

**Verification:**

- Database tests 29/29 (`pnpm test:db`), including exact working-capital values, estimate exclusion, cancel reversal, FIFO aging, isolation, signal → finding idempotency, one-Accountable rule, demo seed.
- Browser tests 21/21 (`pnpm test:e2e`): Phase 1 ×9 (unchanged, still green), Phase 2 workflow ×9 on a fresh organisation (empty-state honesty → master data → purchase/sale → ledger stock 150 at 12,000,000 → margin 20%, DIO 90 / DSO 90 / DPO 180 / CCC 0 → estimate excluded → shortage signal → finding with evidence → bottleneck → finding → rebalancing recommendation → RACI and KPI-off-target signal → live dashboard tiles), every Phase 2 page on the demo organisation, phone layout including the new pages.
- `supabase db reset` applies all migrations from scratch.

**Deferred on purpose (not built, nothing in the UI pretends otherwise):** CSV/Excel import, price-observation table (price trend is read from purchase lines), inventory snapshots, workflow runs (bottlenecks are registered and measured instead), knowledge records.

## Phase 3 status (2026-12-17): functional and verified

**Built (on the Phase 1–2 database, auth, design system and isolation; existing modules unchanged except for optional project links):**

- **LH workspace** (`organizations.kind = 'consultancy'`, created from onboarding: "Tạo không gian tư vấn"). Consultant Mode navigation and a **Command Center** overview (pipeline, active projects by stage, deliverables due, overdue tasks, audits in progress).
- **Lead management** (`leads`, LD-codes): pipeline Mới → Đã liên hệ → Khảo sát → Đề xuất → Thắng/Thua, source, interest package, next step. **Convert** creates a separate client organization, the `clients` relationship row, a 60-day consultant grant and an owner invitation.
- **Client management** (`clients`, KTV-codes): client list, profile, projects, invite the business owner.
- **Service packages**: the five LH packages (BIA, IMS, KPS, EDS, AIBOS) are seeded per LH workspace and fully configurable (name, description, duration, audit flag, active, deliverable templates as "Title | stage" lines). No prices are invented.
- **Consulting projects** (DA-codes) live in the client tenant: stage flow Khám phá → Chẩn đoán → Kiến trúc → Triển khai → Kiểm chứng → Bàn giao, budget, timeline, lead consultant, team (time-boxed consultant memberships), diagnostic-edit grants for client staff.
- **Audit Workspace**: the 10-step Business Information Audit checklist per project, meetings and interview notes (BB-codes) that can be turned into evidence in one click, and an LH-wide audit list.
- **Project tasks** (NV-codes) with assignee, due date, status and overdue flags.
- **Client deliverables** generated from the package template; submitted → accepted by the client owner/admin, or waived.
- **Evidence chain per project**: findings, evidence, recommendations, decisions, outcomes and documents carry an optional `project_id`; consultants link existing records from the project "Hồ sơ" tab, and findings, evidence and recommendations have **visibility** (client / internal).
- **Diagnostic reports** (CD-codes): generated as a frozen 5-chapter snapshot (overview, resources, findings with evidence, recommendations traced to findings, decisions/outcomes) in versions; publishing supersedes the previous version, makes every cited record client-visible and submits the "Báo cáo chẩn đoán" deliverable. Print/PDF via the browser.
- **Client portal / Business Owner Mode** (`portal`): the five owner questions, engagements and stages, deliverables to accept, published reports, and the consultant access log.
- **Handover**: one step, only when every deliverable is accepted or waived; closes the project, revokes all consultant memberships of that project, logs `access_events`, and the client keeps all data.
- **Role-based access**: LH owner/admin/consultant see the LH workspace; consultants see a client only through an unexpired project membership; client users never see LH leads, clients or other clients; internal records are hidden from client users by RLS; every consultant page view in a client tenant is logged.

**Verification:**

- Database tests 41/41 (`pnpm test:db`), Phase 3 ×12: package seeding, lead conversion, project setup from templates, cross-tenant isolation (client ↔ LH ↔ other client), internal visibility, diagnostic-edit grant, report freeze, publish, deliverable acceptance by the owner only, handover preconditions, revocation, membership expiry.
- Browser tests 28/28 (`pnpm test:e2e`): Phase 1 ×9, Phase 2 ×10, Phase 3 ×8 (two users in two browsers: LH consultant and client owner; lead → client → BIA project → audit and meeting evidence → linked findings and recommendations → tasks → report generated and published → owner joins, sees the engagement and accepts → handover revokes the consultant, the owner keeps everything), phone layout. One run after a fresh `db reset` timed out once on a cold page compile; three runs since passed.
- `supabase db reset` applies all migrations from scratch.

**Deferred on purpose:** linking an existing client organization to a new LH client (conversion always creates a new one), LH demo data, revoking integrations at handover (integrations arrive in Phase 4), server-side PDF rendering.

## Phase 4 status (2026-12-18): functional and verified

**Built (on Phases 1–3; existing modules unchanged except a document category column, a sidebar item and the AI summary block in reports):**

- **AI Intelligence workspace** (`/intelligence`): run analyses (whole organization or one consulting project), review suggestions, run log, owner-only AI configuration.
- **Ten analyses:** document classification, information extraction (dates written in documents), duplicate detection (documents by hash and title similarity, suppliers/customers by tax code or name, products by name), missing information (12 rules), supplier and customer dependency (concentration, single points of failure, hub resources), inventory and resource imbalance (stock between warehouses, accountability load), historical comparison (month on month revenue and purchases, KPI changes), outcome analysis (variance against expectation, decisions never measured), recommendation generation (verified findings without a recommendation), AI-assisted diagnostic report summary (project draft report).
- **Safeguards:** every claim cites source records of the same organization; every number, date, code and quoted text is checked against the figures of those records before saving; suggestions are labelled "Giả thuyết do AI tạo"; nothing becomes official without a human review (project items need an LH consultant); AI cannot write transactions, inventory, financial figures, KPI values or outcomes, and AI evidence starts unverified; organization isolation through RLS; no data leaves the app unless the owner authorized an external provider and the server holds a key.
- **Modular providers:** built-in rule-based analyzer (default) and Claude by Anthropic (`claude-opus-5-5` by default, configurable model) behind one interface.

**Verification:**

- Database tests 53/53 (`pnpm test:db`), Phase 4 ×12: candidates cite same-org sources, outsiders blocked, record once and never repeat, claims without sources and cross-org sources refused, no direct edits, review permissions, hypothesis finding with unverified AI evidence, recommendation only after approval, rejected never re-proposed, no AI-written transactions/financials, owner-only authorization with scope, project suggestions need a consultant and stay internal.
- Unit tests 11/11 (`pnpm test:unit`): evidence guard (Vietnamese numbers, invented numbers/dates/codes/quotes rejected), document heuristics, provider selection, redaction, and the Claude provider against a local stand-in for the Messages API (redacted payload, fallbacks on, unsupported quotes/dates/numbers discarded).
- Browser tests 34/34 (`pnpm test:e2e`): Phase 1 ×9, Phase 2 ×10, Phase 3 ×8 (now including an AI report summary approved by the consultant and visible to the client in the published report), Phase 4 ×6 (run → labelled, sourced suggestions → approve into a hypothesis finding → classify a document → reject with reason → no repeats → run log → owner authorization flow without a server key), phone layout including the AI page. Run after a clean `supabase db reset`.

**Not verified here:** a live call to Anthropic's API. This environment has no API key and cannot reach api.anthropic.com; the provider is tested against a local stand-in that speaks the same protocol. Set `LH_AI_ANTHROPIC_API_KEY` on the server and authorize it as the owner to use it.

**Deferred on purpose:** external source integrations (Google Drive/Sheets, Notion) and ingestion jobs, embeddings/pgvector similarity, reading file contents (analyses read titles, descriptions, file names and stored records), background job queue (runs are synchronous, typically a few seconds).
