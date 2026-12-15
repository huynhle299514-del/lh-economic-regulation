import type { Metadata } from "next";
import Link from "next/link";
import { Workflow } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { EmptyState, LevelDots, PageHeader } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { principles } from "@/lib/labels";
import { ProcessDialog } from "@/features/regulation/forms";
import { OrganizationTabs } from "@/features/regulation/org-tabs";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Quy trình & RACI" };

export default async function ProcessesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: procs }, { data: resp }, { data: steps }, { data: findings }, { data: recs }, opts, resources] = await Promise.all([
    supabase
      .from("processes")
      .select("*, department:departments!processes_organization_id_department_id_fkey(name), owner:employees!processes_organization_id_owner_employee_id_fkey(full_name)")
      .eq("organization_id", ctx.org.id)
      .is("archived_at", null)
      .order("criticality", { ascending: false })
      .order("name"),
    supabase.from("responsibilities").select("process_id, process_step_id, employee_id, raci_role, employee:employees!responsibilities_organization_id_employee_id_fkey(id, full_name, title)").eq("organization_id", ctx.org.id),
    supabase.from("process_steps").select("process_id").eq("organization_id", ctx.org.id),
    supabase.from("findings").select("responsible_employee_id").eq("organization_id", ctx.org.id).is("archived_at", null).not("status", "in", "(verified,closed)"),
    supabase.from("recommendations").select("responsible_employee_id, due_date, status").eq("organization_id", ctx.org.id).is("archived_at", null).in("status", ["proposed", "accepted", "in_progress"]),
    loadOptions(supabase, ctx.org.id),
    resourceOptions(supabase, ctx.org.id),
  ]);
  const p = principles[14];
  const stepCount = new Map<string, number>();
  for (const s of steps ?? []) stepCount.set(s.process_id, (stepCount.get(s.process_id) ?? 0) + 1);
  const hasA = new Set((resp ?? []).filter((r) => r.raci_role === "A" && !r.process_step_id).map((r) => r.process_id));

  // accountability load per person: roles held + open items assigned
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const people = new Map<string, { name: string; title: string | null; R: number; A: number; C: number; I: number; findings: number; recs: number; overdue: number; processes: Set<string> }>();
  const person = (id: string, name: string, title: string | null) => {
    if (!people.has(id)) people.set(id, { name, title, R: 0, A: 0, C: 0, I: 0, findings: 0, recs: 0, overdue: 0, processes: new Set() });
    return people.get(id)!;
  };
  for (const r of resp ?? []) {
    if (!r.employee) continue;
    const x = person(r.employee.id, r.employee.full_name, r.employee.title);
    x[r.raci_role as "R" | "A" | "C" | "I"] += 1;
    x.processes.add(r.process_id);
  }
  const empName = new Map(opts.employees.map((e) => [e.value, e.label]));
  for (const f of findings ?? []) if (f.responsible_employee_id && people.has(f.responsible_employee_id)) people.get(f.responsible_employee_id)!.findings += 1;
  for (const r of recs ?? []) {
    if (!r.responsible_employee_id) continue;
    const x = people.get(r.responsible_employee_id) ?? person(r.responsible_employee_id, empName.get(r.responsible_employee_id)?.split(" — ")[0] ?? "", null);
    x.recs += 1;
    if (r.due_date && r.due_date < today) x.overdue += 1;
  }
  const load = [...people.values()].sort((a, b) => b.A + b.R - (a.A + a.R));

  return (
    <>
      <PageHeader
        title="Tổ chức & Trách nhiệm"
        en="Organization & Accountability"
        description={<><span className="font-medium">Nguyên lý {p.code} · {p.han}.</span> {p.question}</>}
        actions={ctx.canWrite ? <ProcessDialog orgId={ctx.org.id} departments={opts.departments} employees={opts.employees} resources={resources} /> : undefined}
      />
      <OrganizationTabs slug={slug} />
      {!procs?.length ? (
        <EmptyState icon={Workflow} title="Chưa có quy trình" description="Mô tả các quy trình chính (bán hàng, mua hàng, thu hồi công nợ…), các bước và ai làm, ai chịu trách nhiệm cuối." />
      ) : (
        <div className="grid gap-4">
          <Card>
            <Table>
              <THead><TR><TH>Mã</TH><TH>Quy trình</TH><TH>Chủ quy trình</TH><TH>Quan trọng</TH><TH className="text-right">Số bước</TH><TH>Trách nhiệm cuối (A)</TH></TR></THead>
              <TBody>
                {procs.map((x) => (
                  <TR key={x.id}>
                    <TD className="font-mono text-xs">{x.code}</TD>
                    <TD className="min-w-56"><Link className="font-medium hover:underline" href={`/${slug}/organization/processes/${x.id}`}>{x.name}</Link><p className="text-xs text-muted-foreground">{x.department?.name}</p></TD>
                    <TD className="text-xs">{x.owner?.full_name ?? <span className="text-amber-700">Chưa có</span>}</TD>
                    <TD><LevelDots value={x.criticality} label="Quan trọng" /></TD>
                    <TD className="text-right tabular-nums">{stepCount.get(x.id) ?? 0}</TD>
                    <TD>{hasA.has(x.id) ? <Badge tone="green">Đã rõ</Badge> : <Badge tone="amber">Chưa có người A</Badge>}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Phân bổ trách nhiệm theo người</CardTitle>
              <CardDescription>
                Số vai trò trong quy trình và việc đang được giao. Một người giữ quá nhiều vai trò A/R là dấu hiệu phụ thuộc vào cá nhân, không phải để đánh giá nhân viên.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              {!load.length ? <p className="px-4 text-sm text-muted-foreground">Chưa gán vai trò nào.</p> : (
                <Table>
                  <THead><TR><TH>Nhân sự</TH><TH className="text-right">A</TH><TH className="text-right">R</TH><TH className="text-right">C</TH><TH className="text-right">I</TH><TH className="text-right">Quy trình</TH><TH className="text-right">Phát hiện đang mở</TH><TH className="text-right">Khuyến nghị đang làm</TH><TH className="text-right">Quá hạn</TH></TR></THead>
                  <TBody>
                    {load.map((x) => (
                      <TR key={x.name}>
                        <TD className="min-w-44">{x.name}{x.title && <span className="block text-xs text-muted-foreground">{x.title}</span>}{x.A + x.R >= 6 && <Badge tone="amber" className="mt-1">Tập trung trách nhiệm</Badge>}</TD>
                        <TD className="text-right tabular-nums">{x.A}</TD>
                        <TD className="text-right tabular-nums">{x.R}</TD>
                        <TD className="text-right tabular-nums">{x.C}</TD>
                        <TD className="text-right tabular-nums">{x.I}</TD>
                        <TD className="text-right tabular-nums">{x.processes.size}</TD>
                        <TD className="text-right tabular-nums">{x.findings}</TD>
                        <TD className="text-right tabular-nums">{x.recs}</TD>
                        <TD className={`text-right tabular-nums ${x.overdue ? "text-destructive" : ""}`}>{x.overdue}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
