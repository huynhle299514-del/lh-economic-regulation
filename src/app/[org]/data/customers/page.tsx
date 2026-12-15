import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Money, Pct } from "@/components/economic";
import { segments } from "@/lib/labels";
import { CustomerDialog } from "@/features/economic/forms";
import { RowActions } from "@/features/economic/row-actions";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Khách hàng" };

export default async function CustomersPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ archived?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase.from("customers").select("*, resource:resources!customers_organization_id_resource_id_fkey(id, code)").eq("organization_id", ctx.org.id).order("name");
  q = sp.archived === "1" ? q.not("archived_at", "is", null) : q.is("archived_at", null);
  const [{ data: rows }, { data: recv }, { data: conc }, resources] = await Promise.all([
    q,
    supabase.rpc("receivables", { p_org: ctx.org.id }),
    supabase.rpc("concentration", { p_org: ctx.org.id, p_days: 180 }),
    resourceOptions(supabase, ctx.org.id),
  ]);
  const r = new Map((recv ?? []).map((x) => [x.customer_id, x]));
  const c = new Map((conc ?? []).filter((x) => x.kind === "customer").map((x) => [x.party_id, x]));

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Doanh thu tính trên giao dịch thực tế 180 ngày gần nhất ·{" "}
          <Link className="underline" href={`/${slug}/data/customers${sp.archived === "1" ? "" : "?archived=1"}`}>{sp.archived === "1" ? "Xem đang dùng" : "Xem đã lưu trữ"}</Link>
        </p>
        {ctx.canWrite && <CustomerDialog orgId={ctx.org.id} resources={resources} />}
      </div>
      {!rows?.length ? (
        <EmptyState icon={Users} title="Chưa có khách hàng" description="Thêm khách hàng để ghi đơn bán hàng, theo dõi công nợ và mức độ tập trung doanh thu." />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Mã</TH><TH>Khách hàng</TH><TH>Phân loại</TH><TH className="text-right">Thời hạn</TH><TH className="text-right">Doanh thu 180 ngày</TH><TH className="text-right">Tỷ trọng</TH><TH className="text-right">Còn phải thu</TH><TH className="text-right">Quá hạn</TH><TH>Nguồn lực</TH><TH /></TR>
            </THead>
            <TBody>
              {rows.map((k) => {
                const rr = r.get(k.id);
                const cc = c.get(k.id);
                const overdue = rr ? Number(rr.overdue_1_30) + Number(rr.overdue_31_60) + Number(rr.overdue_61_90) + Number(rr.overdue_90_plus) : 0;
                const overLimit = rr && k.credit_limit !== null && Number(rr.outstanding) > Number(k.credit_limit);
                return (
                  <TR key={k.id}>
                    <TD className="font-mono text-xs">{k.code}</TD>
                    <TD className="min-w-48 font-medium">{k.name}{overLimit && <Badge tone="red" className="ml-2">Vượt hạn mức</Badge>}</TD>
                    <TD><StatusBadge map={segments} value={k.segment} /></TD>
                    <TD className="text-right tabular-nums">{k.credit_terms_days} ngày</TD>
                    <TD className="text-right"><Money value={cc?.amount ?? null} /></TD>
                    <TD className="text-right">{cc ? <Pct value={Number(cc.share) * 100} /> : "—"}</TD>
                    <TD className="text-right"><Money value={rr?.outstanding ?? null} /></TD>
                    <TD className="text-right">{overdue > 0 ? <span className="text-destructive"><Money value={overdue} /></span> : "—"}</TD>
                    <TD>{k.resource ? <CodeLink href={`/${slug}/resources/${k.resource.id}`} code={k.resource.code} /> : <span className="text-xs text-muted-foreground">—</span>}</TD>
                    <TD className="whitespace-nowrap text-right">
                      {ctx.canWrite && <CustomerDialog orgId={ctx.org.id} row={k} resources={resources} />}
                      <RowActions orgId={ctx.org.id} table="customers" id={k.id} name={k.name} archived={!!k.archived_at} canWrite={ctx.canWrite} canGovern={ctx.canGovern} />
                    </TD>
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
