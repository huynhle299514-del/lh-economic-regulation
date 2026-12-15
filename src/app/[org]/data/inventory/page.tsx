import type { Metadata } from "next";
import { Boxes, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { EmptyState, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmAction } from "@/components/forms";
import { Money } from "@/components/economic";
import { movementReason } from "@/lib/labels";
import { fmtDate, fmtNumber } from "@/lib/format";
import { MovementDialog } from "@/features/economic/forms";
import { deleteRecord } from "@/features/economic/actions";
import { productOptions, warehouseOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Tồn kho" };

export default async function InventoryPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: pos }, { data: prods }, { data: whs }, { data: manual }, products, warehouses] = await Promise.all([
    supabase.from("v_inventory_position").select("*").eq("organization_id", ctx.org.id),
    supabase.from("products").select("id, code, sku, name, unit, reorder_point").eq("organization_id", ctx.org.id),
    supabase.from("warehouses").select("id, name").eq("organization_id", ctx.org.id),
    supabase
      .from("inventory_movements")
      .select("id, movement_date, quantity, unit_cost, value, reason, notes, product_id, warehouse_id")
      .eq("organization_id", ctx.org.id)
      .is("transaction_line_id", null)
      .order("movement_date", { ascending: false })
      .limit(50),
    productOptions(supabase, ctx.org.id),
    warehouseOptions(supabase, ctx.org.id),
  ]);
  const p = new Map((prods ?? []).map((x) => [x.id, x]));
  const w = new Map((whs ?? []).map((x) => [x.id, x.name]));
  const rows = (pos ?? []).filter((r) => Number(r.on_hand) !== 0).sort((a, b) => Number(b.value) - Number(a.value));
  const total = rows.reduce((s, r) => s + Number(r.value), 0);

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Tồn kho hiện tại</CardTitle>
            <CardDescription>
              Tính từ sổ kho: số dư đầu kỳ, nhập mua, xuất bán và điều chỉnh. Giá trị theo giá vốn bình quân gia quyền. Tổng: <b><Money value={rows.length ? total : null} /></b>
            </CardDescription>
          </div>
          {ctx.canWrite && products.length > 0 && warehouses.length > 0 && <MovementDialog orgId={ctx.org.id} products={products} warehouses={warehouses} />}
        </CardHeader>
        <CardContent className="px-0">
          {!rows.length ? (
            <div className="px-4">
              <EmptyState icon={Boxes} title="Chưa có tồn kho" description="Nhập số dư đầu kỳ hoặc ghi phiếu mua hàng để bắt đầu sổ kho." />
            </div>
          ) : (
            <Table>
              <THead><TR><TH>Sản phẩm</TH><TH>Kho</TH><TH className="text-right">Tồn</TH><TH className="text-right">Giá trị</TH><TH className="text-right">Giá vốn BQ</TH><TH>Nhập gần nhất</TH><TH>Xuất gần nhất</TH></TR></THead>
              <TBody>
                {rows.map((r) => {
                  const pr = p.get(r.product_id!);
                  const low = pr && Number(pr.reorder_point) > 0 && Number(r.on_hand) <= Number(pr.reorder_point);
                  return (
                    <TR key={`${r.product_id}-${r.warehouse_id}`}>
                      <TD className="min-w-48"><span className="font-mono text-xs text-muted-foreground">{pr?.sku ?? pr?.code}</span> {pr?.name}{low && <Badge tone="amber" className="ml-2">Dưới điểm đặt lại</Badge>}{Number(r.on_hand) < 0 && <Badge tone="red" className="ml-2">Âm kho</Badge>}</TD>
                      <TD className="text-xs">{w.get(r.warehouse_id!)}</TD>
                      <TD className="text-right tabular-nums">{fmtNumber(r.on_hand)} {pr?.unit}</TD>
                      <TD className="text-right"><Money value={r.value} /></TD>
                      <TD className="text-right"><Money value={Number(r.on_hand) > 0 ? Number(r.value) / Number(r.on_hand) : null} /></TD>
                      <TD className="text-xs">{fmtDate(r.last_in)}</TD>
                      <TD className="text-xs">{fmtDate(r.last_out)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Số dư đầu kỳ và điều chỉnh nhập tay</CardTitle>
          <CardDescription>50 dòng gần nhất. Nhập mua và xuất bán được ghi tự động từ chứng từ nên không hiện ở đây.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {!manual?.length ? (
            <p className="px-4 text-sm text-muted-foreground">Chưa có dòng nhập tay.</p>
          ) : (
            <Table>
              <THead><TR><TH>Ngày</TH><TH>Loại</TH><TH>Sản phẩm</TH><TH>Kho</TH><TH className="text-right">Số lượng</TH><TH className="text-right">Giá trị</TH><TH>Ghi chú</TH><TH /></TR></THead>
              <TBody>
                {manual.map((m) => (
                  <TR key={m.id}>
                    <TD className="text-xs">{fmtDate(m.movement_date)}</TD>
                    <TD><StatusBadge map={movementReason} value={m.reason} /></TD>
                    <TD>{p.get(m.product_id)?.name}</TD>
                    <TD className="text-xs">{w.get(m.warehouse_id)}</TD>
                    <TD className="text-right tabular-nums">{fmtNumber(m.quantity)}</TD>
                    <TD className="text-right"><Money value={m.value} /></TD>
                    <TD className="text-xs">{m.notes}</TD>
                    <TD className="text-right">
                      {ctx.canWrite && (
                        <ConfirmAction
                          action={deleteRecord}
                          fields={{ organization_id: ctx.org.id, table: "inventory_movements", id: m.id }}
                          title="Xóa dòng tồn kho này?"
                          confirmLabel="Xóa"
                          destructive
                          trigger={<Button variant="ghost" size="icon" aria-label="Xóa dòng tồn kho"><Trash2 /></Button>}
                        />
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
