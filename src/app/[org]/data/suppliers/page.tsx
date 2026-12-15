import type { Metadata } from "next";
import Link from "next/link";
import { Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Money, Pct } from "@/components/economic";
import { SupplierDialog } from "@/features/economic/forms";
import { RowActions } from "@/features/economic/row-actions";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Nhà cung cấp" };

export default async function SuppliersPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ archived?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase.from("suppliers").select("*, resource:resources!suppliers_organization_id_resource_id_fkey(id, code)").eq("organization_id", ctx.org.id).order("name");
  q = sp.archived === "1" ? q.not("archived_at", "is", null) : q.is("archived_at", null);
  const [{ data: rows }, { data: open }, { data: conc }, resources] = await Promise.all([
    q,
    supabase.from("transactions").select("supplier_id, total_amount, due_date")
      .eq("organization_id", ctx.org.id).eq("txn_type", "purchase").eq("status", "confirmed").eq("basis", "actual").is("settled_date", null),
    supabase.rpc("concentration", { p_org: ctx.org.id, p_days: 180 }),
    resourceOptions(supabase, ctx.org.id),
  ]);
  const payable = new Map<string, number>();
  for (const t of open ?? []) payable.set(t.supplier_id!, (payable.get(t.supplier_id!) ?? 0) + Number(t.total_amount));
  const purchased = new Map<string, number>();
  for (const c of (conc ?? []).filter((c) => c.kind === "supplier")) purchased.set(c.party_id, (purchased.get(c.party_id) ?? 0) + Number(c.amount));
  const total = [...purchased.values()].reduce((a, b) => a + b, 0);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Giá trị mua tính trên giao dịch thực tế 180 ngày gần nhất ·{" "}
          <Link className="underline" href={`/${slug}/data/suppliers${sp.archived === "1" ? "" : "?archived=1"}`}>{sp.archived === "1" ? "Xem đang dùng" : "Xem đã lưu trữ"}</Link>
        </p>
        {ctx.canWrite && <SupplierDialog orgId={ctx.org.id} resources={resources} />}
      </div>
      {!rows?.length ? (
        <EmptyState icon={Truck} title="Chưa có nhà cung cấp" description="Thêm nhà cung cấp để ghi phiếu mua hàng và đo mức độ phụ thuộc." />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Mã</TH><TH>Nhà cung cấp</TH><TH>Nhóm hàng</TH><TH className="text-right">Điều khoản</TH><TH className="text-right">Mua 180 ngày</TH><TH className="text-right">Tỷ trọng</TH><TH className="text-right">Còn phải trả</TH><TH>Nguồn lực</TH><TH /></TR>
            </THead>
            <TBody>
              {rows.map((s) => (
                <TR key={s.id}>
                  <TD className="font-mono text-xs">{s.code}</TD>
                  <TD className="min-w-48 font-medium">{s.name}<p className="text-xs font-normal text-muted-foreground">{[s.contact_name, s.phone].filter(Boolean).join(" · ")}</p></TD>
                  <TD className="text-xs">{s.category ?? "—"}</TD>
                  <TD className="text-right tabular-nums">{s.payment_terms_days} ngày</TD>
                  <TD className="text-right"><Money value={purchased.get(s.id) ?? null} /></TD>
                  <TD className="text-right">{total > 0 && purchased.get(s.id) ? <Pct value={((purchased.get(s.id) ?? 0) / total) * 100} /> : "—"}</TD>
                  <TD className="text-right"><Money value={payable.get(s.id) ?? null} /></TD>
                  <TD>{s.resource ? <CodeLink href={`/${slug}/resources/${s.resource.id}`} code={s.resource.code} /> : <span className="text-xs text-muted-foreground">—</span>}</TD>
                  <TD className="whitespace-nowrap text-right">
                    {ctx.canWrite && <SupplierDialog orgId={ctx.org.id} row={s} resources={resources} />}
                    <RowActions orgId={ctx.org.id} table="suppliers" id={s.id} name={s.name} archived={!!s.archived_at} canWrite={ctx.canWrite} canGovern={ctx.canGovern} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
