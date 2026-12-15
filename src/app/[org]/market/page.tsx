import type { Metadata } from "next";
import Link from "next/link";
import { Scale } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { EmptyState, PageHeader } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { BasisBadge, MetricTile, Money, Pct, fmtMillions } from "@/components/economic";
import { principles } from "@/lib/labels";
import { fmtNumber } from "@/lib/format";
import { FlowsChart } from "@/features/economic/charts";
import { REASONS, sourceLabel, vnDateDaysAgo, workingCapital } from "@/features/economic/data";
import { SignalList } from "@/features/economic/signals";

export const metadata: Metadata = { title: "Thị trường & Cân bằng" };

type Status = { key: string; vi: string; tone: "red" | "amber" | "green" | "neutral" | "violet" };
function balance(onHand: number, weekly: number, reorder: number): Status {
  if (reorder > 0 && onHand <= reorder) return { key: "short", vi: "Thiếu hàng", tone: "red" };
  if (weekly <= 0) return onHand > 0 ? { key: "idle", vi: "Không bán được", tone: "violet" } : { key: "none", vi: "—", tone: "neutral" };
  const cover = onHand / weekly;
  if (cover > 12) return { key: "excess", vi: "Dư thừa", tone: "amber" };
  return { key: "ok", vi: "Cân bằng", tone: "green" };
}

export default async function MarketPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ days?: string; category?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const days = [30, 90, 180].includes(Number(sp.days)) ? Number(sp.days) : 90;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const from = vnDateDaysAgo(days - 1);
  const [wc, { data: flows }, { data: pm }, { data: cm }, { data: pos }, { data: prods }] = await Promise.all([
    workingCapital(supabase, ctx.org.id, days),
    supabase.rpc("monthly_flows", { p_org: ctx.org.id, p_months: 6 }),
    supabase.rpc("product_margin", { p_org: ctx.org.id, p_from: from }),
    supabase.rpc("customer_margin", { p_org: ctx.org.id, p_from: from }),
    supabase.from("v_inventory_position").select("product_id, on_hand, value").eq("organization_id", ctx.org.id),
    supabase.from("products").select("id, code, sku, name, unit, category, reorder_point").eq("organization_id", ctx.org.id).is("archived_at", null).order("name"),
  ]);
  const p = principles[15];
  const demo = ctx.org.is_demo;
  const stock = new Map<string, { qty: number; value: number }>();
  for (const r of pos ?? []) {
    const s = stock.get(r.product_id!) ?? { qty: 0, value: 0 };
    stock.set(r.product_id!, { qty: s.qty + Number(r.on_hand), value: s.value + Number(r.value) });
  }
  const sold = new Map((pm ?? []).map((r) => [r.product_id, r]));
  const categories = [...new Set((prods ?? []).map((x) => x.category ?? "Khác"))].sort();
  const weeks = days / 7;
  const eq = (prods ?? [])
    .filter((x) => !sp.category || (x.category ?? "Khác") === sp.category)
    .map((x) => {
      const s = stock.get(x.id) ?? { qty: 0, value: 0 };
      const weekly = Number(sold.get(x.id)?.qty_sold ?? 0) / weeks;
      return { ...x, onHand: s.qty, value: s.value, weekly, cover: weekly > 0 ? s.qty / weekly : null, status: balance(s.qty, weekly, Number(x.reorder_point)) };
    })
    .sort((a, b) => b.value - a.value);
  const counts = eq.reduce<Record<string, number>>((acc, r) => ((acc[r.status.key] = (acc[r.status.key] ?? 0) + 1), acc), {});
  const byCategory = new Map<string, number>();
  for (const r of eq) byCategory.set(r.category ?? "Khác", (byCategory.get(r.category ?? "Khác") ?? 0) + r.value);
  const turnover = wc.cogs && wc.inventory_value ? (Number(wc.cogs) / Number(wc.inventory_value)) * (365 / wc.days) : null;
  const hasData = wc.source !== null;

  return (
    <>
      <PageHeader
        title="Thị trường & Cân bằng"
        en="Market & Resource Equilibrium"
        description={<><span className="font-medium">Nguyên lý {p.code} · {p.han}.</span> {p.question} Cân bằng giữa hàng nhập, hàng tồn và hàng bán, tính từ chứng từ thực tế.</>}
        actions={
          <form className="flex items-center gap-2" aria-label="Chọn kỳ">
            <Select name="days" defaultValue={String(days)} className="w-auto max-w-60" aria-label="Kỳ phân tích">
              <option value="30">30 ngày</option>
              <option value="90">90 ngày</option>
              <option value="180">180 ngày</option>
            </Select>
            {sp.category && <input type="hidden" name="category" value={sp.category} />}
            <Button type="submit" variant="secondary" size="sm">Xem</Button>
          </form>
        }
      />

      {!hasData ? (
        <EmptyState
          icon={Scale}
          title="Chưa có dữ liệu mua bán và tồn kho"
          description="Module này tính tồn kho, thiếu hàng, dư thừa, xu hướng mua bán và biên lợi nhuận từ chứng từ của bạn. Không có số nào được tự tạo ra."
          action={ctx.canWrite ? <Button asChild><Link href={`/${slug}/data/transactions`}>Nhập dữ liệu kinh doanh</Link></Button> : undefined}
        />
      ) : (
        <div className="grid gap-4">
          <p className="text-xs text-muted-foreground">{sourceLabel(wc)}</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <MetricTile label="Giá trị tồn kho" en="Inventory value" value={wc.inventory_value != null ? fmtMillions(wc.inventory_value) : null} basis={wc.basis} demo={demo} missing={REASONS.no_inventory} />
            <MetricTile label={`Doanh thu ${wc.days} ngày`} en="Revenue" value={wc.revenue != null ? fmtMillions(wc.revenue) : null} basis={wc.basis} demo={demo} missing={REASONS.no_revenue} />
            <MetricTile label="Biên lãi gộp" en="Gross margin" value={wc.gross_margin_pct != null ? <Pct value={wc.gross_margin_pct} /> : null} basis={wc.basis} demo={demo} missing={REASONS.no_revenue} hint={wc.gross_margin != null ? `Lãi gộp ${fmtMillions(wc.gross_margin)}` : undefined} />
            <MetricTile label="Vòng quay tồn kho (năm)" en="Inventory turnover" value={turnover != null ? `${turnover.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} lần` : null} basis={wc.basis} demo={demo} missing={REASONS.no_cogs} hint="Giá vốn quy năm / giá trị tồn" />
            <MetricTile label="Mặt hàng thiếu" en="Shortages" value={counts.short ?? 0} tone={counts.short ? "warn" : "good"} basis="actual" demo={demo} hint="Tồn bằng hoặc dưới điểm đặt hàng lại" />
            <MetricTile label="Dư thừa / không bán" en="Excess or idle" value={(counts.excess ?? 0) + (counts.idle ?? 0)} tone={(counts.excess ?? 0) + (counts.idle ?? 0) ? "warn" : "good"} basis="actual" demo={demo} hint="Đủ bán trên 12 tuần, hoặc không bán trong kỳ" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Xu hướng mua hàng và bán hàng</CardTitle>
              <CardDescription>
                6 tháng gần nhất, chỉ số liệu Thực tế.
                {(wc.estimates.revenue || wc.estimates.purchases) && (
                  <> Ngoài ra có <Badge tone="violet" className="border-dashed">dự báo/ước tính</Badge> chưa tính vào biểu đồ: bán <Money value={wc.estimates.revenue} basis="forecast" />, mua <Money value={wc.estimates.purchases} basis="estimate" />.</>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FlowsChart data={(flows ?? []).map((f) => ({ month: f.month, revenue: Number(f.revenue), cogs: Number(f.cogs), gross_margin: Number(f.gross_margin), purchases: Number(f.purchases) }))} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>Cân bằng tồn kho theo mặt hàng</CardTitle>
                <CardDescription>Số tuần đủ bán = tồn hiện tại / lượng bán bình quân tuần trong {days} ngày.</CardDescription>
              </div>
              <form className="flex items-center gap-2" aria-label="Lọc nhóm hàng">
                <input type="hidden" name="days" value={days} />
                <Select name="category" defaultValue={sp.category ?? ""} className="w-auto max-w-60" aria-label="Nhóm hàng">
                  <option value="">Mọi nhóm hàng</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                <Button type="submit" variant="secondary" size="sm">Lọc</Button>
              </form>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <THead><TR><TH>Mặt hàng</TH><TH>Nhóm</TH><TH className="text-right">Tồn</TH><TH className="text-right">Giá trị tồn</TH><TH className="text-right">Bán / tuần</TH><TH className="text-right">Đủ bán (tuần)</TH><TH>Tình trạng</TH></TR></THead>
                <TBody>
                  {eq.map((r) => (
                    <TR key={r.id}>
                      <TD className="min-w-48"><span className="font-mono text-xs text-muted-foreground">{r.sku ?? r.code}</span> {r.name}</TD>
                      <TD className="text-xs">{r.category ?? "—"}</TD>
                      <TD className="text-right tabular-nums">{fmtNumber(Math.round(r.onHand))} {r.unit}</TD>
                      <TD className="text-right"><Money value={r.value} /></TD>
                      <TD className="text-right tabular-nums">{fmtNumber(Math.round(r.weekly))}</TD>
                      <TD className="text-right tabular-nums">{r.cover !== null ? r.cover.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) : "—"}</TD>
                      <TD><Badge tone={r.status.tone}>{r.status.vi}</Badge></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <div className="flex flex-wrap gap-3 border-t px-4 pt-3 text-xs text-muted-foreground">
                {[...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => <span key={c}>{c}: <b><Money value={v} /></b></span>)}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Biên lợi nhuận theo mặt hàng</CardTitle><CardDescription>{days} ngày, giá vốn bình quân gia quyền <BasisBadge basis="actual" demo={demo} /></CardDescription></CardHeader>
              <CardContent className="px-0">
                {!pm?.length ? <p className="px-4 text-sm text-muted-foreground">Chưa có đơn bán thực tế trong kỳ.</p> : (
                  <Table>
                    <THead><TR><TH>Mặt hàng</TH><TH className="text-right">Doanh thu</TH><TH className="text-right">Giá vốn</TH><TH className="text-right">Lãi gộp</TH><TH className="text-right">Biên</TH></TR></THead>
                    <TBody>
                      {[...pm].sort((a, b) => Number(b.revenue) - Number(a.revenue)).map((r) => (
                        <TR key={r.product_id}>
                          <TD className="min-w-40">{r.name}</TD>
                          <TD className="text-right"><Money value={r.revenue} /></TD>
                          <TD className="text-right"><Money value={r.cost} /></TD>
                          <TD className="text-right"><Money value={r.margin} /></TD>
                          <TD className="text-right"><Pct value={r.margin_pct} /></TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Biên lợi nhuận theo khách hàng</CardTitle><CardDescription>{days} ngày <BasisBadge basis="actual" demo={demo} /></CardDescription></CardHeader>
              <CardContent className="px-0">
                {!cm?.length ? <p className="px-4 text-sm text-muted-foreground">Chưa có đơn bán thực tế trong kỳ.</p> : (
                  <Table>
                    <THead><TR><TH>Khách hàng</TH><TH className="text-right">Đơn</TH><TH className="text-right">Doanh thu</TH><TH className="text-right">Lãi gộp</TH><TH className="text-right">Biên</TH></TR></THead>
                    <TBody>
                      {[...cm].sort((a, b) => Number(b.revenue) - Number(a.revenue)).map((r) => (
                        <TR key={r.customer_id}>
                          <TD className="min-w-40">{r.name}</TD>
                          <TD className="text-right tabular-nums">{r.sales_count}</TD>
                          <TD className="text-right"><Money value={r.revenue} /></TD>
                          <TD className="text-right"><Money value={r.margin} /></TD>
                          <TD className="text-right"><Pct value={r.margin_pct} /></TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          <SignalList slug={slug} orgId={ctx.org.id} canWrite={ctx.canWrite} principles={[15]} title="Tín hiệu mất cân bằng từ dữ liệu" />
        </div>
      )}
    </>
  );
}
