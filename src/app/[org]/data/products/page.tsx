import type { Metadata } from "next";
import Link from "next/link";
import { Package } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { EmptyState } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Money } from "@/components/economic";
import { fmtNumber } from "@/lib/format";
import { ProductDialog } from "@/features/economic/forms";
import { RowActions } from "@/features/economic/row-actions";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Sản phẩm" };

export default async function ProductsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ archived?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase.from("products").select("*").eq("organization_id", ctx.org.id).order("name");
  q = sp.archived === "1" ? q.not("archived_at", "is", null) : q.is("archived_at", null);
  const [{ data: rows }, { data: pos }, resources] = await Promise.all([
    q,
    supabase.from("v_inventory_position").select("product_id, on_hand, value").eq("organization_id", ctx.org.id),
    resourceOptions(supabase, ctx.org.id),
  ]);
  const stock = new Map<string, { qty: number; value: number }>();
  for (const p of pos ?? []) {
    const s = stock.get(p.product_id!) ?? { qty: 0, value: 0 };
    stock.set(p.product_id!, { qty: s.qty + Number(p.on_hand), value: s.value + Number(p.value) });
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {rows?.length ?? 0} sản phẩm {sp.archived === "1" ? "đã lưu trữ" : "đang dùng"} ·{" "}
          <Link className="underline" href={`/${slug}/data/products${sp.archived === "1" ? "" : "?archived=1"}`}>
            {sp.archived === "1" ? "Xem đang dùng" : "Xem đã lưu trữ"}
          </Link>
        </p>
        {ctx.canWrite && <ProductDialog orgId={ctx.org.id} resources={resources} />}
      </div>
      {!rows?.length ? (
        <EmptyState icon={Package} title="Chưa có sản phẩm" description="Thêm các mặt hàng bạn mua và bán. Tồn kho, giá vốn và biên lợi nhuận được tính theo từng sản phẩm." />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Mã</TH><TH>Sản phẩm</TH><TH>Nhóm</TH><TH className="text-right">Tồn kho</TH><TH className="text-right">Giá trị tồn</TH>
                <TH className="text-right">Điểm đặt lại</TH><TH className="text-right">Giá vốn TK</TH><TH className="text-right">Giá niêm yết</TH><TH />
              </TR>
            </THead>
            <TBody>
              {rows.map((p) => {
                const s = stock.get(p.id);
                const low = Number(p.reorder_point) > 0 && (s?.qty ?? 0) <= Number(p.reorder_point);
                return (
                  <TR key={p.id}>
                    <TD className="font-mono text-xs">{p.sku ?? p.code}</TD>
                    <TD className="min-w-48 font-medium">
                      {p.name}
                      {low && <Badge tone="amber" className="ml-2">Sắp thiếu</Badge>}
                    </TD>
                    <TD className="text-xs">{p.category ?? "—"}</TD>
                    <TD className="text-right tabular-nums">{s ? `${fmtNumber(s.qty)} ${p.unit}` : <span className="text-muted-foreground">Chưa có</span>}</TD>
                    <TD className="text-right">{s ? <Money value={s.value} /> : "—"}</TD>
                    <TD className="text-right tabular-nums">{fmtNumber(p.reorder_point)}</TD>
                    <TD className="text-right"><Money value={p.standard_cost} /></TD>
                    <TD className="text-right"><Money value={p.list_price} /></TD>
                    <TD className="whitespace-nowrap text-right">
                      {ctx.canWrite && <ProductDialog orgId={ctx.org.id} row={p} resources={resources} />}
                      <RowActions orgId={ctx.org.id} table="products" id={p.id} name={p.name} archived={!!p.archived_at} canWrite={ctx.canWrite} canGovern={ctx.canGovern} />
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
