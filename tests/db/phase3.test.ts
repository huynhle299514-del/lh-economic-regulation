import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { asUser, connect, createUser, type TestUser } from "./helpers";

// Phase 3: LH consulting operations across tenants.
// lh (LH owner) and con (LH consultant) work for LH Services; owner is the
// client's business owner; stranger runs an unrelated business.

let admin: Client;
let c1: Client;
let c2: Client;
let c3: Client;
let lh: TestUser;
let con: TestUser;
let owner: TestUser;
let stranger: TestUser;
let lhOrg = "";
let strangerOrg = "";
let clientOrg = "";
let clientId = "";
let projectId = "";
let findingId = "";
let internalFindingId = "";
let reportId = "";

const one = async (q: Client["query"], sql: string, params: unknown[] = []) => (await q(sql, params)).rows[0];

beforeAll(async () => {
  admin = await connect();
  c1 = await connect();
  c2 = await connect();
  c3 = await connect();
  lh = await createUser(admin, "lh3");
  con = await createUser(admin, "con3");
  owner = await createUser(admin, "owner3");
  stranger = await createUser(admin, "str3");
  lhOrg = await asUser(c1, lh, async (q) => (await one(q, "select (create_organization('LH Services Test', null, null, false, 'consultancy')).id")).id);
  strangerOrg = await asUser(c3, stranger, async (q) => (await one(q, "select (create_organization('Doanh nghiệp khác')).id")).id);
  // con joins LH as a consultant
  await admin.query("insert into memberships (organization_id, user_id, role) values ($1, $2, 'consultant')", [lhOrg, con.id]);
});

afterAll(async () => {
  await admin.query("delete from projects where consultancy_org_id = $1", [lhOrg]);
  await admin.query("delete from organizations where id = any($1)", [[lhOrg, strangerOrg, clientOrg].filter(Boolean)]);
  await admin.query("delete from auth.users where id = any($1)", [[lh, con, owner, stranger].map((u) => u.id)]);
  await Promise.all([admin.end(), c1.end(), c2.end(), c3.end()]);
});

describe("LH workspace", () => {
  it("a consultancy starts with the five configurable service packages", async () => {
    const rows = await asUser(c1, lh, async (q) => (await q("select code, includes_audit, jsonb_array_length(deliverable_templates) n from service_packages where organization_id = $1 order by sort", [lhOrg])).rows);
    expect(rows.map((r) => r.code)).toEqual(["BIA", "IMS", "KPS", "EDS", "AIBOS"]);
    expect(rows[0]).toMatchObject({ includes_audit: true, n: 6 });
    await asUser(c1, lh, (q) => q("update service_packages set base_price = 25000000, default_duration_days = 10 where organization_id = $1 and code = 'BIA'", [lhOrg]));
    const bia = await asUser(c1, lh, (q) => one(q, "select base_price::int, default_duration_days from service_packages where organization_id = $1 and code = 'BIA'", [lhOrg]));
    expect(bia).toEqual({ base_price: 25000000, default_duration_days: 10 });
    // a business organization has none, and outsiders see nothing
    const n = await asUser(c3, stranger, async (q) => (await one(q, "select count(*)::int n from service_packages")).n);
    expect(n).toBe(0);
  });

  it("a lead converts into a client with its own workspace, once", async () => {
    const lead = await asUser(c2, con, (q) =>
      one(q, "insert into leads (organization_id, company_name, contact_name, email, source, stage) values ($1, 'Công ty Gạch Đồng Nai', 'Chị Hoa', 'hoa@example.vn', 'referral', 'qualified') returning id, code", [lhOrg]));
    expect(lead.code).toBe("LD-0001");
    // an outsider cannot convert it
    await expect(asUser(c3, stranger, (q) => q("select convert_lead($1)", [lead.id]))).rejects.toThrow(/không có quyền/);

    clientId = await asUser(c2, con, async (q) => (await one(q, "select convert_lead($1, $2) id", [lead.id, owner.email])).id);
    const client = await asUser(c2, con, (q) => one(q, "select code, client_org_id, status from clients where id = $1", [clientId]));
    expect(client.code).toBe("KTV-0001");
    clientOrg = client.client_org_id;
    const l = await asUser(c2, con, (q) => one(q, "select stage, client_id from leads where id = $1", [lead.id]));
    expect(l).toEqual({ stage: "won", client_id: clientId });
    await expect(asUser(c2, con, (q) => q("select convert_lead($1)", [lead.id]))).rejects.toThrow(/đã được chuyển đổi/);

    // the consultant has time-boxed consultant access to the new client workspace
    const m = await admin.query("select role, expires_at > now() + interval '50 days' ok from memberships where organization_id = $1 and user_id = $2", [clientOrg, con.id]);
    expect(m.rows[0]).toEqual({ role: "consultant", ok: true });
    // the business owner accepts the owner invitation
    const inv = await asUser(c3, owner, (q) => one(q, "select id, role from organization_invitations where organization_id = $1", [clientOrg]));
    expect(inv.role).toBe("owner");
    await asUser(c3, owner, (q) => q("select accept_invitation($1)", [inv.id]));
    const om = await admin.query("select role, can_edit_diagnostics from memberships where organization_id = $1 and user_id = $2", [clientOrg, owner.id]);
    expect(om.rows[0]).toEqual({ role: "owner", can_edit_diagnostics: false });
  });

  it("the client cannot read LH's pipeline, and ordinary admins cannot invite an owner", async () => {
    const n = await asUser(c3, owner, async (q) => (await one(q, "select count(*)::int n from leads")).n);
    expect(n).toBe(0);
    await expect(asUser(c3, owner, (q) => q("insert into organization_invitations (organization_id, email, role) values ($1, 'x@example.vn', 'owner')", [clientOrg])))
      .rejects.toThrow(/row-level security/);
  });
});

describe("Project workspace", () => {
  it("creating a project sets up deliverables, the 10 audit steps and the team", async () => {
    const bia = await asUser(c2, con, (q) => one(q, "select id from service_packages where organization_id = $1 and code = 'BIA'", [lhOrg]));
    projectId = await asUser(c2, con, async (q) =>
      (await one(q, "select create_project($1, $2, 'Kiểm toán thông tin 2027', 'Toàn bộ thông tin bán hàng và kho', null, 25000000, current_date, current_date + 14) id", [clientId, bia.id])).id);
    const p = await asUser(c2, con, (q) => one(q, "select code, stage, status, organization_id from projects where id = $1", [projectId]));
    expect(p).toEqual({ code: "DA-0001", stage: "discovery", status: "active", organization_id: clientOrg });
    const counts = await asUser(c2, con, (q) => one(q, `select
      (select count(*)::int from project_deliverables where project_id = $1) d,
      (select count(*)::int from audit_steps where project_id = $1) a,
      (select project_role from project_members where project_id = $1 and user_id = $2) r`, [projectId, con.id]));
    expect(counts).toEqual({ d: 6, a: 10, r: "lead" });
    // the client sees the project and deliverables
    const seen = await asUser(c3, owner, (q) => one(q, "select count(*)::int n from project_deliverables where project_id = $1", [projectId]));
    expect(seen.n).toBe(6);
  });

  it("only LH staff can join the team", async () => {
    await expect(asUser(c2, con, (q) => q("select assign_consultant($1, $2)", [projectId, stranger.id]))).rejects.toThrow(/không phải tư vấn viên/);
    await asUser(c2, con, (q) => q("select assign_consultant($1, $2)", [projectId, lh.id]));
    const m = await admin.query("select role from memberships where organization_id = $1 and user_id = $2 and revoked_at is null", [clientOrg, lh.id]);
    expect(m.rows[0].role).toBe("consultant");
  });

  it("stage changes are free until handover, which only the handover function can set", async () => {
    await asUser(c2, con, (q) => q("update projects set stage = 'diagnosis' where id = $1", [projectId]));
    await expect(asUser(c2, con, (q) => q("update projects set stage = 'handover' where id = $1", [projectId]))).rejects.toThrow(/Bàn giao/);
    await expect(asUser(c3, owner, async (q) => {
      const r = await q("update projects set stage = 'verification' where id = $1", [projectId]);
      if (r.rowCount === 0) throw new Error("not allowed");
    })).rejects.toThrow(/not allowed/);
  });

  it("findings, evidence and recommendations link to the project; internal ones stay hidden from the client", async () => {
    await asUser(c2, con, async (q) => {
      const ev = await one(q, "insert into evidence (organization_id, title, source_type, source_description, verification_status, project_id) values ($1, 'Phỏng vấn kế toán', 'interview', 'Phỏng vấn ngày 1', 'verified', $2) returning id", [clientOrg, projectId]);
      const f = await one(q, "insert into findings (organization_id, title, kind, assertion_type, severity, project_id) values ($1, 'Đơn hàng ghi ở 3 nơi khác nhau', 'duplicate_information', 'fact', 4, $2) returning id", [clientOrg, projectId]);
      await q("insert into finding_evidence (organization_id, finding_id, evidence_id) values ($1, $2, $3)", [clientOrg, f.id, ev.id]);
      findingId = f.id;
      const rec = await one(q, "insert into recommendations (organization_id, title, description, priority, project_id) values ($1, 'Một sổ đơn hàng duy nhất', 'Dùng một bảng chung', 5, $2) returning id", [clientOrg, projectId]);
      await q("insert into recommendation_findings (organization_id, recommendation_id, finding_id) values ($1, $2, $3)", [clientOrg, rec.id, f.id]);
      const hidden = await one(q, "insert into findings (organization_id, title, kind, assertion_type, severity, project_id, visibility) values ($1, 'Giả thuyết nội bộ', 'observation', 'hypothesis', 2, $2, 'internal') returning id", [clientOrg, projectId]);
      internalFindingId = hidden.id;
    });
    const seen = await asUser(c3, owner, async (q) => (await q("select id from findings where project_id = $1", [projectId])).rows.map((r) => r.id));
    expect(seen).toEqual([findingId]);
  });

  it("project diagnostics are read-only for the client until editing is granted", async () => {
    const tryEdit = () => asUser(c3, owner, async (q) => (await q("update findings set location = 'Kho' where id = $1", [findingId])).rowCount);
    expect(await tryEdit()).toBe(0);
    await asUser(c2, con, (q) => q("select set_diagnostic_edit($1, $2, true)", [clientOrg, owner.id]));
    expect(await tryEdit()).toBe(1);
    await asUser(c2, con, (q) => q("select set_diagnostic_edit($1, $2, false)", [clientOrg, owner.id]));
    expect(await tryEdit()).toBe(0);
  });

  it("tasks: the client sees shared tasks only", async () => {
    await asUser(c2, con, async (q) => {
      await q("insert into tasks (organization_id, project_id, title, stage) values ($1, $2, 'Thu thập mẫu hóa đơn', 'discovery')", [clientOrg, projectId]);
      await q("insert into tasks (organization_id, project_id, title, stage, visible_to_client) values ($1, $2, 'Chuẩn bị câu hỏi nội bộ', 'discovery', false)", [clientOrg, projectId]);
      await q("update tasks set status = 'done' where project_id = $1 and title = 'Thu thập mẫu hóa đơn'", [projectId]);
    });
    const rows = await asUser(c3, owner, async (q) => (await q("select title, completed_at is not null done from tasks where project_id = $1", [projectId])).rows);
    expect(rows).toEqual([{ title: "Thu thập mẫu hóa đơn", done: true }]);
  });
});

describe("Diagnostic report and handover", () => {
  it("the report is a 5-chapter snapshot where every recommendation traces to findings", async () => {
    reportId = await asUser(c2, con, async (q) => (await one(q, "select generate_report($1, 'Thông tin bán hàng bị phân tán.') id", [projectId])).id);
    const r = await asUser(c2, con, (q) => one(q, "select code, version, status, content from reports where id = $1", [reportId]));
    expect(r).toMatchObject({ code: "CD-0001", version: 1, status: "draft" });
    const ch = r.content.chapters;
    expect(ch.map((c: { no: number }) => c.no)).toEqual([1, 2, 3, 4, 5]);
    expect(ch[0].stats).toMatchObject({ findings: 2, high_severity: 1, hypotheses: 1, evidence: 1, evidence_verified: 1, recommendations: 1 });
    expect(ch[2].findings[0]).toMatchObject({ title: "Đơn hàng ghi ở 3 nơi khác nhau", evidence: ["BC-0001"] });
    expect(ch[4].recommendations[0].findings).toEqual(["PH-0001"]);
    // drafts are invisible to the client
    const n = await asUser(c3, owner, async (q) => (await one(q, "select count(*)::int n from reports")).n);
    expect(n).toBe(0);
  });

  it("publishing shares the report and its records, submits the deliverable and freezes the content", async () => {
    await asUser(c2, con, (q) => q("select publish_report($1)", [reportId]));
    const seen = await asUser(c3, owner, (q) => one(q, "select status from reports where id = $1", [reportId]));
    expect(seen.status).toBe("published");
    const hidden = await asUser(c3, owner, async (q) => (await q("select id from findings where id = $1", [internalFindingId])).rowCount);
    expect(hidden).toBe(1); // it was cited in the published report, so it is now shared
    const d = await asUser(c3, owner, (q) => one(q, "select status, report_id from project_deliverables where project_id = $1 and title ilike '%báo cáo chẩn đoán%'", [projectId]));
    expect(d).toEqual({ status: "submitted", report_id: reportId });
    await expect(asUser(c2, con, (q) => q("update reports set executive_summary = 'sửa' where id = $1", [reportId]))).resolves.toBeDefined();
    const after = await admin.query("select executive_summary from reports where id = $1", [reportId]);
    expect(after.rows[0].executive_summary).toBe("Thông tin bán hàng bị phân tán."); // RLS: no update of a published report
  });

  it("handover needs every deliverable accepted or waived, then revokes consultant access", async () => {
    await expect(asUser(c2, con, (q) => q("select handover_project($1, 'Bàn giao toàn bộ hồ sơ')", [projectId]))).rejects.toThrow(/chưa được khách hàng nghiệm thu/);
    // the client accepts the report; the consultant cannot accept on the client's behalf
    const del = await asUser(c3, owner, (q) => one(q, "select id from project_deliverables where report_id = $1", [reportId]));
    await expect(asUser(c2, con, (q) => q("select accept_deliverable($1)", [del.id]))).rejects.toThrow(/Chủ sở hữu/);
    await asUser(c3, owner, (q) => q("select accept_deliverable($1)", [del.id]));
    await asUser(c2, con, (q) => q("update project_deliverables set status = 'waived', waived_reason = 'Ngoài phạm vi thử nghiệm' where project_id = $1 and status <> 'accepted'", [projectId]));

    const revoked = await asUser(c2, con, async (q) => (await one(q, "select handover_project($1, 'Bàn giao toàn bộ hồ sơ và tài khoản') n", [projectId])).n);
    expect(revoked).toBe(2);
    // consultants can no longer read client data …
    const n = await asUser(c2, con, async (q) => (await one(q, "select count(*)::int n from findings where organization_id = $1", [clientOrg])).n);
    expect(n).toBe(0);
    // … but LH keeps its engagement record for the portfolio
    const p = await asUser(c2, con, (q) => one(q, "select stage, status from projects where id = $1", [projectId]));
    expect(p).toEqual({ stage: "handover", status: "closed" });
    // the client keeps everything and sees the access trail
    const ev = await asUser(c3, owner, async (q) => (await q("select action from access_events where organization_id = $1 order by id", [clientOrg])).rows.map((r) => r.action));
    expect(ev).toEqual(["grant", "grant", "grant", "handover", "revoke", "revoke"]);
    const f = await asUser(c3, owner, async (q) => (await one(q, "select count(*)::int n from findings where project_id = $1", [projectId])).n);
    expect(f).toBe(2);
    const client = await asUser(c1, lh, (q) => one(q, "select status from clients where id = $1", [clientId]));
    expect(client.status).toBe("inactive");
    // a closed project cannot be edited
    await expect(asUser(c1, lh, (q) => q("select assign_consultant($1, $2)", [projectId, con.id]))).rejects.toThrow(/đã đóng/);
  });
});
