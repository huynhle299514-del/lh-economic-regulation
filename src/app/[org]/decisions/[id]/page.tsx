import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { ProjectTag } from "@/features/consulting/project-tag";
import { CodeLink, DetailRow, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { decisionStatus, outcomeVerification, recommendationStatus, verification } from "@/lib/labels";
import { fmtDate, fmtNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { OutcomeDialog } from "@/features/decisions/forms";
import { deleteDecision, deleteOutcome, setDecisionStatus, setOutcomeVerification } from "@/features/decisions/actions";

export const metadata: Metadata = { title: "Chi tiết quyết định" };

const NEXT: Record<string, string[]> = {
  draft: ["decided"],
  decided: ["implementing", "reversed"],
  implementing: ["completed", "reversed"],
  completed: ["implementing"],
  reversed: ["draft"],
};

export default async function DecisionDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: d } = await supabase
    .from("decisions")
    .select("*, owner:employees!decisions_organization_id_decision_owner_employee_id_fkey(full_name, title)")
    .eq("organization_id", ctx.org.id)
    .eq("id", id)
    .maybeSingle();
  if (!d) notFound();
  const [ev, rc, oc] = await Promise.all([
    supabase.from("decision_evidence").select("evidence:evidence(id, code, title, verification_status, source_description)").eq("decision_id", id),
    supabase
      .from("decision_recommendations")
      .select("recommendation:recommendations(id, code, title, status, recommendation_findings(finding:findings(id, code, title)))")
      .eq("decision_id", id),
    supabase.from("outcomes").select("*").eq("decision_id", id).order("created_at"),
  ]);
  const fields = { organization_id: ctx.org.id, id: d.id };

  return (
    <>
      <Link href={`/${slug}/decisions`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="size-4" /> Danh sách quyết định
      </Link>
      <PageHeader
        title={d.title}
        en={d.code}
        actions={
          ctx.canWrite && (
            <>
              <Button variant="outline" size="sm" asChild><Link href={`/${slug}/decisions/${d.id}/edit`}><Pencil /> Sửa</Link></Button>
              {ctx.canGovern && (
                <ConfirmAction
                  action={deleteDecision}
                  fields={fields}
                  destructive
                  title={`Xóa ${d.code}?`}
                  description="Không xóa được quyết định đã có kết quả ghi nhận. Không thể hoàn tác."
                  confirmLabel="Xóa vĩnh viễn"
                  trigger={<Button variant="ghost" size="sm" className="text-destructive"><Trash2 /> Xóa</Button>}
                />
              )}
            </>
          )
        }
      />
      <ProjectTag ctx={ctx} projectId={d.project_id} visibility={null} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Quyết định</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-3 whitespace-pre-line text-sm">{d.description}</p>
            <dl className="divide-y">
              <DetailRow label="Trạng thái"><StatusBadge map={decisionStatus} value={d.status} showEn /></DetailRow>
              <DetailRow label="Ngày quyết định">{fmtDate(d.decision_date)}</DetailRow>
              <DetailRow label="Chịu trách nhiệm">{d.owner ? `${d.owner.full_name}${d.owner.title ? " — " + d.owner.title : ""}` : "—"}</DetailRow>
              <DetailRow label="Tác động kỳ vọng">{d.expected_impact}</DetailRow>
              <DetailRow label="Rủi ro">{d.risk}</DetailRow>
              <DetailRow label="Rà soát">{fmtDate(d.review_date)}</DetailRow>
            </dl>
            {ctx.canGovern && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-3">
                {(NEXT[d.status] ?? []).map((s) => (
                  <InlineAction key={s} action={setDecisionStatus} fields={{ ...fields, status: s }}>
                    → {decisionStatus[s].vi}
                  </InlineAction>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <div className="grid content-start gap-4 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Kết quả</CardTitle>
                <CardDescription>Kỳ vọng · Thực tế · Chênh lệch · Bài học</CardDescription>
              </div>
              {ctx.canWrite && d.status !== "draft" && <OutcomeDialog orgId={ctx.org.id} decisionId={d.id} />}
            </CardHeader>
            <CardContent className="grid gap-3">
              {(oc.data ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {d.status === "draft" ? "Ban hành quyết định trước khi ghi nhận kết quả." : "Chưa ghi nhận kết quả."}
                </p>
              )}
              {(oc.data ?? []).map((o) => {
                const variance = o.variance !== null ? Number(o.variance) : null;
                return (
                  <div key={o.id} className="rounded-md border p-3 text-sm">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{o.code}</span>
                      <StatusBadge map={outcomeVerification} value={o.verification_status} showEn />
                      {o.measured_at && <span className="text-xs text-muted-foreground">Đo ngày {fmtDate(o.measured_at)}</span>}
                      <span className="ml-auto flex gap-1">
                        {ctx.canWrite && <OutcomeDialog orgId={ctx.org.id} decisionId={d.id} outcome={o} />}
                        {ctx.canGovern && o.verification_status !== "verified" && (
                          <InlineAction action={setOutcomeVerification} fields={{ organization_id: ctx.org.id, id: o.id, status: "verified" }} title="Xác nhận kết quả đã được kiểm chứng">
                            <ShieldCheck /> Kiểm chứng
                          </InlineAction>
                        )}
                        {ctx.canGovern && o.verification_status === "verified" && (
                          <InlineAction action={setOutcomeVerification} fields={{ organization_id: ctx.org.id, id: o.id, status: "unverified" }}>
                            Bỏ kiểm chứng
                          </InlineAction>
                        )}
                        {ctx.canGovern && (
                          <ConfirmAction
                            action={deleteOutcome}
                            fields={{ organization_id: ctx.org.id, id: o.id }}
                            destructive
                            title={`Xóa kết quả ${o.code}?`}
                            confirmLabel="Xóa"
                            trigger={<Button variant="ghost" size="icon" aria-label="Xóa kết quả"><Trash2 /></Button>}
                          />
                        )}
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Kỳ vọng</p>
                        <p>{o.expected_outcome}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Thực tế</p>
                        <p>{o.actual_outcome ?? <span className="text-muted-foreground">Chưa có</span>}</p>
                      </div>
                    </div>
                    {(o.expected_value !== null || o.actual_value !== null) && (
                      <div className="mt-2 grid grid-cols-3 gap-2 rounded-md bg-muted/50 p-2 text-center">
                        <div><p className="text-[11px] text-muted-foreground">Kỳ vọng {o.metric_name ? `· ${o.metric_name}` : ""}</p><p className="font-semibold">{fmtNumber(o.expected_value)} {o.unit}</p></div>
                        <div><p className="text-[11px] text-muted-foreground">Thực tế</p><p className="font-semibold">{fmtNumber(o.actual_value)} {o.unit}</p></div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">Chênh lệch</p>
                          <p className={cn("font-semibold", variance === null ? "" : variance === 0 ? "text-good" : "text-warn")}>
                            {variance === null ? "—" : `${variance > 0 ? "+" : ""}${fmtNumber(variance)} ${o.unit ?? ""}`}
                          </p>
                        </div>
                      </div>
                    )}
                    {o.lessons_learned && <p className="mt-2 text-xs"><span className="font-medium">Bài học:</span> {o.lessons_learned}</p>}
                  </div>
                );
              })}
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Bằng chứng hỗ trợ</CardTitle></CardHeader>
              <CardContent className="grid gap-1.5">
                {(ev.data ?? []).length === 0 && <p className="text-sm text-amber-700">Chưa có bằng chứng — cần trước khi ban hành.</p>}
                {(ev.data ?? []).map(({ evidence: e }) =>
                  e ? (
                    <p key={e.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                      <CodeLink href={`/${slug}/evidence/${e.id}`} code={e.code} /> {e.title} <StatusBadge map={verification} value={e.verification_status} />
                    </p>
                  ) : null,
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Thực hiện khuyến nghị</CardTitle></CardHeader>
              <CardContent className="grid gap-1.5">
                {(rc.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Không gắn khuyến nghị.</p>}
                {(rc.data ?? []).map(({ recommendation: r }) =>
                  r ? (
                    <div key={r.id} className="text-sm">
                      <p className="flex flex-wrap items-center gap-1.5">
                        <CodeLink href={`/${slug}/recommendations/${r.id}`} code={r.code} /> {r.title} <StatusBadge map={recommendationStatus} value={r.status} />
                      </p>
                      {r.recommendation_findings.map(({ finding: f }) =>
                        f ? (
                          <p key={f.id} className="ml-3 border-l-2 pl-2 text-xs text-muted-foreground">
                            từ <CodeLink href={`/${slug}/findings/${f.id}`} code={f.code} /> {f.title}
                          </p>
                        ) : null,
                      )}
                    </div>
                  ) : null,
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
