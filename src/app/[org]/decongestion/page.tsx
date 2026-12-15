import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { assertion, FINDING_STEPS, findingKind, findingStatus, label, principles } from "@/lib/labels";
import { DecongestionTabs } from "@/features/findings/tabs";
import { FindingMoveButtons } from "@/features/findings/move";

export const metadata: Metadata = { title: "Khơi thông & Tối ưu" };

export default async function DecongestionPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ principle?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase
    .from("findings")
    .select("id, code, title, kind, severity, status, assertion_type, principle, responsible:employees!findings_organization_id_responsible_employee_id_fkey(full_name)")
    .eq("organization_id", ctx.org.id)
    .is("archived_at", null)
    .order("severity", { ascending: false })
    .order("code");
  if (sp.principle) q = q.eq("principle", Number(sp.principle));
  const [{ data: findings, error }, { data: chain }] = await Promise.all([
    q,
    supabase.from("v_finding_chain").select("*").eq("organization_id", ctx.org.id),
  ]);
  if (error) throw error;
  const chainMap = new Map((chain ?? []).map((c) => [c.id, c]));
  const p = principles[17];

  return (
    <>
      <PageHeader
        title="Khơi thông & Tối ưu"
        en="Decongestion & Optimization"
        description={
          <>
            <span className="font-medium">Nguyên lý {p.code} · {p.han}.</span> {p.question} Mỗi phát hiện đi qua bảng cải tiến: Phát hiện → Đã phân tích →
            Đã duyệt → Đang xử lý → Đã kiểm chứng → Đã đóng.
          </>
        }
        actions={
          ctx.canWrite && (
            <Button asChild>
              <Link href={`/${slug}/findings/new?kind=bottleneck`}><Plus /> Ghi nhận phát hiện</Link>
            </Button>
          )
        }
      />
      <DecongestionTabs slug={slug} active="decongestion" />
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm">
        <span className="text-muted-foreground">Lọc theo nguyên lý:</span>
        <Link href={`/${slug}/decongestion`}><Badge tone={!sp.principle ? "navy" : "neutral"}>Tất cả</Badge></Link>
        {Object.entries(principles).map(([k, v]) => (
          <Link key={k} href={`/${slug}/decongestion?principle=${k}`}>
            <Badge tone={sp.principle === k ? "navy" : "neutral"} title={v.en}>{k} · {v.vi}</Badge>
          </Link>
        ))}
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="grid min-w-[1100px] grid-cols-6 gap-3">
          {FINDING_STEPS.map((s) => {
            const items = (findings ?? []).filter((f) => f.status === s);
            return (
              <section key={s} className="rounded-lg border bg-muted/40 p-2" aria-label={findingStatus[s].vi}>
                <h2 className="mb-2 flex items-center justify-between px-1 text-xs font-semibold">
                  <span>{findingStatus[s].vi} <span className="font-normal text-muted-foreground">{findingStatus[s].en}</span></span>
                  <span className="rounded bg-background px-1.5 text-muted-foreground">{items.length}</span>
                </h2>
                <div className="grid gap-2">
                  {items.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted-foreground">Trống</p>}
                  {items.map((f) => {
                    const c = chainMap.get(f.id);
                    const noEvidence = !c?.evidence_count;
                    return (
                      <article key={f.id} className="rounded-md border bg-card p-2.5 shadow-xs">
                        <div className="mb-1 flex items-center gap-1.5">
                          <Link href={`/${slug}/findings/${f.id}`} className="font-mono text-[11px] text-primary hover:underline">{f.code}</Link>
                          <Badge tone={f.severity >= 4 ? "red" : f.severity === 3 ? "amber" : "neutral"}>Mức {f.severity}</Badge>
                        </div>
                        <Link href={`/${slug}/findings/${f.id}`} className="block text-sm leading-snug hover:underline">{f.title}</Link>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <Badge>{label(findingKind, f.kind).vi}</Badge>
                          <StatusBadge map={assertion} value={f.assertion_type} />
                        </div>
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          {noEvidence ? (
                            <span className="inline-flex items-center gap-1 text-amber-700"><AlertTriangle className="size-3" /> Chưa có bằng chứng</span>
                          ) : (
                            <>{c?.evidence_count} bằng chứng ({c?.verified_evidence_count} đã xác minh) · {c?.recommendation_count} khuyến nghị</>
                          )}
                          {f.responsible?.full_name && <> · {f.responsible.full_name}</>}
                        </p>
                        {ctx.canWrite && (
                          <div className="mt-2 border-t pt-1.5">
                            <FindingMoveButtons orgId={ctx.org.id} id={f.id} status={f.status} compact canGovern={ctx.canGovern} />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
