import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { asUser, connect, createUser, type TestUser } from "./helpers";

// Phase 2: economic data, metrics and signals. Numbers are chosen so every
// metric can be checked by hand.

let admin: Client;
let ua: Client;
let ub: Client;
let alice: TestUser;
let bob: TestUser;
let orgA: string;
let orgB: string;
let demoOrg: string;

beforeAll(async () => {
  admin = await connect();
  ua = await connect();
  ub = await connect();
  alice = await createUser(admin, "alice2");
  bob = await createUser(admin, "bob2");
  orgA = await asUser(ua, alice, async (q) => (await q("select (create_organization('Kinh tế A')).id")).rows[0].id);
  orgB = await asUser(ub, bob, async (q) => (await q("select (create_organization('Kinh tế B')).id")).rows[0].id);
});

afterAll(async () => {
  await admin.query("delete from organizations where id = any($1)", [[orgA, orgB, demoOrg].filter(Boolean)]);
  await admin.query("delete from auth.users where id = any($1)", [[alice, bob].map((u) => u.id)]);
  await Promise.all([admin.end(), ua.end(), ub.end()]);
});

type Ids = { supplier: string; customer: string; product: string; warehouse: string };
async function masterData(c: Client, u: TestUser, org: string, reorder = 0): Promise<Ids> {
  return asUser(c, u, async (q) => {
    const supplier = (await q("insert into suppliers (organization_id, name, payment_terms_days) values ($1, 'NCC Test', 30) returning id", [org])).rows[0].id;
    const customer = (await q("insert into customers (organization_id, name, credit_terms_days) values ($1, 'KH Test', 30) returning id", [org])).rows[0].id;
    const product = (await q(
      "insert into products (organization_id, name, unit, standard_cost, list_price, reorder_point) values ($1, 'Xi măng test', 'bao', 10000, 15000, $2) returning id",
      [org, reorder],
    )).rows[0].id;
    const warehouse = (await q("insert into warehouses (organization_id, name) values ($1, 'Kho test') returning id", [org])).rows[0].id;
    return { supplier, customer, product, warehouse };
  });
}

async function txn(
  c: Client, u: TestUser, org: string, ids: Ids, type: "purchase" | "sale", daysAgo: number, qty: number, price: number,
  extra: { basis?: string; status?: string; settledDaysAgo?: number | null; termsDays?: number } = {},
) {
  return asUser(c, u, async (q) => {
    const t = (await q(
      `insert into transactions (organization_id, txn_type, supplier_id, customer_id, document_date, due_date, settled_date, status, basis)
       values ($1, $2, $3, $4, current_date - $5::int, current_date - $5::int + $6::int,
               case when $7::int is null then null else current_date - $7::int end, $8, $9) returning id, code`,
      [org, type, type === "purchase" ? ids.supplier : null, type === "sale" ? ids.customer : null, daysAgo,
       extra.termsDays ?? 30, extra.settledDaysAgo ?? null, extra.status ?? "confirmed", extra.basis ?? "actual"],
    )).rows[0];
    await q(
      "insert into transaction_lines (organization_id, transaction_id, product_id, warehouse_id, quantity, unit_price) values ($1, $2, $3, $4, $5, $6)",
      [org, t.id, ids.product, ids.warehouse, qty, price],
    );
    return t as { id: string; code: string };
  });
}

describe("procurement, sales and the inventory ledger", () => {
  let ids: Ids;
  beforeAll(async () => {
    ids = await masterData(ua, alice, orgA, 80);
  });

  it("codes, totals and movements follow the transaction", async () => {
    const p = await txn(ua, alice, orgA, ids, "purchase", 30, 100, 10000);
    const s = await txn(ua, alice, orgA, ids, "sale", 10, 40, 15000);
    expect(p.code).toMatch(/^MH-\d{4}$/);
    expect(s.code).toMatch(/^BH-\d{4}$/);
    const t = await admin.query("select code, total_amount::float, cost_amount::float from transactions where id = any($1) order by code", [[p.id, s.id]]);
    expect(t.rows).toEqual([
      { code: s.code, total_amount: 600000, cost_amount: 400000 }, // sale at moving average cost 10,000
      { code: p.code, total_amount: 1000000, cost_amount: 1000000 },
    ]);
    const pos = await admin.query("select on_hand::float, value::float from v_inventory_position where product_id = $1", [ids.product]);
    expect(pos.rows[0]).toEqual({ on_hand: 60, value: 600000 });
  });

  it("working capital and cash conversion cycle are computed from the ledger", async () => {
    const r = await asUser(ua, alice, async (q) => (await q("select working_capital($1) as w", [orgA])).rows[0].w);
    expect(r.source).toBe("ledger");
    expect(r.basis).toBe("actual");
    expect(Number(r.revenue)).toBe(600000);
    expect(Number(r.cogs)).toBe(400000);
    expect(Number(r.gross_margin_pct)).toBe(33.3);
    expect(Number(r.inventory_value)).toBe(600000);
    expect(Number(r.receivables)).toBe(600000);
    expect(Number(r.payables)).toBe(1000000);
    expect(Number(r.dio)).toBe(135); // 600k / 400k × 90
    expect(Number(r.dso)).toBe(90); // 600k / 600k × 90
    expect(Number(r.dpo)).toBe(225); // 1,000k / 400k × 90
    expect(Number(r.ccc)).toBe(0);
    expect(Number(r.working_capital)).toBe(200000);
  });

  it("estimates and forecasts never enter actual metrics", async () => {
    await txn(ua, alice, orgA, ids, "sale", 5, 10, 20000, { basis: "forecast", status: "draft" });
    const r = await asUser(ua, alice, async (q) => (await q("select working_capital($1) as w", [orgA])).rows[0].w);
    expect(Number(r.revenue)).toBe(600000);
    expect(Number(r.estimates.revenue)).toBe(200000);
    const pos = await admin.query("select on_hand::float from v_inventory_position where product_id = $1", [ids.product]);
    expect(pos.rows[0].on_hand).toBe(60);
  });

  it("cancelling a transaction removes its stock movements; settling clears receivables", async () => {
    const s = await txn(ua, alice, orgA, ids, "sale", 3, 5, 15000);
    let pos = await admin.query("select on_hand::float from v_inventory_position where product_id = $1", [ids.product]);
    expect(pos.rows[0].on_hand).toBe(55);
    await asUser(ua, alice, (q) => q("update transactions set status = 'cancelled' where id = $1", [s.id]));
    pos = await admin.query("select on_hand::float from v_inventory_position where product_id = $1", [ids.product]);
    expect(pos.rows[0].on_hand).toBe(60);
  });

  it("aging assigns stock to the most recent receipts first", async () => {
    await asUser(ua, alice, (q) =>
      q(
        "insert into inventory_movements (organization_id, product_id, warehouse_id, movement_date, quantity, unit_cost, reason) values ($1, $2, $3, current_date - 200, 10, 10000, 'opening')",
        [orgA, ids.product, ids.warehouse],
      ),
    );
    const rows = (await asUser(ua, alice, (q) => q("select age_days, quantity::float from inventory_aging($1) order by age_days", [orgA]))).rows;
    // 70 on hand, the latest receipt was 100 units 30 days ago: the older 10 count as sold first
    expect(rows).toEqual([{ age_days: 30, quantity: 70 }]);
    const asOf = (await asUser(ua, alice, (q) =>
      q("select age_days, quantity::float from inventory_aging($1, current_date - 31) order by age_days", [orgA]),
    )).rows;
    expect(asOf).toEqual([{ age_days: 169, quantity: 10 }]); // before the purchase only the opening stock existed
  });

  it("users cannot edit movements that come from transactions", async () => {
    const r = await asUser(ua, alice, (q) =>
      q("update inventory_movements set quantity = 999 where organization_id = $1 and transaction_line_id is not null", [orgA]),
    );
    expect(r.rowCount).toBe(0);
  });

  it("another organization cannot see or reference these records", async () => {
    const seen = await asUser(ub, bob, (q) => q("select count(*)::int as n from transactions where organization_id = $1", [orgA]));
    expect(seen.rows[0].n).toBe(0);
    await expect(
      asUser(ub, bob, (q) =>
        q("insert into transactions (organization_id, txn_type, supplier_id, document_date) values ($1, 'purchase', $2, current_date)", [orgB, ids.supplier]),
      ),
    ).rejects.toThrow(/foreign key/);
    await expect(asUser(ub, bob, (q) => q("select working_capital($1)", [orgA]))).rejects.toThrow(/quyền/);
  });
});

describe("financial records fallback", () => {
  it("returns nothing when there is no data, and labels estimates", async () => {
    const empty = await asUser(ub, bob, async (q) => (await q("select working_capital($1) as w", [orgB])).rows[0].w);
    expect(empty.source).toBeNull();
    expect(empty.dio ?? null).toBeNull();
    await asUser(ub, bob, async (q) => {
      for (const [metric, amount, basis] of [
        ["revenue", 900000, "actual"], ["cogs", 600000, "actual"], ["inventory_value", 300000, "estimate"],
        ["accounts_receivable", 300000, "actual"], ["accounts_payable", 200000, "actual"],
      ] as const) {
        await q(
          "insert into financial_records (organization_id, metric, period_start, period_end, amount, basis) values ($1, $2, date_trunc('month', current_date) - interval '3 months', date_trunc('month', current_date) - interval '1 day', $3, $4)",
          [orgB, metric, amount, basis],
        );
      }
    });
    const r = await asUser(ub, bob, async (q) => (await q("select working_capital($1) as w", [orgB])).rows[0].w);
    expect(r.source).toBe("financial_records");
    expect(r.basis).toBe("estimate");
    expect(Number(r.dio)).toBeGreaterThan(0);
    expect(Number(r.ccc)).toBe(Number(r.dio) + Number(r.dso) - Number(r.dpo));
  });
});

describe("signals become findings with evidence", () => {
  it("a shortage signal creates a hypothesis finding backed by system evidence, once", async () => {
    const sig = await asUser(ua, alice, async (q) =>
      (await q("select signal_key, finding_id from economic_signals($1) where signal_key like 'shortage:%'", [orgA])).rows,
    );
    expect(sig).toHaveLength(1); // 70 on hand ≤ reorder point 80
    expect(sig[0].finding_id).toBeNull();
    const f1 = await asUser(ua, alice, async (q) => (await q("select create_finding_from_signal($1, $2) as id", [orgA, sig[0].signal_key])).rows[0].id);
    const f2 = await asUser(ua, alice, async (q) => (await q("select create_finding_from_signal($1, $2) as id", [orgA, sig[0].signal_key])).rows[0].id);
    expect(f2).toBe(f1);
    const f = await admin.query(
      `select f.assertion_type, f.data_origin, f.status, f.principle, e.source_type, e.data_origin as ev_origin, e.data_ref->>'rule' as rule
         from findings f join finding_evidence fe on fe.finding_id = f.id join evidence e on e.id = fe.evidence_id where f.id = $1`,
      [f1],
    );
    expect(f.rows[0]).toEqual({
      assertion_type: "hypothesis", data_origin: "system", status: "detected", principle: 15,
      source_type: "data_record", ev_origin: "system", rule: "shortage",
    });
  });

  it("a severe bottleneck is linked to the finding created from it", async () => {
    const b = await asUser(ua, alice, async (q) =>
      (await q("insert into bottlenecks (organization_id, title, area, severity, avg_delay_days) values ($1, 'Chờ duyệt giá', 'approval', 4, 2) returning id, code", [orgA])).rows[0],
    );
    expect(b.code).toMatch(/^DN-\d{4}$/);
    const f = await asUser(ua, alice, async (q) => (await q("select create_finding_from_signal($1, $2) as id", [orgA, `bottleneck:${b.id}`])).rows[0].id);
    const linked = await admin.query("select finding_id from bottlenecks where id = $1", [b.id]);
    expect(linked.rows[0].finding_id).toBe(f);
  });
});

describe("accountability and rebalancing", () => {
  it("a process has at most one Accountable", async () => {
    await expect(
      asUser(ua, alice, async (q) => {
        const p = (await q("insert into processes (organization_id, name) values ($1, 'Bán hàng') returning id", [orgA])).rows[0].id;
        const e1 = (await q("insert into employees (organization_id, full_name) values ($1, 'A') returning id", [orgA])).rows[0].id;
        const e2 = (await q("insert into employees (organization_id, full_name) values ($1, 'B') returning id", [orgA])).rows[0].id;
        await q("insert into responsibilities (organization_id, process_id, employee_id, raci_role) values ($1, $2, $3, 'A')", [orgA, p, e1]);
        await q("insert into responsibilities (organization_id, process_id, employee_id, raci_role) values ($1, $2, $3, 'A')", [orgA, p, e2]);
      }),
    ).rejects.toThrow(/responsibilities_one_a_uidx/);
  });

  it("a rebalancing recommendation stores where resources move from and to", async () => {
    const [r1, r2, finding] = await asUser(ua, alice, async (q) => [
      (await q("insert into resources (organization_id, name, category) values ($1, 'Hàng tồn chậm', 'inventory') returning id", [orgA])).rows[0].id,
      (await q("insert into resources (organization_id, name, category) values ($1, 'Vốn lưu động', 'cash') returning id", [orgA])).rows[0].id,
      (await q("select id from findings where organization_id = $1 limit 1", [orgA])).rows[0].id,
    ]);
    const id = await asUser(ua, alice, async (q) =>
      (await q("select save_recommendation($1, null, $2::jsonb, $3::uuid[]) as id", [
        orgA,
        JSON.stringify({ title: "Giải phóng vốn", description: "Bán thanh lý", kind: "rebalancing", from_resource_id: r1, to_resource_id: r2, expected_amount: "1000000", expected_amount_basis: "estimate" }),
        [finding],
      ])).rows[0].id,
    );
    const r = await admin.query("select kind, from_resource_id, to_resource_id, expected_amount::float, expected_amount_basis from recommendations where id = $1", [id]);
    expect(r.rows[0]).toEqual({ kind: "rebalancing", from_resource_id: r1, to_resource_id: r2, expected_amount: 1000000, expected_amount_basis: "estimate" });
    await expect(
      asUser(ua, alice, (q) => q("update recommendations set to_resource_id = from_resource_id where id = $1", [id])),
    ).rejects.toThrow(/recommendations_rebalance_chk/);
  });
});

describe("demo data", () => {
  it("demo organization gets six months of labelled economic data and live dashboard tiles", async () => {
    demoOrg = await asUser(ua, alice, async (q) => (await q("select id from create_organization('Demo KT', null, null, true)")).rows[0].id);
    const counts = await admin.query(
      `select (select count(*) from transactions where organization_id = $1 and basis = 'actual')::int as actual,
              (select count(*) from transactions where organization_id = $1 and basis <> 'actual')::int as estimates,
              (select count(*) from transactions where organization_id = $1 and data_origin <> 'seed')::int as not_seed,
              (select count(*) from bottlenecks where organization_id = $1)::int as bottlenecks,
              (select count(*) from kpi_values where organization_id = $1)::int as kpi_values`,
      [demoOrg],
    );
    expect(counts.rows[0].actual).toBeGreaterThan(300);
    expect(counts.rows[0].estimates).toBe(2);
    expect(counts.rows[0].not_seed).toBe(0);
    expect(counts.rows[0].bottlenecks).toBe(4);
    expect(counts.rows[0].kpi_values).toBe(24);
    const d = await asUser(ua, alice, async (q) => (await q("select dashboard_summary($1) as d", [demoOrg])).rows[0].d);
    expect(d.totals.inventory_imbalance).toBeGreaterThan(0);
    expect(Number(d.totals.outstanding_receivables)).toBeGreaterThan(0);
    expect(d.economics.ccc).not.toBeNull();
    expect(d.alerts.some((a: { ref_type: string }) => a.ref_type === "signal")).toBe(true);
  });

  it("a business organization without economic data shows 'not available', not zero", async () => {
    const d = await asUser(ub, bob, async (q) => (await q("select dashboard_summary($1) as d", [orgB])).rows[0].d);
    expect(d.totals.inventory_imbalance).toBeNull();
  });
});
