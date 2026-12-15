import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMyOrganizations, getOrgContext } from "@/lib/org";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auditStepStatus, projectStatus } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PROJECT_SELECT, requireConsultancy } from "@/features/consulting/data";
import { Progress } from "@/features/consulting/ui";

export const metadata: Metadata = { title: "Không gian kiểm toán" };

export default async function AuditsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  requireConsultancy(ctx);
  const supabase = await createClient();
  const [{ data: projects, error }, myOrgs] = await Promise.all([
    supabase.from("projects").select(PROJECT_SELECT).eq("consultancy_org_id", ctx.org.id).order("status").order("start_date", { ascending: false }),
    getMyOrganizations(),
  ]);
  if (error) throw error;
  const audits = (projects ?? []).filter((p) => p.package?.includes_audit);
  const ids = audits.map((p) => p.id);
  const { data: steps } = ids.length
    ? await supabase.from("audit_steps").select("project_id, step_no, name, status").in("project_id", ids).order("step_no")
    : { data: [] };
  const slugOf = new Map(myOrgs.map((o) => [o.id, o.slug]));

  return (
    <>
      <PageHeader
        title="Không gian kiểm toán"
        en="Audit Workspace"
        description="Kiểm toán Thông tin Doanh nghiệp (1–2 tuần): 10 bước từ tiếp nhận đến bàn giao. Kiểm toán thực tế, không áp đặt trạng thái lý tưởng; làm việc với công cụ khách hàng đang dùng."
      />
      {!audits.length ? (
        <EmptyState icon={ClipboardCheck} title="Chưa có cuộc kiểm toán" description="Tạo dự án theo gói có quy trình kiểm toán 10 bước (mặc định: Kiểm toán Thông tin Doanh nghiệp)." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {audits.map((p) => {
            const ss = (steps ?? []).filter((s) => s.project_id === p.id);
            const cs = slugOf.get(p.organization_id);
            const done = ss.filter((s) => s.status === "done" || s.status === "skipped").length;
            return (
              <Card key={p.id}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {cs && p.status !== "closed" ? <Link className="hover:underline" href={`/${cs}/projects/${p.id}/audit`}>{p.client?.name}</Link> : p.client?.name}
                    <StatusBadge map={projectStatus} value={p.status} />
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">{p.code} · {p.name} · {fmtDate(p.start_date)} – {fmtDate(p.end_date)}</p>
                </CardHeader>
                <CardContent>
                  {ss.length ? (
                    <>
                      <Progress value={done} total={ss.length} label="Bước đã xong" />
                      <ol className="mt-3 grid gap-1 text-xs">
                        {ss.map((s) => (
                          <li key={s.step_no} className={cn("flex items-center justify-between gap-2", s.status === "done" && "text-muted-foreground")}>
                            <span>{s.step_no}. {s.name}</span>
                            <StatusBadge map={auditStepStatus} value={s.status} />
                          </li>
                        ))}
                      </ol>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">{p.status === "closed" ? "Đã bàn giao; chi tiết nằm trong không gian khách hàng." : "Bạn không tham gia dự án này."}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
