import "server-only";
import type { Supabase } from "@/lib/supabase/server";

export type WorkingCapital = {
  source: "ledger" | "financial_records" | null;
  basis: string | null;
  period_from: string;
  period_to: string;
  days: number;
  revenue?: number | null;
  cogs?: number | null;
  gross_margin?: number | null;
  gross_margin_pct?: number | null;
  purchases?: number | null;
  inventory_value?: number | null;
  receivables?: number | null;
  receivables_overdue?: number | null;
  payables?: number | null;
  payables_overdue?: number | null;
  working_capital?: number | null;
  dio?: number | null;
  dso?: number | null;
  dpo?: number | null;
  ccc?: number | null;
  sales_count?: number;
  purchase_count?: number;
  reasons: Record<string, string>;
  estimates: { revenue: number | null; purchases: number | null };
};

export const REASONS: Record<string, string> = {
  no_data: "Chưa có giao dịch mua bán hoặc số liệu tài chính.",
  no_inventory: "Chưa có số liệu tồn kho.",
  no_cogs: "Chưa có giá vốn hàng bán trong kỳ.",
  no_receivables: "Chưa có số liệu phải thu.",
  no_revenue: "Chưa có doanh thu trong kỳ.",
  no_payables: "Chưa có số liệu phải trả.",
};

export async function workingCapital(supabase: Supabase, orgId: string, days = 90): Promise<WorkingCapital> {
  const { data, error } = await supabase.rpc("working_capital", { p_org: orgId, p_days: days });
  if (error) throw error;
  return data as unknown as WorkingCapital;
}

export const sourceLabel = (w: WorkingCapital) =>
  w.source === "ledger"
    ? `Tính từ sổ mua bán và kho, ${w.days} ngày đến ${new Date(w.period_to + "T00:00:00").toLocaleDateString("vi-VN")}.`
    : w.source === "financial_records"
      ? "Tính từ số liệu tài chính nhập theo kỳ (chưa có sổ mua bán chi tiết)."
      : "Chưa có dữ liệu.";

/** Local (Asia/Ho_Chi_Minh) date `daysBack` days before today, as YYYY-MM-DD. */
export function vnDateDaysAgo(daysBack = 0): string {
  return new Date(Date.now() - daysBack * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
}
