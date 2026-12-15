import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyOrganizations, getOrgContext } from "@/lib/org";
import { DetailRow, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Money } from "@/components/economic";
import { clientStatus, projectStatus } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { PROJECT_SELECT, packageOptions, requireConsultancy } from "@/features/consulting/data";
import { ClientDialog, InviteOwnerDialog, NewProjectDialog } from "@/features/consulting/forms";
import { StageStepper } from "@/features/consulting/ui";

export const metadata: Metadata = { title: "Khách hàng" };

export default async function ClientDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  requireConsultancy(ctx);
  const supabase = await createClient();
  const { data: c } = await supabase.from("clients").select("*").eq("organization_id", ctx.org.id).eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: projects }, packages, myOrgs, { data: lead }] = await Promise.all([
    supabase.from("projects").select(PROJECT_SELECT).eq("client_id", c.id).order("start_date", { ascending: false }),
    packageOptions(supabase, ctx.org.id),
    getMyOrganizations(),
    supabase.from("leads").select("code, source").eq("client_id", c.id).maybeSingle(),
  ]);
  const clientSlug = myOrgs.find((o) => o.id === c.client_org_id)?.slug;
  const { count: owners } = clientSlug
    ? await supabase.from("memberships").select("id", { count: "exact", head: true }).eq("organization_id", c.client_org_id!).eq("role", "owner").is("revoked_at", null)
    : { count: null };

  return (
    <>
      <PageHeader
        title={c.name}
        en={c.code}
        description={<>Khách hàng của LH Services {lead ? `· từ khách hàng tiềm năng ${lead.code}` : ""}</>}
        actions={
          <>
            {ctx.canGovern && <ClientDialog orgId={ctx.org.id} row={c} />}
            {ctx.canGovern && clientSlug && owners === 0 && <InviteOwnerDialog clientId={c.id} />}
            {ctx.canGovern && c.client_org_id && <NewProjectDialog orgId={ctx.org.id} clients={[{ value: c.id, label: c.name }]} packages={packages} defaultClient={c.id} />}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Thông tin</CardTitle></CardHeader>
          <CardContent>
            <dl>
              <DetailRow label="Trạng thái"><StatusBadge map={clientStatus} value={c.status} /></DetailRow>
              <DetailRow label="Người liên hệ">{c.contact_name}</DetailRow>
              <DetailRow label="Điện thoại">{c.phone}</DetailRow>
              <DetailRow label="Email">{c.email}</DetailRow>
              <DetailRow label="Ngành">{c.industry}</DetailRow>
              <DetailRow label="Không gian khách hàng">
                {clientSlug ? <Link className="text-primary hover:underline" href={`/${clientSlug}/overview`}>Mở không gian</Link> : "Không có quyền truy cập (ngoài thời gian dự án)"}
              </DetailRow>
              {clientSlug && <DetailRow label="Chủ sở hữu">{owners ? "Đã tham gia" : "Chưa có — hãy mời chủ doanh nghiệp"}</DetailRow>}
              <DetailRow label="Ghi chú">{c.notes}</DetailRow>
            </dl>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Dự án</CardTitle></CardHeader>
          <CardContent className="px-0">
            {!projects?.length ? (
              <p className="px-4 pb-4 text-sm text-muted-foreground">Chưa có dự án. Tạo dự án theo một gói dịch vụ.</p>
            ) : (
              <Table>
                <THead><TR><TH>Dự án</TH><TH>Giai đoạn</TH><TH>Thời gian</TH><TH className="text-right">Ngân sách</TH></TR></THead>
                <TBody>
                  {projects.map((p) => (
                    <TR key={p.id}>
                      <TD className="min-w-48">
                        {clientSlug && p.status !== "closed" ? <Link className="font-medium hover:underline" href={`/${clientSlug}/projects/${p.id}`}>{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">{p.code} · {p.package?.code} <StatusBadge map={projectStatus} value={p.status} /></p>
                      </TD>
                      <TD><StageStepper stage={p.stage} compact /></TD>
                      <TD className="text-xs">{fmtDate(p.start_date)} – {fmtDate(p.end_date)}</TD>
                      <TD className="text-right"><Money value={p.budget} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
