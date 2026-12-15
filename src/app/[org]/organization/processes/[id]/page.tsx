import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { CodeLink, DetailRow, LevelDots, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { bottleneckStatus, raci } from "@/lib/labels";
import { fmtNumber } from "@/lib/format";
import { ProcessDialog, RaciDialog, StepDialog } from "@/features/regulation/forms";
import { deleteStep, removeResponsibility } from "@/features/regulation/actions";
import { OrganizationTabs } from "@/features/regulation/org-tabs";
import { RowActions } from "@/features/economic/row-actions";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Quy trình" };

export default async function ProcessDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: proc } = await supabase
    .from("processes")
    .select("*, department:departments!processes_organization_id_department_id_fkey(name), owner:employees!processes_organization_id_owner_employee_id_fkey(full_name), resource:resources!processes_organization_id_resource_id_fkey(id, code, name)")
    .eq("organization_id", ctx.org.id)
    .eq("id", id)
    .maybeSingle();
  if (!proc) notFound();
  const [{ data: steps }, { data: resp }, { data: blocks }, { data: kpis }, opts, resources] = await Promise.all([
    supabase.from("process_steps").select("*, department:departments!process_steps_organization_id_department_id_fkey(name)").eq("process_id", id).order("seq"),
    supabase.from("responsibilities").select("id, process_step_id, raci_role, employee:employees!responsibilities_organization_id_employee_id_fkey(id, full_name)").eq("process_id", id),
    supabase.from("bottlenecks").select("id, code, title, status, avg_delay_days").eq("process_id", id).is("archived_at", null),
    supabase.from("kpis").select("id, code, name, target, unit").eq("process_id", id).is("archived_at", null),
    loadOptions(supabase, ctx.org.id),
    resourceOptions(supabase, ctx.org.id),
  ]);
  // RACI matrix: rows = scope (whole process + steps), columns = people
  const people = [...new Map((resp ?? []).filter((r) => r.employee).map((r) => [r.employee!.id, r.employee!.full_name])).entries()];
  const cell = (stepId: string | null, empId: string) =>
    (resp ?? []).filter((r) => (r.process_step_id ?? null) === stepId && r.employee?.id === empId);
  const scopes = [{ id: null as string | null, label: "Toàn bộ quy trình" }, ...(steps ?? []).map((s) => ({ id: s.id as string | null, label: `${s.seq}. ${s.name}` }))];
  const stepOpts = (steps ?? []).map((s) => ({ value: s.id, label: `Bước ${s.seq}: ${s.name}` }));
  const totalSla = (steps ?? []).reduce((a, s) => a + Number(s.sla_days ?? 0), 0);

  return (
    <>
      <PageHeader
        title={proc.name}
        en={proc.code}
        description={proc.description ?? undefined}
        actions={
          ctx.canWrite ? (
            <>
              <ProcessDialog orgId={ctx.org.id} row={proc} departments={opts.departments} employees={opts.employees} resources={resources} />
              <RowActions orgId={ctx.org.id} table="processes" id={proc.id} name={proc.name} archived={!!proc.archived_at} canWrite={ctx.canWrite} canGovern={ctx.canGovern} />
            </>
          ) : undefined
        }
      />
      <OrganizationTabs slug={slug} />
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-2">
            <div><CardTitle>Các bước</CardTitle><CardDescription>Tổng thời hạn các bước: {fmtNumber(totalSla)} ngày{proc.target_cycle_days != null && ` · mục tiêu ${fmtNumber(proc.target_cycle_days)} ngày`}</CardDescription></div>
            {ctx.canWrite && <StepDialog orgId={ctx.org.id} processId={id} nextSeq={(steps?.at(-1)?.seq ?? 0) + 1} departments={opts.departments} />}
          </CardHeader>
          <CardContent className="px-0">
            {!steps?.length ? <p className="px-4 text-sm text-muted-foreground">Chưa có bước nào.</p> : (
              <Table>
                <THead><TR><TH>#</TH><TH>Bước</TH><TH>Đầu ra</TH><TH>Bộ phận</TH><TH className="text-right">Thời hạn</TH><TH /></TR></THead>
                <TBody>
                  {steps.map((s) => (
                    <TR key={s.id}>
                      <TD className="tabular-nums">{s.seq}</TD>
                      <TD className="font-medium">{s.name}</TD>
                      <TD className="text-xs">{s.expected_output ?? "—"}</TD>
                      <TD className="text-xs">{s.department?.name ?? "—"}</TD>
                      <TD className="text-right tabular-nums">{s.sla_days != null ? `${fmtNumber(s.sla_days)} ngày` : "—"}</TD>
                      <TD className="whitespace-nowrap text-right">
                        {ctx.canWrite && (
                          <>
                            <StepDialog orgId={ctx.org.id} processId={id} row={s} nextSeq={s.seq} departments={opts.departments} />
                            <ConfirmAction action={deleteStep} fields={{ organization_id: ctx.org.id, id: s.id }} title={`Xóa bước "${s.name}"?`} description="Vai trò RACI của bước này cũng bị xóa." confirmLabel="Xóa" destructive
                              trigger={<Button variant="ghost" size="icon" aria-label={`Xóa bước ${s.name}`}><Trash2 /></Button>} />
                          </>
                        )}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Thông tin</CardTitle></CardHeader>
          <CardContent>
            <dl>
              <DetailRow label="Bộ phận">{proc.department?.name}</DetailRow>
              <DetailRow label="Chủ quy trình">{proc.owner?.full_name ?? <span className="text-amber-700">Chưa có</span>}</DetailRow>
              <DetailRow label="Quan trọng"><LevelDots value={proc.criticality} /></DetailRow>
              <DetailRow label="Nguồn lực">{proc.resource ? <Link className="hover:underline" href={`/${slug}/resources/${proc.resource.id}`}>{proc.resource.name}</Link> : null}</DetailRow>
              <DetailRow label="Điểm nghẽn">
                {blocks?.length ? blocks.map((b) => <p key={b.id}><span className="font-mono text-xs">{b.code}</span> {b.title} <StatusBadge map={bottleneckStatus} value={b.status} /></p>) : "Không có"}
              </DetailRow>
              <DetailRow label="Chỉ số">
                {kpis?.length ? kpis.map((k) => <p key={k.id}><CodeLink href={`/${slug}/organization/kpis#${k.id}`} code={k.code} /> {k.name}</p>) : "Chưa có"}
              </DetailRow>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Ma trận RACI</CardTitle>
            <CardDescription>
              {Object.entries(raci).map(([k, v]) => `${k} = ${v.vi}`).join(" · ")}. Mỗi phạm vi chỉ có một người A.
            </CardDescription>
          </div>
          {ctx.canWrite && <RaciDialog orgId={ctx.org.id} processId={id} steps={stepOpts} employees={opts.employees} />}
        </CardHeader>
        <CardContent className="px-0">
          {!people.length ? <p className="px-4 text-sm text-muted-foreground">Chưa gán trách nhiệm.</p> : (
            <Table aria-label="Ma trận RACI">
              <THead>
                <TR><TH>Phạm vi</TH>{people.map(([pid, name]) => <TH key={pid} className="text-center">{name}</TH>)}</TR>
              </THead>
              <TBody>
                {scopes.map((sc) => {
                  const hasA = (resp ?? []).some((r) => (r.process_step_id ?? null) === sc.id && r.raci_role === "A");
                  return (
                    <TR key={sc.id ?? "all"}>
                      <TD className="min-w-48 text-sm">{sc.label}{!hasA && <Badge tone="amber" className="ml-2">Thiếu A</Badge>}</TD>
                      {people.map(([pid, name]) => (
                        <TD key={pid} className="text-center">
                          <span className="inline-flex flex-wrap justify-center gap-1">
                            {cell(sc.id, pid).map((r) => (
                              <span key={r.id} className="inline-flex items-center">
                                <Badge tone={raci[r.raci_role].tone} title={raci[r.raci_role].vi}>{r.raci_role}</Badge>
                                {ctx.canWrite && (
                                  <InlineAction action={removeResponsibility} fields={{ organization_id: ctx.org.id, id: r.id }} variant="ghost" size="icon" title={`Bỏ ${r.raci_role} của ${name}`}>
                                    <X className="size-3" />
                                  </InlineAction>
                                )}
                              </span>
                            ))}
                          </span>
                        </TD>
                      ))}
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
