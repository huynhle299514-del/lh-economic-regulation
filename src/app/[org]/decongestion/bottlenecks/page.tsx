import type { Metadata } from "next";
import Link from "next/link";
import { Construction } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { CodeLink, EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { InlineAction } from "@/components/forms";
import { BasisBadge, Money } from "@/components/economic";
import { bottleneckArea, bottleneckStatus } from "@/lib/labels";
import { fmtDate, fmtNumber } from "@/lib/format";
import { DecongestionTabs } from "@/features/findings/tabs";
import { BottleneckDialog } from "@/features/regulation/forms";
import { bottleneckToFinding } from "@/features/regulation/actions";
import { RowActions } from "@/features/economic/row-actions";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Sổ đăng ký điểm nghẽn" };

export default async function BottlenecksPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ status?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase
    .from("bottlenecks")
    .select(
      "*, process:processes!bottlenecks_organization_id_process_id_fkey(id, name), department:departments!bottlenecks_organization_id_department_id_fkey(name), owner:employees!bottlenecks_organization_id_owner_employee_id_fkey(full_name), finding:findings!bottlenecks_organization_id_finding_id_fkey(id, code, status)",
    )
    .eq("organization_id", ctx.org.id)
    .is("archived_at", null)
    .order("status")
    .order("severity", { ascending: false });
  if (sp.status && sp.status in bottleneckStatus) q = q.eq("status", sp.status);
  const [{ data: rows, error }, opts, resources, { data: procs }] = await Promise.all([
    q,
    loadOptions(supabase, ctx.org.id),
    resourceOptions(supabase, ctx.org.id),
    supabase.from("processes").select("id, name").eq("organization_id", ctx.org.id).is("archived_at", null).order("name"),
  ]);
  if (error) throw error;
  const processes = (procs ?? []).map((p) => ({ value: p.id, label: p.name }));
  const dialogProps = { orgId: ctx.org.id, processes, departments: opts.departments, resources, employees: opts.employees };

  return (
    <>
      <PageHeader
        title="Khơi thông & Tối ưu"
        en="Decongestion & Optimization"
        description="Sổ đăng ký điểm nghẽn: nơi việc, hàng hoặc tiền bị ứ lại. Đưa điểm nghẽn vào chuỗi bằng chứng để phân tích, đề xuất và quyết định xử lý."
        actions={ctx.canWrite ? <BottleneckDialog {...dialogProps} /> : undefined}
      />
      <DecongestionTabs slug={slug} active="decongestion/bottlenecks" />
      <form className="mb-3 flex items-center gap-2" aria-label="Lọc điểm nghẽn">
        <Select name="status" defaultValue={sp.status ?? ""} className="w-auto max-w-60" aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {Object.entries(bottleneckStatus).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Button type="submit" variant="secondary" size="sm">Lọc</Button>
      </form>
      {!rows?.length ? (
        <EmptyState icon={Construction} title="Chưa có điểm nghẽn nào được đăng ký" description="Ví dụ: đơn chờ duyệt giá, xe chờ xuất kho, hồ sơ chờ một người duy nhất xử lý." />
      ) : (
        <Card>
          <Table>
            <THead><TR><TH>Mã</TH><TH>Điểm nghẽn</TH><TH>Loại</TH><TH className="text-right">Hàng chờ</TH><TH className="text-right">Chậm TB</TH><TH className="text-right">Tác động</TH><TH>Trạng thái</TH><TH>Chuỗi bằng chứng</TH><TH /></TR></THead>
            <TBody>
              {rows.map((b) => (
                <TR key={b.id}>
                  <TD className="font-mono text-xs">{b.code}</TD>
                  <TD className="min-w-56">
                    <p className="font-medium">{b.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {[b.process?.name, b.department?.name, b.owner?.full_name && `Phụ trách: ${b.owner.full_name}`].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">Đo {fmtDate(b.measured_at)} <BasisBadge basis={b.measurement_basis} /> · Mức {b.severity}/5</p>
                  </TD>
                  <TD className="text-xs">{bottleneckArea[b.area]?.vi}</TD>
                  <TD className="text-right tabular-nums">{b.queue_size != null ? fmtNumber(b.queue_size) : "—"}</TD>
                  <TD className="text-right tabular-nums">{b.avg_delay_days != null ? `${fmtNumber(b.avg_delay_days)} ngày` : "—"}</TD>
                  <TD className="text-right"><Money value={b.impact_amount} basis={b.impact_basis} /></TD>
                  <TD><StatusBadge map={bottleneckStatus} value={b.status} /></TD>
                  <TD>
                    {b.finding ? (
                      <CodeLink href={`/${slug}/findings/${b.finding.id}`} code={b.finding.code} />
                    ) : ctx.canWrite ? (
                      <InlineAction action={bottleneckToFinding} fields={{ organization_id: ctx.org.id, id: b.id }} title="Tạo phát hiện và bằng chứng từ điểm nghẽn này">
                        Đưa vào chuỗi
                      </InlineAction>
                    ) : <span className="text-xs text-muted-foreground">Chưa</span>}
                  </TD>
                  <TD className="whitespace-nowrap text-right">
                    {ctx.canWrite && <BottleneckDialog {...dialogProps} row={b} />}
                    <RowActions orgId={ctx.org.id} table="bottlenecks" id={b.id} name={b.title} archived={!!b.archived_at} canWrite={ctx.canWrite} canGovern={ctx.canGovern} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Điểm nghẽn mức 4–5 chưa vào chuỗi bằng chứng cũng hiện trong <Link className="underline" href={`/${slug}/decongestion/signals`}>Tín hiệu dữ liệu</Link> và trên Tổng quan.
      </p>
    </>
  );
}
