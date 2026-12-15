# LH Economic Regulation System (Hệ thống Điều tiết Kinh tế)

Vietnamese-first decision-support app for SMEs. It turns information into evidence-backed decisions:
**Resource → Finding → Evidence → Recommendation → Decision → Outcome.**

- Phase 1, Evidence Core: done.
- Phase 2, Economic Regulation: done (business data, inventory ledger, margins, working capital and CCC, bottlenecks, signals, rebalancing, RACI, KPIs). Status and test evidence: `docs/IMPLEMENTATION_ROADMAP.md`.
- Phase 3, LH Command Center: done (leads, clients, five configurable service packages, consulting projects through Discovery → Handover, audit workspace, tasks, deliverables, diagnostic reports, client portal, handover with access revocation).
- Phase 4, AI Intelligence: done (ten analyses as cited, checked hypotheses; human approval; built-in analyzer by default, Claude only with the owner's authorization and a server key).
- Planning docs: `docs/PRODUCT_MASTER_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/IMPLEMENTATION_ROADMAP.md`.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Postgres, Auth, Storage, RLS) · Recharts · React Flow · Vitest · Playwright.

## Local setup

You need Node 22+, pnpm 10+ and Docker (running).

```bash
pnpm install
pnpm db:start            # starts local Supabase (Postgres, Auth, Storage) and applies migrations
cp .env.example .env.local
```

`pnpm db:start` prints an API URL and a publishable key. Put them into `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key from supabase start>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Then:

```bash
pnpm dev                 # http://localhost:3000
```

Sign up, then create your company on the onboarding page. To explore with sample data, choose
**"Tạo tổ chức dữ liệu mẫu"**: it creates a separate organization marked as demo, filled with a
fictional Vietnamese building-materials trader. Demo data never appears in your real organization.

To work as LH Services, choose **"Tạo không gian tư vấn"** on onboarding: it creates the LH workspace with the five service
packages. Converting a lead creates the client's own workspace and an invitation for the business owner.

Optional AI provider: set `LH_AI_ANTHROPIC_API_KEY` in `.env.local` (server-only), then the organization's owner authorizes it under
**Phân tích AI → Cấu hình AI**. Without both, every analysis runs inside the app and nothing is sent out.

Local email (sign-up confirmation, password reset) is caught by Mailpit at http://127.0.0.1:54324.
Email confirmation is off locally.

## Database

- Migrations: `supabase/migrations/` (the schema is plain SQL; RLS isolates every organization).
- Reset the local database: `pnpm db:reset`.
- Regenerate TypeScript types after a migration: `pnpm db:types`.

## Tests

```bash
pnpm typecheck && pnpm lint
pnpm test:db             # DB tests against local Supabase: isolation, evidence-chain rules, roles, demo seed, AI rules
pnpm test:unit           # evidence guard, document heuristics, AI providers (no network)
pnpm test:e2e            # Playwright: desktop + mobile; starts `pnpm dev` if it is not running
```

Playwright uses its bundled Chromium. To use an installed Chrome instead, set
`PW_CHROME_PATH=/usr/bin/google-chrome`. First run: `pnpm exec playwright install chromium`.

## Deploy (hosted Supabase + Vercel)

1. Create a Supabase project. Link and push the schema:
   `pnpm exec supabase link --project-ref <ref>` then `pnpm exec supabase db push`.
2. In Supabase Auth settings, set the Site URL to your app URL and add `<app-url>/auth/confirm` to redirect URLs.
3. Create a Vercel project from this repo with the three `NEXT_PUBLIC_*` variables pointing to the hosted project.
4. Never put the service-role key in the app; it is not used.

## Rules the app enforces

- A finding cannot leave "Phát hiện" (detected) without active evidence; a finding marked as fact needs verified evidence.
- A recommendation needs at least one finding; a decision beyond draft needs at least one piece of evidence.
- Only owners, admins and consultants can verify, approve and delete. Editors can create and edit.
- Missing data shows as "Chưa có dữ liệu" (not available), never as zero.
- Economic metrics use only confirmed, actual purchase and sale documents. Estimates and forecasts are kept, labelled and reported separately.
- Stock movements come from documents; only opening balances and stock-count adjustments are entered by hand.
- A process or process step has exactly one Accountable person.
- Data signals and bottlenecks enter the evidence chain as hypotheses with system evidence; a person must verify them.
- Consultants see a client only through a project membership that expires; handover revokes it, and every grant, revocation and consultant page view is logged for the client.
- Internal findings, evidence and recommendations are hidden from client users. Publishing a report makes the records it cites visible.
- A project can be handed over only when every deliverable is accepted (by the client owner/admin) or waived.
- AI suggestions are hypotheses: each claim cites source records of the same organization, and every figure in it is checked against those records. Only a person can approve one; AI never writes transactions, inventory, financial figures, KPI values or outcomes.
