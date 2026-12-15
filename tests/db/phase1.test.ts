import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { asUser, connect, createUser, type TestUser } from "./helpers";

let admin: Client;
let ua: Client;
let ub: Client;
let alice: TestUser; // owner of org A
let bob: TestUser; // owner of org B
let erin: TestUser; // editor in org A
let orgA: string;
let orgB: string;

beforeAll(async () => {
  admin = await connect();
  ua = await connect();
  ub = await connect();
  alice = await createUser(admin, "alice");
  bob = await createUser(admin, "bob");
  erin = await createUser(admin, "erin");
  orgA = await asUser(ua, alice, async (q) => (await q("select (create_organization('Công ty Kiểm thử A')).id")).rows[0].id);
  orgB = await asUser(ub, bob, async (q) => (await q("select (create_organization('Công ty Kiểm thử B')).id")).rows[0].id);
  await admin.query("insert into memberships (organization_id, user_id, role) values ($1, $2, 'editor')", [orgA, erin.id]);
});

afterAll(async () => {
  await admin.query("delete from organizations where id = any($1)", [[orgA, orgB].filter(Boolean)]);
  await admin.query("delete from auth.users where id = any($1)", [[alice, bob, erin].map((u) => u.id)]);
  await Promise.all([admin.end(), ua.end(), ub.end()]);
});

async function newResource(c: Client, u: TestUser, org: string, name = "Nhà cung cấp X") {
  return asUser(c, u, async (q) =>
    (await q("insert into resources (organization_id, name, category) values ($1, $2, 'supplier') returning id, code", [org, name])).rows[0],
  );
}
async function newEvidence(c: Client, u: TestUser, org: string, title = "Sổ mua hàng") {
  return asUser(c, u, async (q) =>
    (await q(
      `select save_evidence($1, null, jsonb_build_object('title', $2::text, 'source_type', 'document', 'source_description', 'Sổ sách')) as id`,
      [org, title],
    )).rows[0].id as string,
  );
}
async function newFinding(c: Client, u: TestUser, org: string, evidence: string[] = [], extra: Record<string, unknown> = {}) {
  return asUser(c, u, async (q) =>
    (await q(`select save_finding($1, null, $2::jsonb, $3::uuid[], null) as id`, [
      org,
      JSON.stringify({ title: "Phụ thuộc nhà cung cấp", kind: "concentration", ...extra }),
      evidence,
    ])).rows[0].id as string,
  );
}

describe("organizations and isolation", () => {
  it("creator becomes owner and gets a slug", async () => {
    const r = await admin.query("select o.slug, m.role from organizations o join memberships m on m.organization_id = o.id where o.id = $1", [orgA]);
    expect(r.rows[0].role).toBe("owner");
    expect(r.rows[0].slug).toMatch(/^cong-ty-kiem-thu-a/);
  });

  it("a user cannot see another organization or its data", async () => {
    await newResource(ua, alice, orgA, "Tài nguyên bí mật của A");
    const seen = await asUser(ub, bob, async (q) => ({
      orgs: (await q("select id from organizations where id = $1", [orgA])).rowCount,
      res: (await q("select id from resources where organization_id = $1", [orgA])).rowCount,
    }));
    expect(seen).toEqual({ orgs: 0, res: 0 });
  });

  it("a user cannot write into another organization", async () => {
    await expect(
      asUser(ub, bob, (q) => q("insert into resources (organization_id, name, category) values ($1, 'x', 'other')", [orgA])),
    ).rejects.toThrow(/row-level security/);
  });

  it("composite keys block cross-tenant links even for privileged code", async () => {
    const evA = await newEvidence(ua, alice, orgA);
    const fB = await newFinding(ub, bob, orgB);
    await expect(
      admin.query("insert into finding_evidence (organization_id, finding_id, evidence_id) values ($1, $2, $3)", [orgB, fB, evA]),
    ).rejects.toThrow(/foreign key/);
  });

  it("dashboard_summary refuses non-members", async () => {
    await expect(asUser(ub, bob, (q) => q("select dashboard_summary($1)", [orgA]))).rejects.toThrow(/quyền/);
  });
});

describe("evidence chain rules", () => {
  it("assigns per-organization codes", async () => {
    const r = await newResource(ua, alice, orgA, "Kho chính");
    expect(r.code).toMatch(/^NL-\d{4}$/);
  });

  it("a finding cannot leave Detected without evidence", async () => {
    const f = await newFinding(ua, alice, orgA);
    await expect(asUser(ua, alice, (q) => q("update findings set status = 'analyzed' where id = $1", [f]))).rejects.toThrow(
      /ít nhất 1 bằng chứng/,
    );
  });

  it("with evidence the finding moves forward one step at a time", async () => {
    const ev = await newEvidence(ua, alice, orgA);
    const f = await newFinding(ua, alice, orgA, [ev]);
    await asUser(ua, alice, (q) => q("update findings set status = 'analyzed' where id = $1", [f]));
    await expect(asUser(ua, alice, (q) => q("update findings set status = 'in_progress' where id = $1", [f]))).rejects.toThrow(
      /bước kế tiếp/,
    );
  });

  it("a fact requires verified evidence", async () => {
    const ev = await newEvidence(ua, alice, orgA);
    await expect(newFinding(ua, alice, orgA, [ev], { assertion_type: "fact" })).rejects.toThrow(/đã xác minh/);
    await asUser(ua, alice, (q) => q("update evidence set verification_status = 'verified' where id = $1", [ev]));
    await expect(newFinding(ua, alice, orgA, [ev], { assertion_type: "fact" })).resolves.toBeTruthy();
  });

  it("an editor cannot verify evidence", async () => {
    const ev = await newEvidence(ua, alice, orgA);
    await expect(asUser(ua, erin, (q) => q("update evidence set verification_status = 'verified' where id = $1", [ev]))).rejects.toThrow(
      /Chủ sở hữu hoặc Quản trị viên/,
    );
  });

  it("a recommendation requires a finding", async () => {
    await expect(
      asUser(ua, alice, (q) => q(`select save_recommendation($1, null, '{"title":"t","description":"d"}'::jsonb, '{}'::uuid[])`, [orgA])),
    ).rejects.toThrow(/ít nhất 1 phát hiện/);
    await expect(
      asUser(ua, alice, (q) => q("insert into recommendations (organization_id, title, description) values ($1, 't', 'd')", [orgA])),
    ).rejects.toThrow(/ít nhất 1 phát hiện/);
  });

  it("a decided decision requires evidence", async () => {
    await expect(
      asUser(ua, alice, (q) =>
        q(`select save_decision($1, null, '{"title":"t","description":"d","status":"decided","decision_date":"2026-12-01"}'::jsonb, '{}'::uuid[], null)`, [orgA]),
      ),
    ).rejects.toThrow(/bằng chứng hỗ trợ/);
  });

  it("linked evidence cannot be deleted", async () => {
    const ev = await newEvidence(ua, alice, orgA);
    await newFinding(ua, alice, orgA, [ev]);
    await expect(asUser(ua, alice, (q) => q("delete from evidence where id = $1", [ev]))).rejects.toThrow(/foreign key/);
  });

  it("full workflow Resource → Finding → Evidence → Recommendation → Decision → Outcome", async () => {
    const res = await newResource(ua, alice, orgA, "Nhà máy xi măng");
    const ev = await asUser(ua, alice, async (q) =>
      (await q(
        `select save_evidence($1, null, '{"title":"72% xi măng từ 1 nhà máy","source_type":"data_record","source_description":"Sổ mua hàng","verification_status":"verified"}'::jsonb, $2::uuid[], null) as id`,
        [orgA, [res.id]],
      )).rows[0].id,
    );
    const f = await asUser(ua, alice, async (q) =>
      (await q(`select save_finding($1, null, '{"title":"Tập trung nhà cung cấp","assertion_type":"fact","severity":"5"}'::jsonb, $2::uuid[], $3::uuid[]) as id`, [
        orgA,
        [ev],
        [res.id],
      ])).rows[0].id,
    );
    const rec = await asUser(ua, alice, async (q) =>
      (await q(`select save_recommendation($1, null, '{"title":"Thêm NCC thứ hai","description":"Mua thử 15%","priority":"5"}'::jsonb, $2::uuid[]) as id`, [
        orgA,
        [f],
      ])).rows[0].id,
    );
    const dec = await asUser(ua, alice, async (q) =>
      (await q(
        `select save_decision($1, null, '{"title":"Mua thử","description":"Đặt 15%","status":"decided","decision_date":"2026-12-10"}'::jsonb, $2::uuid[], $3::uuid[]) as id`,
        [orgA, [ev], [rec]],
      )).rows[0].id,
    );
    const out = await asUser(ua, alice, async (q) =>
      (await q(
        `insert into outcomes (organization_id, decision_id, expected_outcome, actual_outcome, expected_value, actual_value, measured_at, verification_status)
         values ($1, $2, 'Giảm còn 60%', 'Giảm còn 63%', 60, 63, current_date, 'verified') returning variance, verified_by`,
        [orgA, dec],
      )).rows[0],
    );
    expect(Number(out.variance)).toBe(3);
    expect(out.verified_by).toBe(alice.id);

    const dash = await asUser(ua, alice, async (q) => (await q("select dashboard_summary($1) as d", [orgA])).rows[0].d);
    expect(dash.totals.resources).toBeGreaterThan(0);
    expect(dash.totals.outstanding_receivables).toBeNull();
    expect(dash.actions.some((a: { id: string; evidence_count: number }) => a.id === rec && a.evidence_count === 1)).toBe(true);

    const audit = await admin.query("select count(*)::int n from audit_logs where organization_id = $1 and actor_user_id = $2", [orgA, alice.id]);
    expect(audit.rows[0].n).toBeGreaterThan(5);
  });
});

describe("demo data", () => {
  it("a demo organization is seeded, flagged and isolated", async () => {
    const demo = await asUser(ua, alice, async (q) => (await q("select * from create_organization('Dữ liệu mẫu An Phát', null, null, true)")).rows[0]);
    expect(demo.is_demo).toBe(true);
    const counts = await asUser(ua, alice, async (q) => (await q("select dashboard_summary($1) as d", [demo.id])).rows[0].d.totals);
    expect(counts.resources).toBeGreaterThanOrEqual(15);
    expect(counts.evidence).toBeGreaterThanOrEqual(10);
    const live = await admin.query("select count(*)::int n from resources where organization_id = $1 and data_origin = 'seed'", [orgA]);
    expect(live.rows[0].n).toBe(0);
    await admin.query("delete from organizations where id = $1", [demo.id]);
  });
});
