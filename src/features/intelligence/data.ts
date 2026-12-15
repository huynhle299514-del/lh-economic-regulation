import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { fmtDate } from "@/lib/format";
import type { SourceType } from "./types";

type DB = SupabaseClient<Database>;

export type SourceView = { type: SourceType; id: string; label: string | null; href: string | null };

export const SOURCE_TYPE_LABEL: Record<SourceType, string> = {
  document: "Tài liệu",
  evidence: "Bằng chứng",
  finding: "Phát hiện",
  recommendation: "Khuyến nghị",
  decision: "Quyết định",
  outcome: "Kết quả",
  resource: "Nguồn lực",
  resource_dependency: "Quan hệ phụ thuộc",
  transaction: "Chứng từ",
  supplier: "Nhà cung cấp",
  customer: "Khách hàng",
  product: "Mặt hàng",
  warehouse: "Kho",
  kpi: "KPI",
  kpi_value: "Số đo KPI",
  financial_record: "Số liệu tài chính",
  bottleneck: "Điểm nghẽn",
  process: "Quy trình",
  employee: "Nhân sự",
  report: "Báo cáo",
  project: "Dự án",
};

const ROUTE: Partial<Record<SourceType, (id: string) => string>> = {
  document: () => "documents",
  evidence: (id) => `evidence/${id}`,
  finding: (id) => `findings/${id}`,
  recommendation: (id) => `recommendations/${id}`,
  decision: (id) => `decisions/${id}`,
  resource: (id) => `resources/${id}`,
  resource_dependency: () => "resources/graph",
  transaction: (id) => `data/transactions/${id}`,
  supplier: () => "data/suppliers",
  customer: () => "data/customers",
  product: () => "data/products",
  warehouse: () => "data/warehouses",
  kpi: () => "organization/kpis",
  kpi_value: () => "organization/kpis",
  financial_record: () => "data/financials",
  bottleneck: () => "decongestion/bottlenecks",
  process: (id) => `organization/processes/${id}`,
  employee: () => "organization",
  project: (id) => `projects/${id}`,
};

async function labels(sb: DB, type: SourceType, ids: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  if (ids.length === 0) return m;
  const put = (rows: { id: string; label: string }[] | null) => rows?.forEach((r) => m.set(r.id, r.label));
  switch (type) {
    case "warehouse": {
      const { data } = await sb.from("warehouses").select("id, name").in("id", ids);
      put(data?.map((r) => ({ id: r.id, label: r.name })) ?? null);
      break;
    }
    case "employee": {
      const { data } = await sb.from("employees").select("id, full_name").in("id", ids);
      put(data?.map((r) => ({ id: r.id, label: r.full_name })) ?? null);
      break;
    }
    case "kpi_value": {
      const { data } = await sb.from("kpi_values").select("id, period_end, kpi:kpis(code)").in("id", ids);
      put(data?.map((r) => ({ id: r.id, label: `${r.kpi?.code ?? "KPI"} · ${fmtDate(r.period_end)}` })) ?? null);
      break;
    }
    case "financial_record": {
      const { data } = await sb.from("financial_records").select("id, metric, period_end").in("id", ids);
      put(data?.map((r) => ({ id: r.id, label: `${r.metric} · ${fmtDate(r.period_end)}` })) ?? null);
      break;
    }
    case "resource_dependency": {
      const { data } = await sb
        .from("resource_dependencies")
        .select("id, a:resources!resource_dependencies_organization_id_from_resource_id_fkey(code), b:resources!resource_dependencies_organization_id_to_resource_id_fkey(code)")
        .in("id", ids);
      put(data?.map((r) => ({ id: r.id, label: `${r.a?.code ?? "?"} → ${r.b?.code ?? "?"}` })) ?? null);
      break;
    }
    default: {
      const table = {
        document: "documents", evidence: "evidence", finding: "findings", recommendation: "recommendations",
        decision: "decisions", outcome: "outcomes", resource: "resources", transaction: "transactions",
        supplier: "suppliers", customer: "customers", product: "products", kpi: "kpis", bottleneck: "bottlenecks",
        process: "processes", report: "reports", project: "projects",
      }[type as string] as "documents";
      if (!table) break;
      const { data } = await sb.from(table).select("id, code").in("id", ids);
      put(data?.map((r) => ({ id: r.id, label: r.code })) ?? null);
    }
  }
  return m;
}

/** Resolves cited sources to readable codes and links. Records the viewer may not see stay unnamed. */
export async function resolveSources(sb: DB, slug: string, refs: { type: SourceType; id: string }[]): Promise<Map<string, SourceView>> {
  const byType = new Map<SourceType, Set<string>>();
  for (const r of refs) {
    if (!byType.has(r.type)) byType.set(r.type, new Set());
    byType.get(r.type)!.add(r.id);
  }
  const out = new Map<string, SourceView>();
  await Promise.all(
    [...byType.entries()].map(async ([type, set]) => {
      const ids = [...set];
      const m = await labels(sb, type, ids);
      for (const id of ids) {
        const label = m.get(id) ?? null;
        const route = ROUTE[type];
        out.set(type + id, { type, id, label, href: label && route ? `/${slug}/${route(id)}` : null });
      }
    }),
  );
  return out;
}

export const PROVIDER_LABEL = (provider: string, model: string | null) =>
  provider === "anthropic" ? `Claude (Anthropic)${model ? " · " + model : ""}` : "Bộ phân tích nội bộ (quy tắc)";
