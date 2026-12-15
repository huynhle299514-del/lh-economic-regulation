import type { Metadata } from "next";
import Link from "next/link";
import { Hourglass } from "lucide-react";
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
import { AgingChart } from "@/features/economic/charts";
import { REASONS, sourceLabel, workingCapital } from "@/features/economic/data";
import { SignalList } from "@/features/economic/signals";

export const metadata: Metadata = { title: "Tích lũy & Thời điểm" };

const BUCKETS = [
  { key: "0–30 ngày", max: 30 },
  { key: "31–60 ngày", max: 60 },
  { key: "61–90 ngày", max: 90 },
  { key: "91–180 ngày", max: 180 },
  { key: "Trên 180 ngày", max: Infinity },
];
const days = (n: number | null | undefined) => (n == null ? null : `${Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ngày`);

export default async function TimingPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ days?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const period = [30, 90, 180].includes(Number(sp.days)) ? Number(sp.days) : 90;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [wc, { data: aging }, { data: recv }, { data: prices }, { data: prods }] = await Promise.all([
    workingCapital(supabase, ctx.org.id, period),
    supabase.rpc("inventory_aging", { p_org: ctx.org.id }),
    supabase.rpc("receivables", { p_org: ctx.org.id }),
    supabase.rpc("purchase_prices", { p_org: ctx.org.id, p_months: 6 }),
    supabase.from("products").select("id, code, sku, name, unit").eq("organization_id", ctx.org.id),
  ]);
  const p = principles[16];
  const demo = ctx.org.is_demo;
  const prod = new Map((prods ?? []).map((x) => [x.id, x]));

  const bucketTotals = BUCKETS.map((b) => ({ bucket: b.key, value: 0 }));
  const byProduct = new Map<string, { total: number; old: number; oldQty: number; maxAge: number }>();
  for (const a of aging ?? []) {
    const i = BUCKETS.findIndex((b) => a.age_days <= b.max);
    bucketTotals[i].value += Number(a.value);
    const r = byProduct.get(a.product_id) ?? { total: 0, old: 0, oldQty: 0, maxAge: 0 };
    r.total += Number(a.value);
    if (a.age_days > 90) {
      r.old += Number(a.value);
      r.oldQty += Number(a.quantity);
    }
    r.maxAge = Math.max(r.maxAge, a.age_days);
    byProduct.set(a.product_id, r);
  }
  const locked = bucketTotals.slice(3).reduce((s, b) => s + b.value, 0);
  const slow = [...byProduct.entries()].filter(([, r]) => r.old > 0).sort((a, b) => b[1].old - a[1].old);

  // purchase price trend: first vs latest month with purchases
  const trend = new Map<string, { first: number; last: number; firstMonth: string; lastMonth: string }>();
  for (const r of [...(prices ?? [])].sort((a, b) => a.month.localeCompare(b.month))) {
    const t = trend.get(r.product_id);
    if (!t) trend.set(r.product_id, { first: Number(r.avg_price), last: Number(r.avg_price), firstMonth: r.month, lastMonth: r.month });
    else Object.assign(t, { last: Number(r.avg_price), lastMonth: r.month });
  }
  const trendRows = [...trend.entries()]
    .filter(([, t]) => t.firstMonth !== t.lastMonth)
    .map(([id, t]) => ({ id, ...t, change: ((t.last - t.first) / t.first) * 100 }))
    .sort((a, b) => b.change - a.change);
  const hasData = wc.source !== null;
  const missing = (k: string) => REASONS[wc.reasons?.[k] ?? ""] ?? REASONS.no_data;

  return (
    <>
      <PageHeader
        title="Tích lũy & Thời điểm"
        en="Strategic Accumulation & Timing"
        description={<><span className="font-medium">Nguyên lý {p.code} · {p.han}.</span> {p.question} Vốn nằm ở đâu, bao lâu, và khi nào nên chuyển thành tiền.</>}
        actions={
          <form className="flex items-center gap-2" aria-label="Chọn kỳ">
            <Select name="days" defaultValue={String(period)} className="w-auto max-w-60" aria-label="Kỳ tính chỉ số">
              <option value="30">30 ngày</option>
              <option value="90">90 ngày</option>
              <option value="180">180 ngày</option>
            </Select>
            <Button type="submit" variant="secondary" size="sm">Xem</Button>
          </form>
        }
      />

      {!hasData ? (
        <EmptyState
          icon={Hourglass}
          title="Chưa có dữ liệu để tính vốn lưu động"
          description="Cần chứng từ mua bán (hoặc số liệu tài chính theo kỳ) để tính DIO, DSO, DPO và chu kỳ chuyển đổi tiền mặt. Không có số nào được ước lượng thay bạn."
          action={ctx.canWrite ? <Button asChild><Link href={`/${slug}/data/transactions`}>Nhập dữ liệu kinh doanh</Link></Button> : undefined}
        />
      ) : (
        <div className="grid gap-4">
          <p className="text-xs text-muted-foreground">
            {sourceLabel(wc)}
            {(wc.estimates.revenue || wc.estimates.purchases) && (
              <> Chưa tính các giao dịch <Badge tone="violet" className="border-dashed">dự báo/ước tính</Badge>: bán <Money value={wc.estimates.revenue} basis="forecast" />, mua <Money value={wc.estimates.purchases} basis="estimate" />.</>
            )}
          </p>
          <section aria-label="Chu kỳ chuyển đổi tiền mặt" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricTile label="Số ngày tồn kho (DIO)" en="Days inventory outstanding" value={days(wc.dio)} basis={wc.basis} demo={demo} missing={missing("dio")} hint="Tồn kho / giá vốn × số ngày" />
            <MetricTile label="Số ngày thu tiền (DSO)" en="Days sales outstanding" value={days(wc.dso)} basis={wc.basis} demo={demo} missing={missing("dso")} hint="Phải thu / doanh thu × số ngày" />
            <MetricTile label="Số ngày trả tiền (DPO)" en="Days payables outstanding" value={days(wc.dpo)} basis={wc.basis} demo={demo} missing={missing("dpo")} hint="Phải trả / giá vốn × số ngày" />
            <MetricTile
              label="Chu kỳ chuyển đổi tiền (CCC)"
              en="Cash conversion cycle"
              value={days(wc.ccc)}
              tone={wc.ccc != null && wc.ccc > 45 ? "warn" : undefined}
              basis={wc.basis}
              demo={demo}
              missing="Cần đủ DIO, DSO và DPO."
              hint="DIO + DSO − DPO: số ngày tiền bị giữ trong vòng mua → bán → thu"
            />
          </section>
          <section aria-label="Vốn lưu động" className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <MetricTile label="Tồn kho" value={wc.inventory_value != null ? fmtMillions(wc.inventory_value) : null} basis={wc.basis} demo={demo} missing={REASONS.no_inventory} />
            <MetricTile label="Phải thu" value={wc.receivables != null ? fmtMillions(wc.receivables) : null} basis={wc.basis} demo={demo} missing={REASONS.no_receivables}
              hint={wc.receivables_overdue ? `Quá hạn: ${fmtMillions(wc.receivables_overdue)}` : undefined} tone={wc.receivables_overdue ? "warn" : undefined} />
            <MetricTile label="Phải trả" value={wc.payables != null ? fmtMillions(wc.payables) : null} basis={wc.basis} demo={demo} missing={REASONS.no_payables} />
            <MetricTile label="Vốn lưu động thuần" en="Inventory + AR − AP" value={wc.working_capital != null ? fmtMillions(wc.working_capital) : null} basis={wc.basis} demo={demo} missing="Cần tồn kho, phải thu và phải trả." />
            <MetricTile label="Vốn nằm trong hàng tồn > 90 ngày" value={aging?.length ? fmtMillions(locked) : null} tone={locked > 0 ? "warn" : "good"} basis="actual" demo={demo} missing={REASONS.no_inventory} />
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Tuổi hàng tồn kho</CardTitle>
                <CardDescription>Hàng còn tồn được gán cho các lần nhập gần nhất (nhập trước xuất trước), định giá theo giá vốn bình quân.</CardDescription>
              </CardHeader>
              <CardContent>{aging?.length ? <AgingChart data={bucketTotals} /> : <p className="text-sm text-muted-foreground">Chưa có tồn kho.</p>}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Hàng tồn lâu (trên 90 ngày)</CardTitle><CardDescription>Vốn đang nằm yên; cân nhắc chuyển thành tiền.</CardDescription></CardHeader>
              <CardContent className="px-0">
                {!slow.length ? <p className="px-4 text-sm text-muted-foreground">Không có hàng tồn trên 90 ngày.</p> : (
                  <Table>
                    <THead><TR><TH>Mặt hàng</TH><TH className="text-right">SL &gt; 90 ngày</TH><TH className="text-right">Giá trị</TH><TH className="text-right">Lâu nhất</TH></TR></THead>
                    <TBody>
                      {slow.map(([id, r]) => (
                        <TR key={id}>
                          <TD>{prod.get(id)?.name}</TD>
                          <TD className="text-right tabular-nums">{fmtNumber(Math.round(r.oldQty))} {prod.get(id)?.unit}</TD>
                          <TD className="text-right"><Money value={r.old} /></TD>
                          <TD className="text-right tabular-nums">{r.maxAge} ngày</TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Tuổi nợ phải thu theo khách hàng</CardTitle><CardDescription>Số ngày quá hạn so với hạn thanh toán trên từng hóa đơn <BasisBadge basis="actual" demo={demo} /></CardDescription></CardHeader>
            <CardContent className="px-0">
              {!recv?.length ? <p className="px-4 text-sm text-muted-foreground">Không có công nợ phải thu.</p> : (
                <Table>
                  <THead><TR><TH>Khách hàng</TH><TH className="text-right">Còn phải thu</TH><TH className="text-right">Chưa đến hạn</TH><TH className="text-right">1–30</TH><TH className="text-right">31–60</TH><TH className="text-right">61–90</TH><TH className="text-right">&gt; 90</TH><TH className="text-right">Quá hạn lâu nhất</TH></TR></THead>
                  <TBody>
                    {[...recv].sort((a, b) => Number(b.outstanding) - Number(a.outstanding)).map((r) => (
                      <TR key={r.customer_id}>
                        <TD className="min-w-44">{r.name}{r.credit_limit != null && Number(r.outstanding) > Number(r.credit_limit) && <Badge tone="red" className="ml-2">Vượt hạn mức</Badge>}</TD>
                        <TD className="text-right font-medium"><Money value={r.outstanding} /></TD>
                        <TD className="text-right"><Money value={Number(r.not_due) || null} /></TD>
                        <TD className="text-right"><Money value={Number(r.overdue_1_30) || null} /></TD>
                        <TD className="text-right"><Money value={Number(r.overdue_31_60) || null} /></TD>
                        <TD className="text-right"><Money value={Number(r.overdue_61_90) || null} /></TD>
                        <TD className="text-right"><Money value={Number(r.overdue_90_plus) || null} /></TD>
                        <TD className={`text-right tabular-nums ${r.max_days_overdue > 30 ? "text-destructive" : ""}`}>{r.max_days_overdue > 0 ? `${r.max_days_overdue} ngày` : "—"}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Giá nhập theo thời gian</CardTitle>
              <CardDescription>
                Giá nhập bình quân tháng đầu và tháng gần nhất có mua trong 6 tháng. Giá đang tăng là dấu hiệu nên xem lại thời điểm và lượng dự trữ;
                đây là gợi ý để phân tích, không phải dự báo.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              {!trendRows.length ? <p className="px-4 text-sm text-muted-foreground">Cần ít nhất hai tháng có phiếu mua cho cùng mặt hàng.</p> : (
                <Table>
                  <THead><TR><TH>Mặt hàng</TH><TH className="text-right">Giá đầu kỳ</TH><TH className="text-right">Giá gần nhất</TH><TH className="text-right">Thay đổi</TH></TR></THead>
                  <TBody>
                    {trendRows.map((r) => (
                      <TR key={r.id}>
                        <TD>{prod.get(r.id)?.name}</TD>
                        <TD className="text-right"><Money value={r.first} /> <span className="text-[11px] text-muted-foreground">{r.firstMonth.slice(5, 7)}/{r.firstMonth.slice(2, 4)}</span></TD>
                        <TD className="text-right"><Money value={r.last} /> <span className="text-[11px] text-muted-foreground">{r.lastMonth.slice(5, 7)}/{r.lastMonth.slice(2, 4)}</span></TD>
                        <TD className="text-right">
                          <Pct value={r.change} />
                          {r.change >= 3 && <Badge tone="amber" className="ml-2">Đang tăng</Badge>}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <SignalList slug={slug} orgId={ctx.org.id} canWrite={ctx.canWrite} principles={[16]} title="Tín hiệu về vốn và thời điểm" />
        </div>
      )}
    </>
  );
}
