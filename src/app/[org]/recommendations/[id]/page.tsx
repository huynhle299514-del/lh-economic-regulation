import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Gavel, Pencil, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { ProjectTag } from "@/features/consulting/project-tag";
import { CodeLink, DetailRow, PageHeader, StatusBadge } from "@/components/common";
import { BasisBadge, Money } from "@/components/economic";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { assertion, decisionStatus, effort, findingStatus, label, recommendationStatus, verification, recommendationKind } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { deleteRecommendation, setRecommendationStatus } from "@/features/recommendations/actions";

export const metadata: Metadata = { title: "Chi tiết khuyến nghị" };

const NEXT: Record<string, string[]> = {
  proposed: ["accepted", "rejected"],
  accepted: ["in_progress", "cancelled"],
  in_progress: ["done", "cancelled"],
  rejected: ["proposed"],
  cancelled: ["proposed"],
  done: ["in_progress"],
};

export default async function RecommendationDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recommendations")
    .select("*, responsible:employees!recommendations_organization_id_responsible_employee_id_fkey(full_name), from_res:resources!recommendations_from_res_fk(id, code, name), to_res:resources!recommendations_to_res_fk(id, code, name)")
    .eq("organization_id", ctx.org.id)
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const canWrite = ctx.canWrite && (!r.project_id || ctx.canEditDiagnostics);
  const [fnd, dec] = await Promise.all([
    supabase
      .from("recommendation_findings")
      .select("finding:findings(id, code, title, status, assertion_type, finding_evidence(evidence:evidence(id, code, title, verification_status)))")
      .eq("recommendation_id", id),
    supabase.from("decision_recommendations").select("decision:decisions(id, code, title, status, decision_date)").eq("recommendation_id", id),
  ]);
  const fields = { organization_id: ctx.org.id, id: r.id };

  return (
    <>
      <Link href={`/${slug}/recommendations`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="size-4" /> Danh sách khuyến nghị
      </Link>
      <PageHeader
        title={r.title}
        en={r.code}
        actions={
          canWrite && (
            <>
              <Button variant="outline" size="sm" asChild><Link href={`/${slug}/recommendations/${r.id}/edit`}><Pencil /> Sửa</Link></Button>
              <Button size="sm" asChild><Link href={`/${slug}/decisions/new?recommendation=${r.id}`}><Gavel /> Lập quyết định</Link></Button>
              {ctx.canGovern && (
                <ConfirmAction
                  action={deleteRecommendation}
                  fields={fields}
                  destructive
                  title={`Xóa ${r.code}?`}
                  description="Chỉ xóa được khuyến nghị chưa được quyết định nào tham chiếu. Không thể hoàn tác."
                  confirmLabel="Xóa vĩnh viễn"
                  trigger={<Button variant="ghost" size="sm" className="text-destructive"><Trash2 /> Xóa</Button>}
                />
              )}
            </>
          )
        }
      />
      <ProjectTag ctx={ctx} projectId={r.project_id} visibility={r.visibility} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Khuyến nghị</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-3 whitespace-pre-line text-sm">{r.description}</p>
            <dl className="divide-y">
              <DetailRow label="Trạng thái"><StatusBadge map={recommendationStatus} value={r.status} showEn /></DetailRow>
              <DetailRow label="Loại"><StatusBadge map={recommendationKind} value={r.kind} /></DetailRow>
              {(r.from_res || r.to_res) && (
                <DetailRow label="Tái cân bằng">
                  {r.from_res ? <Link className="hover:underline" href={`/${slug}/resources/${r.from_res.id}`}>{r.from_res.name}</Link> : "—"} →{" "}
                  {r.to_res ? <Link className="hover:underline" href={`/${slug}/resources/${r.to_res.id}`}>{r.to_res.name}</Link> : "—"}
                </DetailRow>
              )}
              {r.expected_amount != null && (
                <DetailRow label="Giá trị dự kiến"><Money value={r.expected_amount} basis={r.expected_amount_basis} /> <BasisBadge basis={r.expected_amount_basis} /></DetailRow>
              )}
              <DetailRow label="Vì sao quan trọng">{r.rationale}</DetailRow>
              <DetailRow label="Lợi ích kỳ vọng">{r.expected_benefit}</DetailRow>
              <DetailRow label="Ưu tiên"><Badge tone={r.priority >= 4 ? "red" : "neutral"}>{r.priority}/5</Badge></DetailRow>
              <DetailRow label="Công sức">{r.effort ? label(effort, r.effort).vi : "—"}</DetailRow>
              <DetailRow label="Phụ trách">{r.responsible?.full_name ?? <span className="text-amber-700">Chưa giao</span>}</DetailRow>
              <DetailRow label="Hạn">{fmtDate(r.due_date)}</DetailRow>
            </dl>
            {canWrite && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-3">
                {(NEXT[r.status] ?? []).map((s) => (
                  <InlineAction key={s} action={setRecommendationStatus} fields={{ ...fields, status: s }}>
                    → {recommendationStatus[s].vi}
                  </InlineAction>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <div className="grid content-start gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Cơ sở: phát hiện & bằng chứng</CardTitle>
              <CardDescription>Truy vết ngược về bằng chứng gốc</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {(fnd.data ?? []).map(({ finding: f }) =>
                f ? (
                  <div key={f.id} className="rounded-md border p-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <CodeLink href={`/${slug}/findings/${f.id}`} code={f.code} />
                      <span className="min-w-0 flex-1">{f.title}</span>
                      <StatusBadge map={assertion} value={f.assertion_type} />
                      <StatusBadge map={findingStatus} value={f.status} />
                    </div>
                    <ul className="mt-1.5 grid gap-1 border-l-2 pl-3">
                      {f.finding_evidence.length === 0 && <li className="text-xs text-amber-700">Phát hiện chưa có bằng chứng.</li>}
                      {f.finding_evidence.map(({ evidence: e }) =>
                        e ? (
                          <li key={e.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                            <CodeLink href={`/${slug}/evidence/${e.id}`} code={e.code} /> {e.title} <StatusBadge map={verification} value={e.verification_status} />
                          </li>
                        ) : null,
                      )}
                    </ul>
                  </div>
                ) : null,
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Quyết định</CardTitle></CardHeader>
            <CardContent className="grid gap-1.5">
              {(dec.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Chưa có quyết định nào cho khuyến nghị này.</p>}
              {(dec.data ?? []).map(({ decision: d }) =>
                d ? (
                  <p key={d.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                    <CodeLink href={`/${slug}/decisions/${d.id}`} code={d.code} /> {d.title} <StatusBadge map={decisionStatus} value={d.status} />
                    <span className="text-xs text-muted-foreground">{fmtDate(d.decision_date)}</span>
                  </p>
                ) : null,
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
