import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineAction } from "@/components/forms";
import { auditStepStatus, meetingKind } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { getProject } from "@/features/consulting/data";
import { AuditStepDialog, MeetingDialog } from "@/features/consulting/forms";
import { meetingToEvidence } from "@/features/consulting/actions";
import { Progress } from "@/features/consulting/ui";

export const metadata: Metadata = { title: "Kiểm toán thông tin" };

export default async function ProjectAudit({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const p = await getProject(ctx.org.id, id);
  if (!p.package?.includes_audit) notFound();
  const supabase = await createClient();
  const [{ data: steps }, { data: meetings }, { data: evidence }, { count: docs }] = await Promise.all([
    supabase.from("audit_steps").select("*").eq("project_id", id).order("step_no"),
    supabase.from("meetings").select("*").eq("project_id", id).order("held_on", { ascending: false }),
    supabase.from("evidence").select("id, code, meeting_id").eq("organization_id", ctx.org.id).not("meeting_id", "is", null),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("organization_id", ctx.org.id).eq("project_id", id),
  ]);
  const evOf = new Map((evidence ?? []).map((e) => [e.meeting_id, e]));
  const stepOpts = (steps ?? []).map((s) => ({ value: String(s.step_no), label: `${s.step_no}. ${s.name}` }));
  const done = (steps ?? []).filter((s) => s.status === "done" || s.status === "skipped").length;
  const open = p.status !== "closed";

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Quy trình kiểm toán 10 bước</CardTitle>
          <p className="text-xs text-muted-foreground">Kiểm toán thực tế, không áp đặt trạng thái lý tưởng. Không yêu cầu khách hàng số hóa giấy tờ hay dùng phần mềm mới trước khi hiểu nhu cầu thật.</p>
        </CardHeader>
        <CardContent>
          <Progress value={done} total={(steps ?? []).length} label="Bước đã xong" />
          <ol className="mt-4 grid gap-2">
            {(steps ?? []).map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-2 rounded-md border p-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{s.step_no}. {s.name}</p>
                  {s.notes && <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">{s.notes}</p>}
                  {s.step_no === 4 && <p className="mt-0.5 text-xs"><Link className="text-primary hover:underline" href={`/${slug}/projects/${id}/records`}>Tài sản số đã kiểm kê: {docs ?? 0} tài liệu</Link></p>}
                  {s.step_no === 8 && <p className="mt-0.5 text-xs"><Link className="text-primary hover:underline" href={`/${slug}/projects/${id}/reports`}>Đến Báo cáo chẩn đoán</Link></p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <StatusBadge map={auditStepStatus} value={s.status} />
                  {open && <AuditStepDialog orgId={ctx.org.id} row={s} />}
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle>Biên bản làm việc</CardTitle>
          {open && <MeetingDialog orgId={ctx.org.id} projectId={id} steps={stepOpts} />}
        </CardHeader>
        <CardContent>
          {!meetings?.length ? (
            <p className="text-sm text-muted-foreground">Chưa có biên bản. Ghi lại phỏng vấn, hội thảo, quan sát tại chỗ.</p>
          ) : (
            <ul className="grid gap-3">
              {meetings.map((m) => {
                const ev = evOf.get(m.id);
                return (
                  <li key={m.id} className="rounded-md border p-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium">{m.title}</p>
                        <p className="text-xs text-muted-foreground">{m.code} · {meetingKind[m.kind]?.vi} · {fmtDate(m.held_on)}{m.audit_step_no ? ` · Bước ${m.audit_step_no}` : ""}</p>
                        {m.participants && <p className="text-xs text-muted-foreground">Tham gia: {m.participants}</p>}
                      </div>
                      {open && <MeetingDialog orgId={ctx.org.id} projectId={id} row={m} steps={stepOpts} />}
                    </div>
                    {m.notes && <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-xs">{m.notes}</p>}
                    <div className="mt-2">
                      {ev ? (
                        <Link href={`/${slug}/evidence/${ev.id}`}><Badge tone="green" className="font-mono">Bằng chứng {ev.code}</Badge></Link>
                      ) : open ? (
                        <InlineAction action={meetingToEvidence} fields={{ organization_id: ctx.org.id, id: m.id }}>Ghi nhận thành bằng chứng</InlineAction>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
