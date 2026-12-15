import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { PROJECT_STAGES, projectStage, taskStatus } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getProject, profileNames, todayVN } from "@/features/consulting/data";
import { TaskDialog } from "@/features/consulting/forms";
import { deleteTask, setTaskStatus } from "@/features/consulting/actions";
import { Trash2 } from "lucide-react";

export const metadata: Metadata = { title: "Nhiệm vụ dự án" };

const NEXT: Record<string, { to: string; label: string } | undefined> = {
  todo: { to: "in_progress", label: "Bắt đầu" },
  in_progress: { to: "done", label: "Xong" },
  blocked: { to: "in_progress", label: "Gỡ chặn" },
};

export default async function ProjectTasks({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const p = await getProject(ctx.org.id, id);
  const supabase = await createClient();
  const [{ data: tasks, error }, { data: team }, opts, { data: fs }, { data: rs }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*, employee:employees!tasks_organization_id_assignee_employee_id_fkey(full_name), finding:findings!tasks_organization_id_finding_id_fkey(code), recommendation:recommendations!tasks_organization_id_recommendation_id_fkey(code)")
      .eq("project_id", id)
      .order("status")
      .order("due_date", { nullsFirst: false }),
    supabase.from("project_members").select("user_id").eq("project_id", id).is("removed_at", null),
    loadOptions(supabase, ctx.org.id),
    supabase.from("findings").select("id, code, title").eq("organization_id", ctx.org.id).is("archived_at", null).order("code"),
    supabase.from("recommendations").select("id, code, title").eq("organization_id", ctx.org.id).is("archived_at", null).order("code"),
  ]);
  if (error) throw error;
  const names = await profileNames(supabase, [...(team ?? []).map((t) => t.user_id), ...(tasks ?? []).map((t) => t.assignee_user_id)]);
  const people = (team ?? []).map((t) => ({ value: t.user_id, label: names.get(t.user_id) ?? "—" }));
  const findings = (fs ?? []).map((f) => ({ value: f.id, label: `${f.code} · ${f.title}` }));
  const recs = (rs ?? []).map((r) => ({ value: r.id, label: `${r.code} · ${r.title}` }));
  const open = p.status !== "closed";
  const today = todayVN();
  const dialog = { orgId: ctx.org.id, projectId: id, people, employees: opts.employees, findings, recommendations: recs };

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Nhiệm vụ theo giai đoạn. Nhiệm vụ đánh dấu &ldquo;nội bộ&rdquo; không hiện với khách hàng.</p>
        {open && <TaskDialog {...dialog} defaultStage={p.stage} />}
      </div>
      {PROJECT_STAGES.map((stage) => {
        const rows = (tasks ?? []).filter((t) => t.stage === stage);
        if (!rows.length) return null;
        return (
          <Card key={stage}>
            <CardHeader><CardTitle>{projectStage[stage].vi} <span className="text-sm font-normal text-muted-foreground">{projectStage[stage].en} · {rows.filter((t) => t.status === "done").length}/{rows.length}</span></CardTitle></CardHeader>
            <CardContent className="px-0">
              <Table>
                <THead><TR><TH>Nhiệm vụ</TH><TH>Trạng thái</TH><TH>Phụ trách</TH><TH>Hạn</TH><TH /></TR></THead>
                <TBody>
                  {rows.map((t) => (
                    <TR key={t.id}>
                      <TD className="min-w-56">
                        <span className={cn("font-medium", t.status === "done" && "text-muted-foreground line-through")}>{t.title}</span>
                        <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                          {t.code} · Ưu tiên {t.priority}
                          {t.finding && <Badge className="font-mono">{t.finding.code}</Badge>}
                          {t.recommendation && <Badge className="font-mono">{t.recommendation.code}</Badge>}
                          {!t.visible_to_client && <Badge tone="violet">Nội bộ</Badge>}
                        </p>
                      </TD>
                      <TD><StatusBadge map={taskStatus} value={t.status} /></TD>
                      <TD className="text-xs">{t.assignee_user_id ? names.get(t.assignee_user_id) : t.employee?.full_name ?? "—"}</TD>
                      <TD className={cn("text-xs", t.due_date && t.due_date < today && t.status !== "done" && "text-warn")}>{fmtDate(t.due_date)}</TD>
                      <TD className="whitespace-nowrap text-right">
                        {open && NEXT[t.status] && (
                          <InlineAction action={setTaskStatus} fields={{ organization_id: ctx.org.id, id: t.id, status: NEXT[t.status]!.to }} variant="ghost">
                            {NEXT[t.status]!.label}
                          </InlineAction>
                        )}
                        {open && <TaskDialog {...dialog} row={t} />}
                        {open && (
                          <ConfirmAction action={deleteTask} fields={{ organization_id: ctx.org.id, id: t.id }} destructive title="Xóa nhiệm vụ này?" confirmLabel="Xóa"
                            trigger={<Button variant="ghost" size="icon" aria-label={`Xóa ${t.title}`}><Trash2 /></Button>} />
                        )}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>
        );
      })}
      {!tasks?.length && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Chưa có nhiệm vụ.</p>}
    </div>
  );
}
