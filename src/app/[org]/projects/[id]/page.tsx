import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { DetailRow, StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineAction } from "@/components/forms";
import { Money } from "@/components/economic";
import { projectStatus, roles } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { getProject, lhPeople, profileNames } from "@/features/consulting/data";
import { AssignConsultantDialog, HandoverDialog, ProjectEditDialog, StageSelect } from "@/features/consulting/forms";
import { removeConsultant, setDiagnosticEdit, setProjectStage } from "@/features/consulting/actions";
import { Progress } from "@/features/consulting/ui";

export const metadata: Metadata = { title: "Dự án tư vấn" };

export default async function ProjectOverview({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const p = await getProject(ctx.org.id, id);
  const supabase = await createClient();
  const count = (t: "findings" | "evidence" | "recommendations" | "decisions" | "documents") =>
    supabase.from(t).select("id", { count: "exact", head: true }).eq("organization_id", ctx.org.id).eq("project_id", id);
  const [{ data: team }, people, { data: clientMembers }, { data: tasks }, { data: dels }, f, e, r, d, { data: reports }] = await Promise.all([
    supabase.from("project_members").select("user_id, project_role, added_at").eq("project_id", id).is("removed_at", null),
    lhPeople(supabase, p.consultancy_org_id),
    supabase.from("memberships").select("user_id, role, can_edit_diagnostics").eq("organization_id", ctx.org.id).in("role", ["owner", "admin", "editor", "viewer"]).is("revoked_at", null),
    supabase.from("tasks").select("status").eq("project_id", id),
    supabase.from("project_deliverables").select("status").eq("project_id", id),
    count("findings"),
    count("evidence"),
    count("recommendations"),
    count("decisions"),
    supabase.from("reports").select("status").eq("project_id", id),
  ]);
  const names = await profileNames(supabase, [...(team ?? []).map((t) => t.user_id), ...(clientMembers ?? []).map((m) => m.user_id)]);
  const isLead = (team ?? []).some((t) => t.user_id === ctx.user.id && t.project_role === "lead");
  const onTeam = new Set((team ?? []).map((t) => t.user_id));
  const addable = people.filter((x) => !onTeam.has(x.value));
  const doneTasks = (tasks ?? []).filter((t) => t.status === "done").length;
  const doneDel = (dels ?? []).filter((x) => x.status === "accepted" || x.status === "waived").length;
  const openDel = (dels ?? []).length - doneDel;
  const open = p.status !== "closed";

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between gap-2">
          <CardTitle>Thông tin dự án</CardTitle>
          {open && (
            <div className="flex flex-wrap gap-2">
              <StageSelect orgId={ctx.org.id} projectId={id} stage={p.stage} action={setProjectStage} />
              <ProjectEditDialog orgId={ctx.org.id} row={p} />
            </div>
          )}
        </CardHeader>
        <CardContent>
          <dl>
            <DetailRow label="Khách hàng">{p.client?.name}</DetailRow>
            <DetailRow label="Gói dịch vụ">{p.package?.code} · {p.package?.name}</DetailRow>
            <DetailRow label="Trạng thái"><StatusBadge map={projectStatus} value={p.status} /></DetailRow>
            <DetailRow label="Phạm vi"><span className="whitespace-pre-line">{p.scope}</span></DetailRow>
            <DetailRow label="Mục tiêu"><span className="whitespace-pre-line">{p.objectives}</span></DetailRow>
            <DetailRow label="Thời gian">{fmtDate(p.start_date)} – {fmtDate(p.end_date)}</DetailRow>
            <DetailRow label="Ngân sách"><Money value={p.budget} /></DetailRow>
            {p.handover_note && <DetailRow label="Nội dung bàn giao">{p.handover_note}</DetailRow>}
          </dl>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Progress value={doneTasks} total={(tasks ?? []).length} label="Nhiệm vụ xong" />
            <Progress value={doneDel} total={(dels ?? []).length} label="Sản phẩm đã nghiệm thu / miễn trừ" />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              ["Phát hiện", f.count],
              ["Bằng chứng", e.count],
              ["Khuyến nghị", r.count],
              ["Quyết định", d.count],
              ["Báo cáo phát hành", (reports ?? []).filter((x) => x.status === "published").length],
            ].map(([label, n]) => (
              <div key={label as string} role="group" aria-label={label as string} className="rounded-md border p-2">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{n ?? 0}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="grid content-start gap-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>Đội dự án LH</CardTitle>
            {open && addable.length > 0 && <AssignConsultantDialog projectId={id} people={addable} />}
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 text-sm">
              {(team ?? []).map((t) => (
                <li key={t.user_id} className="flex items-center justify-between gap-2">
                  <span>
                    {names.get(t.user_id)} {t.project_role === "lead" && <Badge tone="navy">Trưởng dự án</Badge>}
                  </span>
                  {open && isLead && t.project_role !== "lead" && (
                    <InlineAction action={removeConsultant} fields={{ id, user_id: t.user_id }} variant="ghost" title="Gỡ khỏi dự án và thu hồi quyền">
                      Gỡ
                    </InlineAction>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Quyền tư vấn viên trong không gian khách hàng có thời hạn và bị thu hồi khi bàn giao. Mọi trang tư vấn viên mở đều được ghi nhật ký cho khách hàng xem.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Người dùng phía khách hàng</CardTitle></CardHeader>
          <CardContent>
            {!clientMembers?.length ? (
              <p className="text-sm text-muted-foreground">Chủ doanh nghiệp chưa tham gia. Mời từ trang Khách hàng trong không gian LH.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {clientMembers.map((m) => (
                  <li key={m.user_id} className="flex items-center justify-between gap-2">
                    <span>
                      {names.get(m.user_id)} <span className="text-xs text-muted-foreground">· {roles[m.role]?.vi}</span>
                      <span className="block text-xs text-muted-foreground">{m.role === "viewer" ? "Chỉ xem" : m.can_edit_diagnostics ? "Được sửa hồ sơ chẩn đoán" : "Chỉ xem hồ sơ chẩn đoán"}</span>
                    </span>
                    {m.role !== "viewer" && (
                      <InlineAction action={setDiagnosticEdit} fields={{ organization_id: ctx.org.id, user_id: m.user_id, allow: m.can_edit_diagnostics ? "0" : "1" }} variant="ghost">
                        {m.can_edit_diagnostics ? "Chuyển về chỉ xem" : "Cho phép sửa"}
                      </InlineAction>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {open && (
          <Card className="border-emerald-200">
            <CardHeader><CardTitle>Bàn giao</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <p className="text-muted-foreground">
                Bàn giao đóng dự án và thu hồi quyền của mọi tư vấn viên trong một bước. Điều kiện: mọi sản phẩm đã được khách hàng nghiệm thu hoặc miễn trừ có lý do.
              </p>
              {openDel > 0 ? (
                <p className="text-warn">Còn {openDel} sản phẩm chưa nghiệm thu.</p>
              ) : (
                <p className="text-emerald-800">Đủ điều kiện bàn giao.</p>
              )}
              {(tasks ?? []).length - doneTasks > 0 && <p className="text-xs text-muted-foreground">Lưu ý: còn {(tasks ?? []).length - doneTasks} nhiệm vụ chưa xong.</p>}
              {isLead || ctx.role === "consultant" ? <div><HandoverDialog projectId={id} openDeliverables={openDel} /></div> : null}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
