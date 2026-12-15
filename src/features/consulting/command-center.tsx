import Link from "next/link";
import { Briefcase } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMyOrganizations, type OrgContext } from "@/lib/org";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { fmtMillions } from "@/components/economic";
import { LEAD_PIPELINE, leadStage, projectStatus } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PROJECT_SELECT, todayVN } from "./data";
import { Progress, StageStepper } from "./ui";

function Tile({ label, value, hint, href, tone }: { label: string; value: number | string; hint?: string; href?: string; tone?: "warn" }) {
  const body = (
    <Card role="group" aria-label={label} className="h-full p-4 transition-colors hover:bg-muted/40">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", tone === "warn" && value ? "text-warn" : undefined)}>{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** LH Command Center: the consultancy's own overview, computed from stored records. */
export async function CommandCenter({ ctx }: { ctx: OrgContext }) {
  const supabase = await createClient();
  const slug = ctx.org.slug;
  const today = todayVN();
  const [{ data: leads }, { count: activeClients }, { data: projects }, myOrgs] = await Promise.all([
    supabase
      .from("leads")
      .select("id, code, company_name, stage, estimated_value, next_action, next_action_date")
      .eq("organization_id", ctx.org.id)
      .is("client_id", null)
      .in("stage", [...LEAD_PIPELINE])
      .is("archived_at", null),
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("organization_id", ctx.org.id).eq("status", "active"),
    supabase.from("projects").select(PROJECT_SELECT).eq("consultancy_org_id", ctx.org.id).order("end_date"),
    getMyOrganizations(),
  ]);
  const slugOf = new Map(myOrgs.map((o) => [o.id, o.slug]));
  const open = (projects ?? []).filter((p) => p.status === "active" || p.status === "on_hold");
  const ids = open.map((p) => p.id);
  const [{ data: deliverables }, { data: tasks }] = await Promise.all([
    ids.length ? supabase.from("project_deliverables").select("project_id, status").in("project_id", ids) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("tasks").select("project_id, status, due_date").in("project_id", ids).neq("status", "done") : Promise.resolve({ data: [] }),
  ]);
  const del = deliverables ?? [];
  const awaiting = del.filter((d) => d.status === "submitted").length;
  const overdue = (tasks ?? []).filter((t) => t.due_date && t.due_date < today).length;
  const audits = open.filter((p) => p.package?.includes_audit).length;
  const pipelineValue = (leads ?? []).reduce((s, l) => s + Number(l.estimated_value ?? 0), 0);
  const nextActions = (leads ?? [])
    .filter((l) => l.next_action_date)
    .sort((a, b) => (a.next_action_date! < b.next_action_date! ? -1 : 1))
    .slice(0, 6);

  return (
    <>
      <PageHeader
        title="Trung tâm điều hành LH"
        en="LH Command Center"
        description="Khách hàng tiềm năng, khách hàng và dự án tư vấn của LH Services. Số liệu dự án chỉ hiện với dự án bạn đang tham gia; dự án đã bàn giao chỉ còn thông tin chung."
      />
      <section aria-label="Tình hình tư vấn" className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="Khách hàng tiềm năng" value={leads?.length ?? 0} href={`/${slug}/leads`} hint={pipelineValue ? `Ước tính ${fmtMillions(pipelineValue)} (chưa ký)` : "Đang theo đuổi"} />
        <Tile label="Khách hàng đang phục vụ" value={activeClients ?? 0} href={`/${slug}/clients`} />
        <Tile label="Dự án đang thực hiện" value={open.length} href={`/${slug}/projects`} />
        <Tile label="Kiểm toán đang chạy" value={audits} href={`/${slug}/audits`} hint="Gói có quy trình 10 bước" />
        <Tile label="Chờ khách nghiệm thu" value={awaiting} tone="warn" hint="Sản phẩm đã gửi" />
        <Tile label="Nhiệm vụ quá hạn" value={overdue} tone="warn" hint="Trong dự án bạn tham gia" />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Dự án đang thực hiện</CardTitle></CardHeader>
          <CardContent className="px-0">
            {open.length === 0 ? (
              <div className="px-4 pb-4"><EmptyState icon={Briefcase} title="Chưa có dự án đang thực hiện" description="Chuyển khách hàng tiềm năng thành khách hàng, rồi tạo dự án theo một trong năm gói dịch vụ." /></div>
            ) : (
              <Table>
                <THead><TR><TH>Dự án</TH><TH>Giai đoạn</TH><TH>Sản phẩm</TH><TH>Kết thúc</TH></TR></THead>
                <TBody>
                  {open.map((p) => {
                    const ds = del.filter((d) => d.project_id === p.id);
                    const done = ds.filter((d) => d.status === "accepted" || d.status === "waived").length;
                    const clientSlug = slugOf.get(p.organization_id);
                    return (
                      <TR key={p.id}>
                        <TD className="min-w-56">
                          {clientSlug ? <Link className="font-medium hover:underline" href={`/${clientSlug}/projects/${p.id}`}>{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                          <p className="text-xs text-muted-foreground">{p.code} · {p.client?.name} · {p.package?.code}{p.status === "on_hold" ? " · " : ""}{p.status === "on_hold" && <StatusBadge map={projectStatus} value={p.status} />}</p>
                        </TD>
                        <TD><StageStepper stage={p.stage} compact /></TD>
                        <TD className="min-w-32">{clientSlug ? <Progress value={done} total={ds.length} label="Nghiệm thu" /> : <span className="text-xs text-muted-foreground">Không tham gia</span>}</TD>
                        <TD className={cn("text-xs", p.end_date && p.end_date < today && "text-warn")}>{fmtDate(p.end_date)}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><CardTitle>Phễu khách hàng tiềm năng</CardTitle></CardHeader>
            <CardContent className="grid gap-2">
              {LEAD_PIPELINE.map((s) => {
                const n = (leads ?? []).filter((l) => l.stage === s).length;
                return (
                  <Link key={s} href={`/${slug}/leads?stage=${s}`} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-muted">
                    <StatusBadge map={leadStage} value={s} />
                    <span className="tabular-nums">{n}</span>
                  </Link>
                );
              })}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Việc tiếp theo với khách hàng tiềm năng</CardTitle></CardHeader>
            <CardContent>
              {nextActions.length === 0 ? (
                <p className="text-sm text-muted-foreground">Không có việc hẹn.</p>
              ) : (
                <ul className="grid gap-2 text-sm">
                  {nextActions.map((l) => (
                    <li key={l.id} className="flex justify-between gap-2">
                      <span className="min-w-0">
                        <span className="font-medium">{l.company_name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{l.next_action ?? "—"}</span>
                      </span>
                      <span className={cn("shrink-0 text-xs", l.next_action_date! < today && "text-warn")}>{fmtDate(l.next_action_date)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
