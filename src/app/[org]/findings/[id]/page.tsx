import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Archive, ArchiveRestore, ArrowLeft, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { ProjectTag } from "@/features/consulting/project-tag";
import { CodeLink, DetailRow, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { assertion, basis, decisionStatus, FINDING_STEPS, findingKind, findingStatus, label, principles, recommendationStatus, verification } from "@/lib/labels";
import { fmtDate, fmtDateTime, fmtVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FindingMoveButtons } from "@/features/findings/move";
import { deleteFinding, setFindingArchived } from "@/features/findings/actions";

export const metadata: Metadata = { title: "Chi tiết phát hiện" };

export default async function FindingDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: f } = await supabase
    .from("findings")
    .select("*, responsible:employees!findings_organization_id_responsible_employee_id_fkey(full_name, title), department:departments(name)")
    .eq("organization_id", ctx.org.id)
    .eq("id", id)
    .maybeSingle();
  if (!f) notFound();
  const canWrite = ctx.canWrite && (!f.project_id || ctx.canEditDiagnostics);
  const [ev, rs, recs] = await Promise.all([
    supabase
      .from("finding_evidence")
      .select("evidence:evidence(id, code, title, verification_status, basis, collected_at, source_description, archived_at)")
      .eq("finding_id", id),
    supabase.from("finding_resources").select("resource:resources(id, code, name, importance_level)").eq("finding_id", id),
    supabase
      .from("recommendation_findings")
      .select("recommendation:recommendations(id, code, title, status, priority, decision_recommendations(decision:decisions(id, code, title, status)))")
      .eq("finding_id", id),
  ]);
  const evidence = (ev.data ?? []).map((x) => x.evidence).filter((x) => !!x);
  const activeEvidence = evidence.filter((e) => !e.archived_at);
  const verified = activeEvidence.filter((e) => e.verification_status === "verified").length;
  const fields = { organization_id: ctx.org.id, id: f.id };
  const archived = !!f.archived_at;
  const stepIndex = FINDING_STEPS.indexOf(f.status as (typeof FINDING_STEPS)[number]);
  const pr = f.principle ? principles[f.principle] : null;

  return (
    <>
      <Link href={`/${slug}/decongestion`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="size-4" /> Bảng cải tiến
      </Link>
      <PageHeader
        title={f.title}
        en={f.code}
        actions={
          canWrite && (
            <>
              <Button variant="outline" size="sm" asChild><Link href={`/${slug}/findings/${f.id}/edit`}><Pencil /> Sửa</Link></Button>
              <InlineAction action={setFindingArchived} fields={{ ...fields, archive: archived ? "0" : "1" }}>
                {archived ? <><ArchiveRestore /> Khôi phục</> : <><Archive /> Lưu trữ</>}
              </InlineAction>
              {ctx.canGovern && (
                <ConfirmAction
                  action={deleteFinding}
                  fields={fields}
                  destructive
                  title={`Xóa ${f.code}?`}
                  description="Chỉ xóa được phát hiện chưa có khuyến nghị nào dựa trên nó. Không thể hoàn tác."
                  confirmLabel="Xóa vĩnh viễn"
                  trigger={<Button variant="ghost" size="sm" className="text-destructive"><Trash2 /> Xóa</Button>}
                />
              )}
            </>
          )
        }
      />
      <ProjectTag ctx={ctx} projectId={f.project_id} visibility={f.visibility} />

      <Card className="mb-4">
        <CardContent className="pt-4">
          <ol className="mb-3 grid grid-cols-3 gap-1 sm:grid-cols-6" aria-label="Tiến trình cải tiến">
            {FINDING_STEPS.map((s, i) => (
              <li
                key={s}
                aria-current={s === f.status ? "step" : undefined}
                className={cn(
                  "rounded px-2 py-1.5 text-center text-xs",
                  i < stepIndex ? "bg-emerald-50 text-emerald-800" : i === stepIndex ? "bg-primary font-medium text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {i < stepIndex && <Check className="mr-0.5 inline size-3" />}
                {findingStatus[s].vi}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Cập nhật trạng thái {fmtDateTime(f.status_changed_at)}
              {f.status_note && <> · Ghi chú: {f.status_note}</>}
            </p>
            {canWrite && !archived && <FindingMoveButtons orgId={ctx.org.id} id={f.id} status={f.status} canGovern={ctx.canGovern} />}
          </div>
          {f.status === "detected" && activeEvidence.length === 0 && (
            <p className="mt-3 flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <AlertTriangle className="size-4" /> Phát hiện chưa có bằng chứng. Cần ít nhất 1 bằng chứng trước khi phân tích tiếp.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Thông tin</CardTitle></CardHeader>
          <CardContent>
            <dl className="divide-y">
              <DetailRow label="Khẳng định"><StatusBadge map={assertion} value={f.assertion_type} showEn /></DetailRow>
              <DetailRow label="Loại">{label(findingKind, f.kind).vi}</DetailRow>
              <DetailRow label="Nguyên lý">{pr ? `${f.principle} · ${pr.vi}` : "—"}</DetailRow>
              <DetailRow label="Mức độ"><Badge tone={f.severity >= 4 ? "red" : "neutral"}>{f.severity}/5</Badge></DetailRow>
              <DetailRow label="Vị trí">{f.location}</DetailRow>
              <DetailRow label="Phòng ban">{f.department?.name}</DetailRow>
              <DetailRow label="Người chịu trách nhiệm">{f.responsible?.full_name ?? <span className="text-amber-700">Chưa giao</span>}</DetailRow>
              <DetailRow label="Tác động">{f.estimated_impact}</DetailRow>
              <DetailRow label="Giá trị tác động">
                {f.impact_amount !== null ? <>{fmtVnd(f.impact_amount)} <StatusBadge map={basis} value={f.impact_basis} /></> : "—"}
              </DetailRow>
              <DetailRow label="Ngày ghi nhận">{fmtDate(f.created_at)}</DetailRow>
            </dl>
            {f.description && <p className="mt-3 whitespace-pre-line text-sm">{f.description}</p>}
          </CardContent>
        </Card>

        <div className="grid content-start gap-4 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Bằng chứng hỗ trợ</CardTitle>
                <CardDescription>{activeEvidence.length} bằng chứng · {verified} đã xác minh</CardDescription>
              </div>
              {canWrite && (
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/${slug}/evidence/new?finding=${f.id}`}><Plus /> Thêm bằng chứng mới</Link>
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid gap-2">
              {evidence.length === 0 && <p className="text-sm text-muted-foreground">Chưa có. Liên kết bằng chứng có sẵn qua nút “Sửa”, hoặc thêm bằng chứng mới.</p>}
              {evidence.map((e) => (
                <div key={e.id} className={cn("rounded-md border p-2 text-sm", e.archived_at && "opacity-60")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <CodeLink href={`/${slug}/evidence/${e.id}`} code={e.code} />
                    <span className="min-w-0 flex-1">{e.title}</span>
                    <StatusBadge map={verification} value={e.verification_status} />
                    <StatusBadge map={basis} value={e.basis} />
                    {e.archived_at && <Badge>Đã lưu trữ</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{e.source_description} · {fmtDate(e.collected_at)}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Khuyến nghị & quyết định</CardTitle>
                <CardDescription>Finding → Recommendation → Decision</CardDescription>
              </div>
              {canWrite && (
                <Button size="sm" asChild>
                  <Link href={`/${slug}/recommendations/new?finding=${f.id}`}><Plus /> Đề xuất khuyến nghị</Link>
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid gap-2">
              {(recs.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Chưa có khuyến nghị.</p>}
              {(recs.data ?? []).map(({ recommendation: r }) =>
                r ? (
                  <div key={r.id} className="rounded-md border p-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <CodeLink href={`/${slug}/recommendations/${r.id}`} code={r.code} />
                      <span className="min-w-0 flex-1">{r.title}</span>
                      <Badge>Ưu tiên {r.priority}</Badge>
                      <StatusBadge map={recommendationStatus} value={r.status} />
                    </div>
                    {r.decision_recommendations.map(({ decision: d }) =>
                      d ? (
                        <p key={d.id} className="mt-1.5 border-l-2 pl-3 text-xs">
                          <CodeLink href={`/${slug}/decisions/${d.id}`} code={d.code} /> {d.title} <StatusBadge map={decisionStatus} value={d.status} />
                        </p>
                      ) : null,
                    )}
                  </div>
                ) : null,
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Nguồn lực bị ảnh hưởng</CardTitle></CardHeader>
            <CardContent className="grid gap-1.5">
              {(rs.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Chưa liên kết.</p>}
              {(rs.data ?? []).map(({ resource: r }) =>
                r ? <p key={r.id} className="text-sm"><CodeLink href={`/${slug}/resources/${r.id}`} code={r.code} /> {r.name}</p> : null,
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
