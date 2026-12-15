# LH Economic Regulation System — Product Master Specification

> **Status:** Canonical long-term blueprint (v1.0, 2026-12-15)
> **Source:** "MASTER PROMPT — BUILD LH ECONOMIC REGULATION SYSTEM" supplied by the product owner (lh459).
> **How to use this file:** This is the product's source of truth. ARCHITECTURE.md, DATABASE_DESIGN.md and IMPLEMENTATION_ROADMAP.md derive from it. If the product changes, change this file first.
> Sections 1–10 restate the source specification in structured form without changing its meaning. Section 11 records interpretations and open questions added during planning; those are marked as such and are **not** part of the original spec until the product owner confirms them.

---

## 1. Product definition

**Name:** LH Economic Regulation System (Hệ thống Điều tiết Kinh tế LH)
**Tagline:** Quản Trọng × SME Resource Management × Information & Knowledge Architecture
**Type:** A resource management and economic regulation platform for Vietnamese Small and Medium Enterprises (SMEs), inspired by the economic philosophy of Quản Trọng (管仲), translated into modern business operations.

**This is NOT** a generic ERP, CRM, accounting application, or document management system.

### 1.1 Questions the product answers for a business owner
- What resources do we currently possess?
- Where are resources concentrated?
- Where are resources insufficient?
- Where are resources blocked or wasted?
- How do resources circulate between departments?
- What should be accumulated, released, transferred, or optimized?
- Which decisions are supported by actual evidence?

### 1.2 Fundamental objective
> Make existing resources circulate more efficiently before assuming that the business needs more resources.

### 1.3 Transformation path
Unstructured Resources → Organized Resources → Visible Resource Flows → Evidence-based Decisions → Verified Outcomes.

### 1.4 Final product philosophy
> A business does not become efficient simply by accumulating more resources. It becomes efficient when it understands, organizes, circulates, and regulates the resources it already possesses.

The five Quản Trọng principles must be **operational capabilities**, not historical labels in the interface.

---

## 2. Philosophical foundation — the five principles

| # | Principle | Name | Modern interpretation | Key question |
|---|---|---|---|---|
| 13 | 鹽鐵專賣，管山海 | Strategic Resource Governance | Critical suppliers, strategic customers, distribution channels, critical employees, business data, intellectual property, operational infrastructure, essential processes. Identify dependencies and concentration risks. | Which resources can make the whole business vulnerable if disrupted? |
| 14 | 牽之以利，語之以害 | Incentive & Accountability Regulation | Employee accountability, workflow compliance, information-sharing behavior, responsibility allocation, performance indicators, operational incentives. | Why would people follow the system, and what happens when they do not? |
| 15 | 平準價格，調通民利 | Market & Resource Equilibrium | Inventory balance, purchasing/sales coordination, supply-demand visibility, cost and margin analysis, price fluctuations, resource allocation. | Is the business short of resources, or are existing resources distributed incorrectly? |
| 16 | 以重藏輕 | Strategic Accumulation & Timing | Inventory lifecycle, cash reserves, working capital, historical pricing, procurement cycles, liquidity, resource conversion time. | What should the business hold, for how long, and when should it convert it into cash or productive capacity? |
| 17 | 散淤積，調盈虛 | Decongestion & Resource Rebalancing | Excess inventory, delayed receivables, underutilized employees, information silos, duplicate documents, approval bottlenecks, redundant processes, unnecessary costs. | Where is the business accumulating resources without generating corresponding value? |

Each principle maps 1:1 to a module (Section 3).

---

## 3. Functional modules

### Module 1 — Strategic Resource Governance (Principle 13)
**Purpose:** Identify critical resources and dependencies.
**Features:** Resource Registry · Supplier Registry · Customer Concentration · Critical Personnel · Critical Information Assets · Dependency Mapping · Risk Assessment.
**Each resource contains:** name, category, owner, responsible department, current status, importance level, dependency level, replacement difficulty, supporting evidence, identified risks.
**Visualization:** relationship graph of resource dependencies.

### Module 2 — Incentive & Accountability (Principle 14)
**Purpose:** Make organizational behavior observable and manageable.
**Features:** Department Registry · Employee Responsibility Matrix · Process Ownership · Workflow Monitoring · Accountability Tracking · Performance Indicators · Operational Issues.
**Every workflow identifies:** responsible person, input, required action, expected output, deadline, verification method, actual completion status.
**Includes:** a RACI-style responsibility matrix.
**Constraint:** NOT an employee surveillance system. Focus on process accountability and organizational transparency.

### Module 3 — Market & Resource Equilibrium (Principle 15)
**Purpose:** Understand how resources circulate.
**Features:** Inventory Overview · Supply and Demand · Purchasing · Sales · Cost Management · Price History · Resource Distribution.
**Displays:** total inventory value, inventory by category, slow-moving inventory, fast-moving inventory, stock shortages, purchasing trends, sales trends, gross margin, inventory turnover.
**Filters:** time period, department, product, warehouse, supplier, customer.
**Rule:** where financial data is unavailable, display **"Not available" / "Chưa có dữ liệu"** — never invent values.

### Module 4 — Strategic Accumulation & Timing (Principle 16)
**Purpose:** Understand resource accumulation and conversion cycles.
**Features:** Inventory Aging · Working Capital Overview · Cash Conversion Cycle · Procurement Timing · Historical Price Tracking · Resource Allocation · Accumulation and Release Decisions.
**Indicators:** DIO, DSO, DPO, CCC, inventory aging, cash conversion time, capital locked in inventory.
**Visualization:** timeline from procurement → inventory → sales → receivables → cash collection.
**Rule:** never present forecasts as facts; separate actual historical data from estimates and hypotheses.

### Module 5 — Decongestion & Rebalancing (Principle 17)
**Purpose:** Identify and eliminate resource blockages.
**Features:** Bottleneck Registry · Duplicate Information Detection · Outdated Document Detection · Unused Resource Identification · Process Delay Analysis · Department Imbalance · Improvement Recommendations.
**Every detected issue contains:** description, affected resource, location, severity, supporting evidence, estimated impact, recommended action, responsible person, status.
**Improvement tracking board:** Detected → Analyzed → Approved → In Progress → Verified → Closed.

---

## 4. Information and evidence architecture (critical)

The application must **not** generate recommendations without supporting evidence.

**Chain:** Information → Knowledge → Evidence → Decision → Outcome.

| Layer | Definition | Required content |
|---|---|---|
| Information | Raw business information | Documents, spreadsheets, transactions, operational records, meetings, employee inputs, business systems |
| Knowledge | Structured, interpreted information | e.g. supplier dependency, inventory rules, procurement procedures, customer concentration, operational workflows |
| Evidence | Verified records supporting a finding | Evidence ID, source, date collected, related resource, related finding, verification status, file or data reference |
| Decision | A choice made on evidence | Description, supporting evidence, expected impact, risk, decision owner, decision date, status |
| Outcome | What actually happened | Expected outcome, actual outcome, variance, lessons learned |

### 4.1 Integrity rules (non-negotiable)
1. Every **Finding** must link to **Evidence**.
2. Every **Recommendation** must link to a **Finding**.
3. Every **Decision** should link to its supporting **Evidence**.
4. Clearly distinguish: **Fact · Hypothesis · Interpretation · Recommendation · Verified outcome.**
5. Never fabricate business data or present an unverified observation as fact.

---

## 5. Operating modes

### Mode A — LH Consultant Mode
Internal working environment of LH Services to manage consulting engagements.
**Features:** Client Management · Lead Management · Service Package Management · Project Management · Audit Management · Evidence Management · Diagnostic Reports · Recommendations · Implementation Tracking · Client Handover.
**Consulting workflow:** Discovery → Diagnosis → Architecture → Implementation → Verification → Handover.

**Five service packages:**
1. Business Information Audit
2. Information Management System
3. Knowledge Preservation System
4. Evidence & Decision System
5. AI-enabled Business Operating System

**Each client project is associated with:** client, service package, scope, budget, timeline, deliverables, findings, evidence, recommendations, outcomes.

**Business Information Audit** (first product; 1–2 week diagnostic):
1. Client onboarding · 2. Understanding the current business environment · 3. Understanding the client's digitalization direction · 4. Inventory of existing digital assets · 5. Observation and discovery · 6. Evidence collection · 7. Analysis and validation · 8. Diagnostic Report · 9. Prioritized improvement roadmap · 10. Client handover.

**Audit philosophy:** *Audit Reality, Not Ideal State.* Minimum Friction Audit. Do not force clients to digitize paper or adopt new software before understanding actual needs. Respect and work with existing tools.

**Diagnostic Report — five chapters:** 1. Executive Summary · 2. Information Landscape · 3. Gap & Risk Assessment · 4. Evidence Register · 5. Improvement Roadmap. Every recommendation traceable to a documented finding.

### Mode B — Business Owner Mode
Client-facing interface. The owner understands their business without needing the consulting methodology. **Plain Vietnamese.**
**Dashboard answers:** 1. What do I have? · 2. Where is it? · 3. What is blocked? · 4. What is at risk? · 5. What should I do next?
**Access:** read-only by default to sensitive diagnostic information unless editing permission is granted.

---

## 6. Main dashboard
1. **Business Health Overview:** total resources, critical dependencies, operational bottlenecks, inventory imbalance, outstanding receivables, open issues.
2. **Resource Flow:** Resources → Operations → Distribution → Cash Flow.
3. **Critical Alerts:** e.g. supplier concentration too high, inventory accumulating, receivables delayed, critical process depends on one employee, important documents duplicated, operational information fragmented. Alerts must use real data or be clearly marked sample data.
4. **Recommended Actions:** highest priority, each showing why it matters, supporting evidence, expected benefit, responsible person, priority, status.
5. **Historical Performance:** change over time; period comparison.

---

## 7. Data model (minimum entities)
Organizations · Users · Departments · Employees · Resources · Suppliers · Customers · Products · Inventory Records · Transactions · Processes · Responsibilities · Documents · Knowledge Records · Evidence · Findings · Recommendations · Decisions · Outcomes · Projects · Tasks · Meetings · Financial Records · Audit Logs.

- All client data isolated; `organization_id` (tenant identifier) on relevant tables.
- Scales without complete redesign.
- Relational references rather than duplicated records.

---

## 8. Technology, integration and security

### 8.1 Stack preference
Inspect and reuse an existing working stack. If starting from scratch: Next.js + TypeScript · Tailwind CSS + shadcn/ui · Supabase PostgreSQL · Supabase Auth · Recharts · Vercel or other affordable hosting. Free-tier-compatible where practical. Affordability, simplicity, maintainability first.

### 8.2 Hybrid architecture — three environments
1. **Client Environment:** client-owned Notion, Google Drive, Google Sheets, existing business software, client-approved AI tools.
2. **LH Processing Environment:** data normalization, information processing, knowledge structuring, analysis, evidence verification.
3. **LH Evidence Infrastructure:** client-isolated evidence storage, metadata, audit trails, report generation.

### 8.3 Security requirements
- Least-privilege access; read-only by default.
- **Never collect client passwords or OTPs.**
- Support authorized guest access, OAuth, APIs, supervised sessions.
- Record access and processing activities.
- Allow access revocation at project closure.
- Never expose one client's information to another.

### 8.4 Integrations
- Modular adapters.
- Never pretend Notion, Google Sheets or other services are connected without real credentials and configured integrations.
- MVP uses local demo data, clearly labelled.

---

## 9. User experience and design
**Design language:** Modern Economic Intelligence Platform — BI dashboard × economic resource system × consulting workspace × evidence platform. Not a generic accounting look.
**Visual direction:** minimalist, professional, calm, information-dense but readable, clear hierarchy, neutral background, dark navy/charcoal navigation, restrained green and amber indicators, consistent typography, clean tables, interactive charts.

**Sidebar (all users):** 1. Overview (Tổng quan) · 2. Strategic Resources · 3. Organization & Accountability · 4. Market & Equilibrium · 5. Accumulation & Timing · 6. Decongestion & Optimization · 7. Information & Evidence · 8. Decisions · 9. Reports · 10. Settings.
**LH Consultant Mode adds:** 11. Leads & Clients · 12. Service Packages · 13. Projects · 14. Audit Workspace.

**Language:** Vietnamese primary; English terminology as secondary labels. Code and schema naming in clean, consistent English.

---

## 10. Phased delivery and acceptance

| Phase | Name | Scope | Goal |
|---|---|---|---|
| 1 | Foundation | Authentication, organization management, dashboard, Resource Registry, Department Registry, Evidence Registry, Findings, Recommendations, basic Decision Management | A working application with a coherent data model |
| 2 | Economic Regulation | Inventory, supply and demand, cost and margin, working capital, inventory aging, bottleneck analysis, resource rebalancing | Make resource circulation visible |
| 3 | LH Consulting Operations | Lead & Client CRM, five service packages, project management, Audit Workspace, Diagnostic Report generation, client-facing portal | Operating environment for LH Services |
| 4 | Intelligence | Automated ingestion, AI-assisted classification, duplicate detection, evidence-assisted analysis, recommendation generation, historical comparisons, outcome verification | AI-enabled Business Operating System |

### 10.1 Required deliverables (whole product)
Working web app · database schema · seed/demo data · responsive interface · functional navigation · CRUD for MVP entities · interactive dashboard · Evidence→Finding→Recommendation relationships · clear demo/live separation · setup & deployment instructions.

### 10.2 MVP acceptance criteria
- A user can create an organization.
- A user can register resources.
- A user can register critical dependencies.
- A user can create and update findings.
- A finding can be linked to evidence.
- A recommendation can be linked to a finding.
- A decision can be linked to supporting evidence.
- The dashboard reflects actual stored records.
- Client data is isolated.
- Users can navigate between the five economic regulation modules.
- Works on desktop and mobile.
- No button is merely decorative when it implies an action.
- Empty states and validation errors are handled properly.

### 10.3 Development order (from spec)
1. Inspect project · 2. Explain architecture · 3. Define schema · 4. Main layout · 5. Implement Phase 1 · 6. Vietnamese SME demo data · 7. Test main workflows · 8. Fix errors · 9. Document how to run.
Do not over-engineer the MVP. Prefer a working coherent system over many disconnected features.

> **Owner override (2026-12-15):** For now, produce planning documents only. Steps 1–3 of 10.3 are covered by these documents; implementation (step 4 onward) waits for explicit owner approval of the Phase 1 plan.

---

## 11. Planning interpretations and open questions (added, not in source)

These are proposals made while planning. Each is reflected in the other documents and can be reversed by the owner.

| # | Topic | Interpretation adopted | Why |
|---|---|---|---|
| I-1 | Findings vs. "issues" | Module 5 "detected issues", Module 1 "identified risks" and audit findings are the **same entity** (`findings`) distinguished by `kind`. The improvement board is the finding lifecycle. | One evidence rule, one board, no duplicate tables later. |
| I-2 | Resources vs. suppliers/customers/products/employees/documents | `resources` is the universal strategic registry. Specialized records (supplier, customer, product, employee, document, process) can be **registered as** a resource via an optional link. | Module 1 needs one graph across all resource types; Phase 2 tables plug in without changing `resources`. |
| I-3 | Evidence rule strictness | A finding may be saved as a draft without evidence but **cannot leave "Detected"** without ≥1 evidence link, and cannot be marked `fact` without ≥1 *verified* evidence. A recommendation cannot be created without ≥1 finding. | Lets people capture observations quickly (Minimum Friction) while keeping the chain honest. |
| I-4 | Epistemic labels | Every finding carries `assertion_type` ∈ {fact, hypothesis, interpretation}; recommendations and verified outcomes are their own entities. Numeric business data carries `basis` ∈ {actual, estimate, forecast}. | Implements Section 4.1 rule 4 and Module 4's "forecasts are not facts" rule. |
| I-5 | Demo vs. live data | Demo data lives in a separate **demo organization** flagged `is_demo = true`, shown with a persistent "Dữ liệu mẫu / Demo data" banner. Demo rows never mix into a live organization. | Clear separation; deletion of demo is one tenant delete. |
| I-6 | LH as a tenant | LH Services is itself an organization (`kind = consultancy`). Client projects and their findings/evidence live in the **client's** tenant; consultants get time-boxed memberships there that are revoked at project closure. | Satisfies isolation and revocation (8.3) without a second data model. |
| I-7 | Module 2 phase | The spec puts the Department Registry in Phase 1 but does not place the rest of Module 2 (RACI, workflows, KPIs). Proposal: Phase 1 = departments, employees, resource/process ownership; full RACI and workflow monitoring in Phase 2. | **Open — owner to confirm.** |
| I-8 | Reports in Phase 1 | Navigation item exists; Phase 1 offers an on-screen Evidence Register (chain view) only. Full Diagnostic Report generation is Phase 3. | Keeps MVP lean; no decorative buttons. |
| I-9 | Currency and locale | VND default, `vi-VN` formatting, Asia/Ho_Chi_Minh time zone; multi-currency column reserved. | Vietnamese SME target. |

**Open questions for the owner**
- Q1. Where should the code live (GitHub repository name/owner)?
- Q2. Hosted Supabase project now (owner creates a free project), or local-only development for Phase 1 and hosting later?
- Q3. Confirm I-7 (Module 2 placement) and I-3 (evidence strictness).
- Q4. Deployment target: Vercel's free Hobby plan is for non-commercial use; a commercial LH deployment likely needs Vercel Pro or an alternative (e.g. Cloudflare, a small VPS). Decide before Phase 3 client access.
