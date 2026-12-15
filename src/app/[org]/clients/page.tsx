import type { Metadata } from "next";
import Link from "next/link";
import { Handshake } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMyOrganizations, getOrgContext } from "@/lib/org";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { clientStatus } from "@/lib/labels";
import { requireConsultancy } from "@/features/consulting/data";

export const metadata: Metadata = { title: "Khách hàng" };

export default async function ClientsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  requireConsultancy(ctx);
  const supabase = await createClient();
  const [{ data: rows, error }, { data: projects }, myOrgs] = await Promise.all([
    supabase.from("clients").select("*").eq("organization_id", ctx.org.id).is("archived_at", null).order("status").order("name"),
    supabase.from("projects").select("client_id, status").eq("consultancy_org_id", ctx.org.id),
    getMyOrganizations(),
  ]);
  if (error) throw error;
  const slugOf = new Map(myOrgs.map((o) => [o.id, o.slug]));

  return (
    <>
      <PageHeader
        title="Khách hàng"
        en="Clients"
        description="Mỗi khách hàng có không gian làm việc riêng, tách biệt hoàn toàn với khách hàng khác. Tư vấn viên chỉ vào được khi đang tham gia dự án."
      />
      {!rows?.length ? (
        <EmptyState icon={Handshake} title="Chưa có khách hàng" description="Khách hàng được tạo khi chuyển đổi một khách hàng tiềm năng đã ký." action={<Link className="text-sm text-primary hover:underline" href={`/${slug}/leads`}>Đến Khách hàng tiềm năng</Link>} />
      ) : (
        <Card className="px-0">
          <Table>
            <THead><TR><TH>Khách hàng</TH><TH>Liên hệ</TH><TH>Trạng thái</TH><TH className="text-right">Dự án mở / tổng</TH><TH>Không gian khách hàng</TH></TR></THead>
            <TBody>
              {rows.map((c) => {
                const ps = (projects ?? []).filter((p) => p.client_id === c.id);
                const open = ps.filter((p) => p.status === "active" || p.status === "on_hold").length;
                const cs = c.client_org_id ? slugOf.get(c.client_org_id) : undefined;
                return (
                  <TR key={c.id}>
                    <TD className="min-w-56"><Link href={`/${slug}/clients/${c.id}`} className="font-medium hover:underline">{c.name}</Link><p className="text-xs text-muted-foreground">{c.code}{c.industry ? ` · ${c.industry}` : ""}</p></TD>
                    <TD className="text-xs">{c.contact_name ?? "—"}<span className="block text-muted-foreground">{c.email ?? c.phone ?? ""}</span></TD>
                    <TD><StatusBadge map={clientStatus} value={c.status} /></TD>
                    <TD className="text-right tabular-nums">{open} / {ps.length}</TD>
                    <TD className="text-xs">{cs ? <Link className="text-primary hover:underline" href={`/${cs}/overview`}>Mở không gian</Link> : <span className="text-muted-foreground">Không có quyền truy cập</span>}</TD>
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
