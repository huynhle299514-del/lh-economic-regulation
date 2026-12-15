import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, FileSearch, Gavel, Network, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CommandCenter } from "@/features/consulting/command-center";
import { EmptyState, NotAvailable, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { principles, recommendationStatus } from "@/lib/labels";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HistoryChart } from "@/features/dashboard/history-chart";
import { fmtMillions } from "@/components/economic";
import type { WorkingCapital } from "@/features/economic/data";

export const metadata: Metadata = { title: "Tổng quan" };

type Summary = {
  totals: Record<string, number | null>;
  alerts: { type: string; severity: number; ref_id: string; ref_type: string; subject: string; n: number; finding_id?: string | null }[];
  actions: {
    id: string; code: string; title: string; rationale: string | null; expected_benefit: string | null; priority: number;
    status: string; responsible: string | null; finding_count: number; evidence_count: number; verified_evidence_count: number;
  }[];
  flow: { stage: string; count: number }[];
  history: { week: string; findings_new: number; findings_resolved: number; evidence_new: number; decisions_new: number }[];
  comparison: { current: Record<string, number>; previous: Record<string, number> };
  principles: { principle: number; count: number }[];
  board: Record<string, number>;
  generated_at: string;
  economics: WorkingCapital;
};

const ALERT_TEXT: Record<string, (a: Summary["alerts"][number]) => string> = {
  single_point: (a) => `Nguồn lực quan trọng là điểm lỗi đơn cho ${a.n} nguồn lực khác`,
  key_person: () => "Quy trình quan trọng phụ thuộc vào một người khó thay thế",
  no_owner: () => "Nguồn lực quan trọng chưa có người phụ trách",
  stale_severe_finding: (a) => `Vấn đề nghiêm trọng chưa được xử lý sau ${a.n} ngày`,
  finding_without_evidence: () => "Phát hiện chưa có bằng chứng hỗ trợ",
  recommendation_without_decision: (a) => `Khuyến nghị ưu tiên cao chưa có quyết định (${a.n} ngày)`,
};
const REF_PATH: Record<string, string> = { resource: "resources", finding: "findings", recommendation: "recommendations" };
const alertHref = (slug: string, a: Summary["alerts"][number]) =>
  a.ref_type === "signal"
    ? a.finding_id
      ? `/${slug}/findings/${a.finding_id}`
      : `/${slug}/decongestion/signals#${a.ref_id}`
    : `/${slug}/${REF_PATH[a.ref_type]}/${a.ref_id}`;
const FLOW_MONEY: Record<string, { vi: string; key: keyof WorkingCapital }> = {
  input: { vi: "Mua vào", key: "purchases" },
  operations: { vi: "Đang tồn kho", key: "inventory_value" },
  distribution: { vi: "Bán ra", key: "revenue" },
  cash: { vi: "Chờ thu", key: "receivables" },
};
const STAGES: Record<string, { vi: string; en: string }> = {
  input: { vi: "Nguồn lực", en: "Resources" },
  operations: { vi: "Vận hành", en: "Operations" },
  distribution: { vi: "Phân phối", en: "Distribution" },
  cash: { vi: "Dòng tiền", en: "Cash flow" },
};

export default async function Overview({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  if (ctx.isConsultancy) return <CommandCenter ctx={ctx} />;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_summary", { p_org: ctx.org.id });
  if (error) throw error;
  const s = data as unknown as Summary;
  const t = s.totals;
  const empty = !t.resources && !t.evidence && !t.open_issues;

  const w = s.economics;
  const tiles: { key: string; vi: string; en: string; href?: string; value: number | string | null; tone?: "warn" | "good"; hint: string }[] = [
    { key: "resources", vi: "Tổng nguồn lực", en: "Total resources", href: "resources", value: t.resources, hint: "Nguồn lực đang được đăng ký" },
    { key: "critical_dependencies", vi: "Phụ thuộc trọng yếu", en: "Critical dependencies", href: "resources/graph", value: t.critical_dependencies, tone: t.critical_dependencies ? "warn" : undefined, hint: "Quan trọng và phụ thuộc cao, hoặc là điểm lỗi đơn" },
    { key: "bottlenecks", vi: "Điểm nghẽn vận hành", en: "Operational bottlenecks", href: "findings?kind=bottleneck", value: t.bottlenecks, tone: t.bottlenecks ? "warn" : undefined, hint: "Điểm nghẽn và chậm trễ quy trình chưa xử lý xong" },
    { key: "inventory_imbalance", vi: "Mất cân đối tồn kho", en: "Inventory imbalance", href: "market", value: t.inventory_imbalance, tone: t.inventory_imbalance ? "warn" : "good", hint: t.inventory_imbalance === null ? "Cần dữ liệu tồn kho: nhập số dư đầu kỳ hoặc phiếu mua hàng" : "Mặt hàng thiếu hoặc tồn trên 90 ngày" },
    { key: "outstanding_receivables", vi: "Công nợ phải thu", en: "Outstanding receivables", href: "timing", value: t.outstanding_receivables === null ? null : fmtMillions(t.outstanding_receivables), tone: w?.receivables_overdue ? "warn" : undefined, hint: t.outstanding_receivables === null ? "Cần dữ liệu bán hàng và thu tiền" : w?.receivables_overdue ? `Quá hạn ${fmtMillions(w.receivables_overdue)}` : "Không có khoản quá hạn" },
    { key: "open_issues", vi: "Vấn đề đang mở", en: "Open issues", href: "decongestion", value: t.open_issues, tone: t.open_issues ? "warn" : "good", hint: "Phát hiện chưa được kiểm chứng hoặc đóng" },
  ];

  return (
    <>
      <PageHeader
        title="Tổng quan"
        en="Executive Overview"
        description={<>Bức tranh nguồn lực của <b>{ctx.org.name}</b>, tính trực tiếp từ dữ liệu đã lưu. Cập nhật {fmtDateTime(s.generated_at)}.</>}
      />

      {empty && (
        <div className="mb-5">
          <EmptyState
            icon={Network}
            title="Bắt đầu bằng việc đăng ký nguồn lực quan trọng"
            description="Tổng quan sẽ hiện số liệu khi bạn có nguồn lực, bằng chứng và phát hiện. Không có con số nào được tự tạo ra."
            action={
              ctx.canWrite ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button asChild><Link href={`/${slug}/resources`}><Plus /> Đăng ký nguồn lực</Link></Button>
                  <Button asChild variant="outline"><Link href={`/${slug}/evidence/new`}><FileSearch /> Thêm bằng chứng</Link></Button>
                </div>
              ) : undefined
            }
          />
        </div>
      )}

      <section aria-labelledby="health" className="mb-5">
        <h2 id="health" className="mb-2 text-sm font-semibold">
          Sức khỏe doanh nghiệp <span className="font-normal text-muted-foreground">· Business Health Overview</span>
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {tiles.map((tile) => {
            const body = (
              <Card role="group" aria-label={tile.vi} className={cn("h-full p-3 transition-colors", tile.href && "hover:border-primary/40")}>
                <p className="text-xs text-muted-foreground">{tile.vi}</p>
                <p className="text-[10px] text-muted-foreground/70">{tile.en}</p>
                <div className="mt-2 min-h-8">
                  {tile.value === null ? (
                    <NotAvailable reason={tile.hint} />
                  ) : (
                    <p className={cn("text-2xl font-semibold tabular-nums", tile.tone === "warn" && "text-warn", tile.tone === "good" && "text-good")}>{tile.value}</p>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{tile.hint}</p>
              </Card>
            );
            return tile.href ? <Link key={tile.key} href={`/${slug}/${tile.href}`}>{body}</Link> : <div key={tile.key}>{body}</div>;
          })}
        </div>
      </section>

      <section aria-labelledby="flow" className="mb-5">
        <Card>
          <CardHeader>
            <CardTitle id="flow">Dòng nguồn lực <span className="font-normal text-muted-foreground">· Resource Flow</span></CardTitle>
            <CardDescription>Số nguồn lực đã đăng ký ở từng khâu, và giá trị tiền đang nằm ở mỗi khâu theo sổ mua bán ({w?.source ? `${w.days} ngày gần nhất` : "chưa có dữ liệu"}).</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-2 sm:grid-cols-4">
              {s.flow.map((f, i) => (
                <li key={f.stage} className="relative rounded-md border bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground">{i + 1}. {STAGES[f.stage].vi} <span className="opacity-60">{STAGES[f.stage].en}</span></p>
                  <p className="text-xl font-semibold tabular-nums">{f.count}</p>
                  <p className="text-[11px] text-muted-foreground">nguồn lực</p>
                  {FLOW_MONEY[f.stage] && w?.source && (
                    <p className="mt-1 text-xs">
                      {FLOW_MONEY[f.stage].vi}: <b className="tabular-nums">{fmtMillions(w[FLOW_MONEY[f.stage].key] as number | null)}</b>
                    </p>
                  )}
                  {i < s.flow.length - 1 && <ArrowRight className="absolute -right-3.5 top-1/2 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-background text-muted-foreground sm:block" />}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </section>

      <div className="mb-5 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Cảnh báo trọng yếu <span className="font-normal text-muted-foreground">· Critical Alerts</span></CardTitle>
            <CardDescription>Sinh ra từ quy tắc trên dữ liệu đã lưu{ctx.org.is_demo ? " (dữ liệu mẫu)" : ""}.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {s.alerts.length === 0 && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-good" /> Không có cảnh báo từ dữ liệu hiện có.</p>
            )}
            {s.alerts.map((a, i) => (
              <Link
                key={i}
                href={alertHref(slug, a)}
                className={cn(
                  "flex items-start gap-2 rounded-md border p-2.5 text-sm hover:bg-muted/40",
                  a.severity >= 5 ? "border-red-200 bg-red-50/50" : a.severity >= 4 ? "border-amber-200 bg-amber-50/50" : "",
                )}
              >
                <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", a.severity >= 5 ? "text-destructive" : "text-warn")} />
                <span>
                  <span className="block">{a.ref_type === "signal" ? a.subject : ALERT_TEXT[a.type]?.(a) ?? a.type}</span>
                  <span className="text-xs text-muted-foreground">
                    {a.ref_type === "signal" ? (a.finding_id ? "Đã ghi nhận thành phát hiện" : "Tín hiệu từ dữ liệu mua bán, kho và công nợ · chưa ghi nhận") : a.subject}
                  </span>
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Việc nên làm tiếp <span className="font-normal text-muted-foreground">· Recommended Actions</span></CardTitle>
            <CardDescription>Khuyến nghị ưu tiên cao nhất đang mở, kèm cơ sở bằng chứng.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {s.actions.length === 0 && <p className="text-sm text-muted-foreground">Chưa có khuyến nghị đang mở.</p>}
            {s.actions.map((a) => (
              <Link key={a.id} href={`/${slug}/recommendations/${a.id}`} className="rounded-md border p-2.5 text-sm hover:bg-muted/40">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{a.code}</span>
                  <span className="min-w-0 flex-1 font-medium">{a.title}</span>
                  <Badge tone={a.priority >= 4 ? "red" : "neutral"}>Ưu tiên {a.priority}</Badge>
                  <StatusBadge map={recommendationStatus} value={a.status} />
                </div>
                {a.rationale && <p className="mt-1 text-xs"><span className="text-muted-foreground">Vì sao:</span> {a.rationale}</p>}
                {a.expected_benefit && <p className="text-xs"><span className="text-muted-foreground">Lợi ích:</span> {a.expected_benefit}</p>}
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {a.finding_count} phát hiện · {a.evidence_count} bằng chứng ({a.verified_evidence_count} đã xác minh) · {a.responsible ?? "chưa giao người phụ trách"}
                </p>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Diễn biến theo thời gian <span className="font-normal text-muted-foreground">· Historical Performance</span></CardTitle>
            <CardDescription>12 tuần gần nhất, theo ngày ghi nhận thực tế trong hệ thống.</CardDescription>
          </CardHeader>
          <CardContent><HistoryChart data={s.history} /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>So sánh kỳ</CardTitle>
            <CardDescription>30 ngày gần nhất so với 30 ngày trước đó</CardDescription>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground"><th className="py-1 text-left font-normal" /><th className="font-normal">Kỳ này</th><th className="font-normal">Kỳ trước</th></tr>
              </thead>
              <tbody>
                {[
                  ["findings_new", "Phát hiện mới"],
                  ["findings_resolved", "Đã kiểm chứng/đóng"],
                  ["evidence_new", "Bằng chứng mới"],
                  ["decisions_new", "Quyết định mới"],
                ].map(([k, l]) => {
                  const c = s.comparison.current[k];
                  const p = s.comparison.previous[k];
                  return (
                    <tr key={k} className="border-t">
                      <td className="py-1.5">{l}</td>
                      <td className="text-center font-semibold tabular-nums">{c}{c !== p && <span className={cn("ml-1 text-xs", c > p ? "text-good" : "text-warn")}>{c > p ? "▲" : "▼"}</span>}</td>
                      <td className="text-center tabular-nums text-muted-foreground">{p}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="mt-4 grid grid-cols-2 gap-2 text-center">
              <Link href={`/${slug}/evidence`} className="rounded-md border p-2 hover:bg-muted/40">
                <p className="text-xs text-muted-foreground">Bằng chứng đã xác minh</p>
                <p className="font-semibold tabular-nums">{t.evidence_verified}/{t.evidence}</p>
              </Link>
              <Link href={`/${slug}/decisions`} className="rounded-md border p-2 hover:bg-muted/40">
                <p className="text-xs text-muted-foreground">Quyết định đang thực hiện</p>
                <p className="font-semibold tabular-nums"><Gavel className="mr-1 inline size-3.5" />{t.decisions_active}</p>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="principles">
        <h2 id="principles" className="mb-2 text-sm font-semibold">Năm nguyên lý điều tiết <span className="font-normal text-muted-foreground">· vấn đề đang mở theo nguyên lý</span></h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {s.principles.map(({ principle, count }) => {
            const p = principles[principle];
            return (
              <Link key={principle} href={`/${slug}/${p.module}`} className="rounded-lg border bg-card p-3 hover:border-primary/40">
                <p className="text-[11px] text-muted-foreground">Nguyên lý {principle} · {p.han}</p>
                <p className="text-sm font-medium leading-snug">{p.vi}</p>
                <p className="mt-2 text-xl font-semibold tabular-nums">{count}</p>
                <p className="text-[11px] text-muted-foreground">vấn đề đang mở</p>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
