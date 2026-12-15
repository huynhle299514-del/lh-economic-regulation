import type { Metadata } from "next";
import { Gauge, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { EmptyState, PageHeader } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmAction } from "@/components/forms";
import { BasisBadge } from "@/components/economic";
import { kpiDirection, kpiFrequency } from "@/lib/labels";
import { fmtDate, fmtNumber } from "@/lib/format";
import { KpiDialog, KpiValueDialog } from "@/features/regulation/forms";
import { deleteKpiValue } from "@/features/regulation/actions";
import { OrganizationTabs } from "@/features/regulation/org-tabs";
import { RowActions } from "@/features/economic/row-actions";
import { evidenceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Chỉ số KPI" };

function onTarget(direction: string, value: number, target: number | null) {
  if (target === null) return null;
  return direction === "lower_better" ? value <= target : value >= target;
}

export default async function KpisPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: kpis }, { data: values }, { data: procs }, opts, evidence] = await Promise.all([
    supabase
      .from("kpis")
      .select("*, owner:employees!kpis_organization_id_owner_employee_id_fkey(full_name), process:processes!kpis_organization_id_process_id_fkey(name)")
      .eq("organization_id", ctx.org.id)
      .is("archived_at", null)
      .order("code"),
    supabase.from("kpi_values").select("*").eq("organization_id", ctx.org.id).order("period_start", { ascending: false }),
    supabase.from("processes").select("id, name").eq("organization_id", ctx.org.id).is("archived_at", null).order("name"),
    loadOptions(supabase, ctx.org.id),
    evidenceOptions(supabase, ctx.org.id),
  ]);
  const processes = (procs ?? []).map((p) => ({ value: p.id, label: p.name }));
  const byKpi = new Map<string, NonNullable<typeof values>>();
  for (const v of values ?? []) byKpi.set(v.kpi_id, [...(byKpi.get(v.kpi_id) ?? []), v]);

  return (
    <>
      <PageHeader
        title="Tổ chức & Trách nhiệm"
        en="Organization & Accountability"
        description="Chỉ số đo kết quả của quy trình theo kỳ. Mỗi giá trị ghi rõ là số thực tế hay ước tính, và có thể gắn nguồn bằng chứng."
        actions={ctx.canWrite ? <KpiDialog orgId={ctx.org.id} employees={opts.employees} departments={opts.departments} processes={processes} /> : undefined}
      />
      <OrganizationTabs slug={slug} />
      {!kpis?.length ? (
        <EmptyState icon={Gauge} title="Chưa có chỉ số" description="Ví dụ: số ngày thu tiền, tỷ lệ giao hàng đúng hẹn, thời gian duyệt chiết khấu." />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {kpis.map((k) => {
            const vals = byKpi.get(k.id) ?? [];
            const last = vals[0];
            const ok = last ? onTarget(k.direction, Number(last.value), k.target === null ? null : Number(k.target)) : null;
            return (
              <Card key={k.id} id={k.id}>
                <CardHeader className="flex-row items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle><span className="font-mono text-xs text-muted-foreground">{k.code}</span> {k.name}</CardTitle>
                    <CardDescription>
                      {kpiDirection[k.direction]?.vi} · {kpiFrequency[k.frequency]?.vi}
                      {k.target !== null && <> · Mục tiêu <b>{fmtNumber(k.target)} {k.unit}</b></>}
                      {k.owner && <> · {k.owner.full_name}</>}
                      {k.process && <> · {k.process.name}</>}
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 items-center">
                    {ctx.canWrite && <KpiValueDialog orgId={ctx.org.id} kpi={{ id: k.id, name: k.name, unit: k.unit }} evidence={evidence} />}
                    {ctx.canWrite && <KpiDialog orgId={ctx.org.id} row={k} employees={opts.employees} departments={opts.departments} processes={processes} />}
                    <RowActions orgId={ctx.org.id} table="kpis" id={k.id} name={k.name} archived={false} canWrite={ctx.canWrite} canGovern={ctx.canGovern} />
                  </div>
                </CardHeader>
                <CardContent className="px-0">
                  <div className="flex items-baseline gap-2 px-4 pb-2">
                    {last ? (
                      <>
                        <span className="text-2xl font-semibold tabular-nums">{fmtNumber(last.value)} {k.unit}</span>
                        <BasisBadge basis={last.basis} />
                        {ok !== null && <Badge tone={ok ? "green" : "red"}>{ok ? "Đạt" : "Chưa đạt"}</Badge>}
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground">Chưa có giá trị</span>
                    )}
                  </div>
                  {vals.length > 0 && (
                    <Table>
                      <THead><TR><TH>Kỳ</TH><TH className="text-right">Giá trị</TH><TH>Tính chất</TH><TH>Ghi chú</TH><TH /></TR></THead>
                      <TBody>
                        {vals.slice(0, 6).map((v) => (
                          <TR key={v.id}>
                            <TD className="whitespace-nowrap text-xs">{fmtDate(v.period_start)} – {fmtDate(v.period_end)}</TD>
                            <TD className={`text-right tabular-nums ${v.basis !== "actual" ? "italic text-amber-800" : ""}`}>{v.basis !== "actual" && "~"}{fmtNumber(v.value)}</TD>
                            <TD><BasisBadge basis={v.basis} /></TD>
                            <TD className="text-xs">{v.notes}</TD>
                            <TD className="text-right">
                              {ctx.canWrite && (
                                <ConfirmAction action={deleteKpiValue} fields={{ organization_id: ctx.org.id, id: v.id }} title="Xóa giá trị này?" confirmLabel="Xóa" destructive
                                  trigger={<Button variant="ghost" size="icon" aria-label="Xóa giá trị"><Trash2 /></Button>} />
                              )}
                            </TD>
                          </TR>
                        ))}
                      </TBody>
                    </Table>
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
