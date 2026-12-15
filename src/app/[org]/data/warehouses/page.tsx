import type { Metadata } from "next";
import { Warehouse } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { CodeLink, EmptyState } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Money } from "@/components/economic";
import { WarehouseDialog } from "@/features/economic/forms";
import { RowActions } from "@/features/economic/row-actions";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Kho" };

export default async function WarehousesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: rows }, { data: pos }, resources, opts] = await Promise.all([
    supabase
      .from("warehouses")
      .select("*, department:departments!warehouses_organization_id_department_id_fkey(name), resource:resources!warehouses_organization_id_resource_id_fkey(id, code)")
      .eq("organization_id", ctx.org.id)
      .order("archived_at", { nullsFirst: true })
      .order("name"),
    supabase.from("v_inventory_position").select("warehouse_id, value").eq("organization_id", ctx.org.id),
    resourceOptions(supabase, ctx.org.id),
    loadOptions(supabase, ctx.org.id),
  ]);
  const value = new Map<string, number>();
  for (const p of pos ?? []) value.set(p.warehouse_id!, (value.get(p.warehouse_id!) ?? 0) + Number(p.value));

  return (
    <>
      <div className="mb-3 flex justify-end">{ctx.canWrite && <WarehouseDialog orgId={ctx.org.id} resources={resources} departments={opts.departments} />}</div>
      {!rows?.length ? (
        <EmptyState icon={Warehouse} title="Chưa có kho" description="Thêm ít nhất một kho để ghi nhập, xuất và tồn kho." />
      ) : (
        <Card>
          <Table>
            <THead><TR><TH>Kho</TH><TH>Địa điểm</TH><TH>Bộ phận</TH><TH className="text-right">Giá trị tồn</TH><TH>Nguồn lực</TH><TH /></TR></THead>
            <TBody>
              {rows.map((w) => (
                <TR key={w.id} className={w.archived_at ? "opacity-60" : undefined}>
                  <TD className="font-medium">{w.name}{w.archived_at && <span className="ml-2 text-xs text-muted-foreground">(đã lưu trữ)</span>}</TD>
                  <TD className="text-xs">{w.location ?? "—"}</TD>
                  <TD className="text-xs">{w.department?.name ?? "—"}</TD>
                  <TD className="text-right"><Money value={value.get(w.id) ?? null} /></TD>
                  <TD>{w.resource ? <CodeLink href={`/${slug}/resources/${w.resource.id}`} code={w.resource.code} /> : <span className="text-xs text-muted-foreground">—</span>}</TD>
                  <TD className="whitespace-nowrap text-right">
                    {ctx.canWrite && <WarehouseDialog orgId={ctx.org.id} row={w} resources={resources} departments={opts.departments} />}
                    <RowActions orgId={ctx.org.id} table="warehouses" id={w.id} name={w.name} archived={!!w.archived_at} canWrite={ctx.canWrite} canGovern={ctx.canGovern} />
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
