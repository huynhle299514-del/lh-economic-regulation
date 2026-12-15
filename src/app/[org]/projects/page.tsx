import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMyOrganizations, getOrgContext } from "@/lib/org";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Money } from "@/components/economic";
import { projectStatus } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { PROJECT_SELECT, packageOptions, requireConsultantWorkspace } from "@/features/consulting/data";
import { NewProjectDialog } from "@/features/consulting/forms";
import { StageStepper } from "@/features/consulting/ui";

export const metadata: Metadata = { title: "Dự án" };

export default async function ProjectsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ status?: string; handover?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  if (!ctx.isConsultancy) requireConsultantWorkspace(ctx);
  const supabase = await createClient();

  let q = supabase.from("projects").select(PROJECT_SELECT).order("status").order("start_date", { ascending: false });
  q = ctx.isConsultancy ? q.eq("consultancy_org_id", ctx.org.id) : q.eq("organization_id", ctx.org.id);
  if (sp.status && sp.status in projectStatus) q = q.eq("status", sp.status);
  const [{ data: rows, error }, myOrgs, clientOpts, packages] = await Promise.all([
    q,
    getMyOrganizations(),
    ctx.isConsultancy
      ? supabase.from("clients").select("id, name").eq("organization_id", ctx.org.id).not("client_org_id", "is", null).order("name")
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    ctx.isConsultancy ? packageOptions(supabase, ctx.org.id) : Promise.resolve([]),
  ]);
  if (error) throw error;
  const slugOf = new Map(myOrgs.map((o) => [o.id, o.slug]));
  const handedOver = sp.handover ? rows?.find((p) => p.id === sp.handover) : undefined;

  return (
    <>
      <PageHeader
        title={ctx.isConsultancy ? "Dự án" : "Dự án tư vấn"}
        en={ctx.isConsultancy ? "Project portfolio" : "Consulting Projects"}
        description={
          ctx.isConsultancy
            ? "Toàn bộ dự án của LH. Hồ sơ dự án nằm trong không gian khách hàng; chỉ thành viên đội dự án mở được khi dự án đang chạy."
            : "Dự án LH Services đang thực hiện với doanh nghiệp này."
        }
        actions={
          ctx.isConsultancy && ctx.canGovern ? (
            <NewProjectDialog orgId={ctx.org.id} clients={(clientOpts.data ?? []).map((c) => ({ value: c.id, label: c.name }))} packages={packages} />
          ) : undefined
        }
      />
      {handedOver && (
        <div role="status" className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Đã bàn giao {handedOver.code} · {handedOver.name}. Quyền truy cập của tư vấn viên vào không gian khách hàng đã được thu hồi.
        </div>
      )}
      <form className="mb-3 flex items-center gap-2" aria-label="Lọc dự án">
        <Select name="status" defaultValue={sp.status ?? ""} className="w-auto max-w-60" aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {Object.entries(projectStatus).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Button type="submit" variant="secondary" size="sm">Lọc</Button>
      </form>
      {!rows?.length ? (
        <EmptyState icon={Briefcase} title="Chưa có dự án" description="Tạo dự án cho một khách hàng theo một trong năm gói dịch vụ." />
      ) : (
        <Card className="px-0">
          <Table>
            <THead><TR><TH>Dự án</TH><TH>Khách hàng</TH><TH>Giai đoạn</TH><TH>Thời gian</TH><TH className="text-right">Ngân sách</TH></TR></THead>
            <TBody>
              {rows.map((p) => {
                const cs = slugOf.get(p.organization_id);
                const canOpen = cs && p.status !== "closed" && (!ctx.isConsultancy || myOrgs.some((o) => o.id === p.organization_id && o.role === "consultant"));
                return (
                  <TR key={p.id}>
                    <TD className="min-w-56">
                      {canOpen ? <Link className="font-medium hover:underline" href={`/${cs}/projects/${p.id}`}>{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                      <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">{p.code} · {p.package?.code} · {p.package?.name} <StatusBadge map={projectStatus} value={p.status} /></p>
                    </TD>
                    <TD className="text-sm">{ctx.isConsultancy ? <Link className="hover:underline" href={`/${slug}/clients/${p.client?.id}`}>{p.client?.name}</Link> : p.client?.name}</TD>
                    <TD><StageStepper stage={p.stage} compact /></TD>
                    <TD className="text-xs">{fmtDate(p.start_date)} – {fmtDate(p.end_date)}{p.closed_at && <span className="block text-muted-foreground">Bàn giao {fmtDate(p.closed_at)}</span>}</TD>
                    <TD className="text-right"><Money value={p.budget} /></TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
