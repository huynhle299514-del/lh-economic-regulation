import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { asUser, connect, createUser, type TestUser } from "./helpers";

// Phase 4: AI suggestions are traceable hypotheses that only a person can make official.
// owner runs a demo business; editor is a member who may run analyses but not approve;
// stranger runs another business. lh/con/clientOwner exercise the consulting-project rules.

let admin: Client;
let c1: Client;
let c2: Client;
let c3: Client;
let owner: TestUser;
let editor: TestUser;
let stranger: TestUser;
let lh: TestUser;
let con: TestUser;
let clientOwner: TestUser;
let org = "";
let strangerOrg = "";
let lhOrg = "";
let clientOrg = "";
let projectId = "";
let runId = "";
let strangerSupplier = "";

const one = async (q: Client["query"], sql: string, params: unknown[] = []) => (await q(sql, params)).rows[0];
const newRun = (q: Client["query"], o: string, user: TestUser, project: string | null = null) =>
  one(q, "insert into ai_runs (organization_id, project_id, analyses, provider, model, prompt_version, started_by) values ($1, $2, '{test}', 'local', 'lh-rules-v1', 'test', $3) returning id", [o, project, user.id]);

beforeAll(async () => {
  admin = await connect();
  c1 = await connect();
  c2 = await connect();
  c3 = await connect();
  owner = await createUser(admin, "ai-owner");
  editor = await createUser(admin, "ai-editor");
  stranger = await createUser(admin, "ai-str");
  lh = await createUser(admin, "ai-lh");
  con = await createUser(admin, "ai-con");
  clientOwner = await createUser(admin, "ai-cown");
  org = await asUser(c1, owner, async (q) => (await one(q, "select id from create_organization('AI Demo', null, null, true)")).id);
  await admin.query("insert into memberships (organization_id, user_id, role) values ($1, $2, 'editor')", [org, editor.id]);
  strangerOrg = await asUser(c3, stranger, async (q) => (await one(q, "select (create_organization('Khác AI')).id")).id);
  strangerSupplier = await asUser(c3, stranger, async (q) =>
    (await one(q, "insert into suppliers (organization_id, name) values ($1, 'NCC bí mật') returning id", [strangerOrg])).id);
});

afterAll(async () => {
  await admin.query("delete from ai_runs where organization_id = any($1)", [[org, clientOrg].filter(Boolean)]);
  if (lhOrg) await admin.query("delete from projects where consultancy_org_id = $1", [lhOrg]);
  await admin.query("delete from organizations where id = any($1)", [[org, strangerOrg, lhOrg, clientOrg].filter(Boolean)]);
  await admin.query("delete from auth.users where id = any($1)", [[owner, editor, stranger, lh, con, clientOwner].map((u) => u.id)]);
  await Promise.all([admin.end(), c1.end(), c2.end(), c3.end()]);
});

describe("analyzers", () => {
  it("every candidate cites sources of the same organization and carries the figures it quotes", async () => {
    const rows = await asUser(c1, owner, async (q) =>
      (await q(`select a, x.* from unnest(array['duplicate','missing_info','dependency','imbalance','historical','outcome']) a,
                 lateral ai_candidates($1, a) x`, [org])).rows);
    const kinds = new Set(rows.map((r) => r.a));
    for (const k of ["missing_info", "dependency", "historical", "outcome"]) expect(kinds.has(k)).toBe(true);
    for (const r of rows) {
      expect(r.claims.length).toBeGreaterThan(0);
      for (const c of r.claims) {
        expect(c.sources.length).toBeGreaterThan(0);
        expect(typeof c.figures).toBe("object");
      }
    }
    const ids = rows.flatMap((r) => r.claims.flatMap((c: { sources: { type: string; id: string }[] }) => c.sources.map((s) => [s.type, s.id])));
    for (const [t, id] of ids.slice(0, 40)) {
      const ok = await admin.query("select app.ai_source_exists($1, $2, $3) ok", [org, t, id]);
      expect(ok.rows[0].ok).toBe(true);
    }
    // the historical comparison reads only confirmed, actual documents and says so
    const h = rows.find((r) => r.a === "historical" && r.fingerprint.startsWith("historical:revenue"));
    if (h) expect(h.claims[1].text).toMatch(/đã xác nhận, cơ sở thực tế/);
  });

  it("outsiders cannot analyze another organization", async () => {
    await expect(asUser(c3, stranger, (q) => q("select * from ai_candidates($1, 'missing_info')", [org]))).rejects.toThrow(/Không có quyền/);
  });
});

describe("recording suggestions", () => {
  it("stores a suggestion with its sources once, and never repeats it", async () => {
    const cand = await asUser(c2, editor, (q) => one(q, "select * from ai_candidates($1, 'missing_info') limit 1", [org]));
    runId = await asUser(c2, editor, async (q) => (await newRun(q, org, editor)).id);
    const p = { analysis: "missing_info", ...cand };
    const id = await asUser(c2, editor, async (q) => (await one(q, "select record_ai_suggestion($1, $2) id", [runId, p])).id);
    expect(id).toBeTruthy();
    const s = await asUser(c2, editor, (q) => one(q, "select code, label, status, (select count(*)::int from ai_suggestion_sources where suggestion_id = s.id) n from ai_suggestions s where id = $1", [id]));
    expect(s).toMatchObject({ label: "ai_hypothesis", status: "pending" });
    expect(s.code).toMatch(/^AI-\d{4}$/);
    expect(s.n).toBeGreaterThan(0);
    const again = await asUser(c2, editor, async (q) => (await one(q, "select record_ai_suggestion($1, $2) id", [runId, p])).id);
    expect(again).toBeNull();
  });

  it("refuses claims without a source, and sources from another organization", async () => {
    const base = { analysis: "missing_info", title: "Thử", proposal: { action: "finding", finding_kind: "gap", severity: 2 } };
    await expect(asUser(c2, editor, (q) => q("select record_ai_suggestion($1, $2)", [runId, { ...base, fingerprint: "t:1", claims: [{ text: "Không nguồn", sources: [], figures: {} }] }])))
      .rejects.toThrow(/ít nhất một bản ghi nguồn/);
    await expect(asUser(c2, editor, (q) => q("select record_ai_suggestion($1, $2)", [runId, {
      ...base, fingerprint: "t:2",
      claims: [{ text: "NCC của người khác", sources: [{ type: "supplier", id: strangerSupplier }], figures: {} }],
    }]))).rejects.toThrow(/không tồn tại trong tổ chức này/);
    // a direct insert without any source fails at commit
    await expect(asUser(c2, editor, (q) => q(
      "insert into ai_suggestions (organization_id, run_id, analysis, fingerprint, title, claims, provider) values ($1, $2, 'duplicate', 't:3', 'x', '[{\"text\":\"x\"}]', 'local')",
      [org, runId]))).rejects.toThrow(/ít nhất một bản ghi nguồn/);
  });

  it("suggestions stay invisible to other organizations and cannot be edited directly", async () => {
    const n = await asUser(c3, stranger, async (q) => (await one(q, "select count(*)::int n from ai_suggestions")).n);
    expect(n).toBe(0);
    const upd = await asUser(c1, owner, (q) => q("update ai_suggestions set status = 'accepted', title = 'sửa' where organization_id = $1", [org]));
    expect(upd.rowCount).toBe(0);
  });
});

describe("human review", () => {
  it("only an owner, admin or consultant approves; accepting creates a hypothesis with unverified AI evidence", async () => {
    const s = await asUser(c1, owner, (q) => one(q, "select id from ai_suggestions where organization_id = $1 and status = 'pending' limit 1", [org]));
    await expect(asUser(c2, editor, (q) => q("select review_ai_suggestion($1, true)", [s.id]))).rejects.toThrow(/Chỉ chủ sở hữu/);
    await expect(asUser(c1, owner, (q) => q("select review_ai_suggestion($1, false, '')", [s.id]))).rejects.toThrow(/lý do từ chối/);
    const fid = await asUser(c1, owner, async (q) => (await one(q, "select review_ai_suggestion($1, true, 'Đã đọc nguồn') id", [s.id])).id);
    const f = await asUser(c1, owner, (q) => one(q, "select assertion_type, data_origin, status, kind from findings where id = $1", [fid]));
    expect(f).toEqual({ assertion_type: "hypothesis", data_origin: "ai", status: "detected", kind: "gap" });
    const e = await asUser(c1, owner, (q) => one(q, "select e.verification_status, e.data_origin, e.source_description from finding_evidence fe join evidence e on e.id = fe.evidence_id where fe.finding_id = $1", [fid]));
    expect(e).toMatchObject({ verification_status: "unverified", data_origin: "ai" });
    expect(e.source_description).toMatch(/Phân tích AI AI-\d{4}/);
    const after = await asUser(c1, owner, (q) => one(q, "select status, reviewed_by, result_type, result_id from ai_suggestions where id = $1", [s.id]));
    expect(after).toMatchObject({ status: "accepted", reviewed_by: owner.id, result_type: "finding", result_id: fid });
    await expect(asUser(c1, owner, (q) => q("select review_ai_suggestion($1, true)", [s.id]))).rejects.toThrow(/đã được xem xét/);
  });

  it("a recommendation proposal becomes a proposed recommendation only after approval, tied to its finding", async () => {
    // a verified finding with verified evidence and no recommendation yet
    const fid = await asUser(c1, owner, async (q) => {
      const f = await one(q, "select f.id, fe.evidence_id from findings f join finding_evidence fe on fe.finding_id = f.id where f.organization_id = $1 and f.data_origin = 'ai' limit 1", [org]);
      await q("update evidence set verification_status = 'verified' where id = $1", [f.evidence_id]);
      await q("update findings set status = 'analyzed' where id = $1", [f.id]);
      return f.id;
    });
    const cand = await asUser(c1, owner, (q) => one(q, "select * from ai_candidates($1, 'recommendation') where fingerprint = $2", [org, `recommendation:${fid}`]));
    expect(cand).toBeTruthy();
    expect(cand.proposal.finding_ids).toEqual([fid]);
    const run = await asUser(c1, owner, async (q) => (await newRun(q, org, owner)).id);
    const sid = await asUser(c1, owner, async (q) => (await one(q, "select record_ai_suggestion($1, $2) id", [run, { analysis: "recommendation", ...cand }])).id);
    const before = await asUser(c1, owner, async (q) => (await one(q, "select count(*)::int n from recommendation_findings where finding_id = $1", [fid])).n);
    expect(before).toBe(0);
    const rid = await asUser(c1, owner, async (q) => (await one(q, "select review_ai_suggestion($1, true) id", [sid])).id);
    const r = await asUser(c1, owner, (q) => one(q, "select status, data_origin, rationale, (select array_agg(finding_id) from recommendation_findings where recommendation_id = r.id) f from recommendations r where id = $1", [rid]));
    expect(r).toMatchObject({ status: "proposed", data_origin: "ai", f: [fid] });
    expect(r.rationale).toMatch(/Gợi ý AI AI-\d{4}, đã được duyệt/);
  });

  it("a rejected suggestion is never proposed again", async () => {
    const cand = await asUser(c1, owner, (q) => one(q, "select * from ai_candidates($1, 'dependency') limit 1", [org]));
    const run = await asUser(c1, owner, async (q) => (await newRun(q, org, owner)).id);
    const sid = await asUser(c1, owner, async (q) => (await one(q, "select record_ai_suggestion($1, $2) id", [run, { analysis: "dependency", ...cand }])).id);
    await asUser(c1, owner, (q) => q("select review_ai_suggestion($1, false, 'Đã biết, chấp nhận rủi ro')", [sid]));
    const again = await asUser(c1, owner, async (q) => (await one(q, "select record_ai_suggestion($1, $2) id", [run, { analysis: "dependency", ...cand }])).id);
    expect(again).toBeNull();
  });
});

describe("safeguards on data", () => {
  it("AI cannot write transactions, financial figures, KPI values or outcomes, and its evidence starts unverified", async () => {
    const sup = await asUser(c1, owner, (q) => one(q, "select id from suppliers where organization_id = $1 limit 1", [org]));
    await expect(asUser(c1, owner, (q) => q("insert into transactions (organization_id, txn_type, supplier_id, document_date, data_origin) values ($1, 'purchase', $2, current_date, 'ai')", [org, sup.id])))
      .rejects.toThrow(/transactions_no_ai_chk/);
    await expect(asUser(c1, owner, (q) => q("insert into financial_records (organization_id, metric, period_start, period_end, amount, data_origin) values ($1, 'revenue', current_date - 30, current_date, 1, 'ai')", [org])))
      .rejects.toThrow(/financial_records_no_ai_chk/);
    await expect(asUser(c1, owner, (q) => q("insert into evidence (organization_id, title, source_type, source_description, data_origin, verification_status) values ($1, 'x', 'data_record', 'x', 'ai', 'verified')", [org])))
      .rejects.toThrow(/chưa xác minh/);
  });

  it("only the owner authorizes an external AI provider, with a stated scope", async () => {
    await admin.query("insert into memberships (organization_id, user_id, role) values ($1, $2, 'admin') on conflict do nothing", [org, stranger.id]);
    await expect(asUser(c3, stranger, (q) => q("insert into ai_settings (organization_id, provider, external_allowed, authorization_note) values ($1, 'anthropic', true, 'cho phép')", [org])))
      .rejects.toThrow(/row-level security/);
    await admin.query("delete from memberships where organization_id = $1 and user_id = $2", [org, stranger.id]);
    // choosing an external provider without authorizing it falls back to the built-in analyzer
    await asUser(c1, owner, (q) => q("insert into ai_settings (organization_id, provider, external_allowed) values ($1, 'anthropic', false)", [org]));
    expect((await admin.query("select provider from ai_settings where organization_id = $1", [org])).rows[0].provider).toBe("local");
    await admin.query("delete from ai_settings where organization_id = $1", [org]);
    await expect(asUser(c1, owner, (q) => q("insert into ai_settings (organization_id, provider, external_allowed) values ($1, 'anthropic', true)", [org])))
      .rejects.toThrow(/ai_settings_note_chk/);
    await asUser(c1, owner, (q) => q("insert into ai_settings (organization_id, provider, external_allowed, authorization_note) values ($1, 'anthropic', true, 'Đồng ý cho phân loại tài liệu')", [org]));
    const s = await asUser(c1, owner, (q) => one(q, "select authorized_by, authorized_at is not null at from ai_settings where organization_id = $1", [org]));
    expect(s).toEqual({ authorized_by: owner.id, at: true });
    // turning it off clears the authorization and returns to the built-in analyzer
    await asUser(c1, owner, (q) => q("update ai_settings set external_allowed = false where organization_id = $1", [org]));
    const off = await asUser(c1, owner, (q) => one(q, "select provider, authorized_by from ai_settings where organization_id = $1", [org]));
    expect(off).toEqual({ provider: "local", authorized_by: null });
  });
});

describe("consulting projects", () => {
  beforeAll(async () => {
    lhOrg = await asUser(c1, lh, async (q) => (await one(q, "select (create_organization('LH AI', null, null, false, 'consultancy')).id")).id);
    await admin.query("insert into memberships (organization_id, user_id, role) values ($1, $2, 'consultant')", [lhOrg, con.id]);
    const lead = await asUser(c2, con, (q) => one(q, "insert into leads (organization_id, company_name, source, stage) values ($1, 'Khách AI', 'referral', 'qualified') returning id", [lhOrg]));
    const clientId = await asUser(c2, con, async (q) => (await one(q, "select convert_lead($1, $2) id", [lead.id, clientOwner.email])).id);
    clientOrg = (await admin.query("select client_org_id from clients where id = $1", [clientId])).rows[0].client_org_id;
    const inv = await asUser(c3, clientOwner, (q) => one(q, "select id from organization_invitations where organization_id = $1", [clientOrg]));
    await asUser(c3, clientOwner, (q) => q("select accept_invitation($1)", [inv.id]));
    const bia = await asUser(c2, con, (q) => one(q, "select id from service_packages where organization_id = $1 and code = 'BIA'", [lhOrg]));
    projectId = await asUser(c2, con, async (q) => (await one(q, "select create_project($1, $2, 'Chẩn đoán AI', null, null, null, current_date, current_date + 14) id", [clientId, bia.id])).id);
    await asUser(c3, clientOwner, (q) => q("insert into suppliers (organization_id, name) values ($1, 'NCC thiếu MST')", [clientOrg]));
  });

  it("project suggestions must be approved by an LH consultant and stay internal", async () => {
    const cand = await asUser(c2, con, (q) => one(q, "select * from ai_candidates($1, 'missing_info', $2) where fingerprint like 'missing:supplier_no_tax%'", [clientOrg, projectId]));
    const run = await asUser(c2, con, async (q) => (await newRun(q, clientOrg, con, projectId)).id);
    const sid = await asUser(c2, con, async (q) => (await one(q, "select record_ai_suggestion($1, $2) id", [run, { analysis: "missing_info", ...cand }])).id);
    const p = await asUser(c2, con, (q) => one(q, "select project_id from ai_suggestions where id = $1", [sid]));
    expect(p.project_id).toBe(projectId);
    // the client's owner sees it but cannot approve it
    await expect(asUser(c3, clientOwner, (q) => q("select review_ai_suggestion($1, true)", [sid]))).rejects.toThrow(/tư vấn viên LH duyệt/);
    const fid = await asUser(c2, con, async (q) => (await one(q, "select review_ai_suggestion($1, true) id", [sid])).id);
    const f = await asUser(c2, con, (q) => one(q, "select project_id, visibility, assertion_type from findings where id = $1", [fid]));
    expect(f).toEqual({ project_id: projectId, visibility: "internal", assertion_type: "hypothesis" });
  });

  it("a consultant cannot authorize external AI for the client", async () => {
    await expect(asUser(c2, con, (q) => q("insert into ai_settings (organization_id, provider, external_allowed, authorization_note) values ($1, 'anthropic', true, 'tư vấn viên tự bật')", [clientOrg])))
      .rejects.toThrow(/row-level security/);
  });
});
