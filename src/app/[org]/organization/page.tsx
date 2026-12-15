import type { Metadata } from "next";
import Link from "next/link";
import { Building, Star, Trash2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { employmentStatus, principles } from "@/lib/labels";
import { DepartmentDialog, EmployeeDialog } from "@/features/organization/forms";
import { deleteDepartment, deleteEmployee, registerEmployeeAsResource } from "@/features/organization/actions";
import { OrganizationTabs } from "@/features/regulation/org-tabs";

export const metadata: Metadata = { title: "Tổ chức & Trách nhiệm" };

export default async function OrganizationPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [opts, { data: depts }, { data: emps }, { data: resCounts }] = await Promise.all([
    loadOptions(supabase, ctx.org.id),
    supabase
      .from("departments")
      .select("*, head:employees!departments_organization_id_head_employee_id_fkey(full_name)")
      .eq("organization_id", ctx.org.id)
      .is("archived_at", null)
      .order("name"),
    supabase
      .from("employees")
      .select("*, department:departments!employees_organization_id_department_id_fkey(name)")
      .eq("organization_id", ctx.org.id)
      .is("archived_at", null)
      .order("full_name"),
    supabase.from("resources").select("department_id, owner_employee_id").eq("organization_id", ctx.org.id).is("archived_at", null),
  ]);
  const byDept = new Map<string, number>();
  const byOwner = new Map<string, number>();
  for (const r of resCounts ?? []) {
    if (r.department_id) byDept.set(r.department_id, (byDept.get(r.department_id) ?? 0) + 1);
    if (r.owner_employee_id) byOwner.set(r.owner_employee_id, (byOwner.get(r.owner_employee_id) ?? 0) + 1);
  }
  const deptName = new Map((depts ?? []).map((d) => [d.id, d.name]));
  const empCount = new Map<string, number>();
  for (const e of emps ?? []) if (e.department_id) empCount.set(e.department_id, (empCount.get(e.department_id) ?? 0) + 1);
  const p = principles[14];

  return (
    <>
      <PageHeader
        title="Tổ chức & Trách nhiệm"
        en="Organization & Accountability"
        description={
          <>
            <span className="font-medium">Nguyên lý {p.code} · {p.han}.</span> {p.question} Ai phụ trách nguồn lực nào, ai chịu trách nhiệm
            quy trình nào, và quy trình có đạt chỉ số không. Hệ thống đo kết quả quy trình, không theo dõi cá nhân.
          </>
        }
      />

      <OrganizationTabs slug={slug} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Phòng ban</CardTitle>
              <CardDescription>Department Registry · {depts?.length ?? 0} phòng ban</CardDescription>
            </div>
            {ctx.canWrite && <DepartmentDialog orgId={ctx.org.id} departments={opts.departments} employees={opts.employees} />}
          </CardHeader>
          <CardContent className="px-0">
            {!depts?.length ? (
              <div className="px-4">
                <EmptyState icon={Building} title="Chưa có phòng ban" description="Thêm các phòng ban để gán trách nhiệm cho nguồn lực và phát hiện." />
              </div>
            ) : (
              <Table>
                <THead>
                  <TR><TH>Phòng ban</TH><TH>Trưởng phòng</TH><TH className="text-right">Nhân sự</TH><TH className="text-right">Nguồn lực</TH><TH /></TR>
                </THead>
                <TBody>
                  {depts.map((d) => (
                    <TR key={d.id}>
                      <TD>
                        <span className="font-medium">{d.name}</span>
                        {d.code && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{d.code}</span>}
                        {d.parent_department_id && <p className="text-xs text-muted-foreground">thuộc {deptName.get(d.parent_department_id)}</p>}
                      </TD>
                      <TD className="text-sm">{d.head?.full_name ?? <span className="text-muted-foreground">—</span>}</TD>
                      <TD className="text-right">{empCount.get(d.id) ?? 0}</TD>
                      <TD className="text-right">
                        <Link className="text-primary hover:underline" href={`/${slug}/resources?department=${d.id}`}>{byDept.get(d.id) ?? 0}</Link>
                      </TD>
                      <TD className="whitespace-nowrap text-right">
                        {ctx.canWrite && <DepartmentDialog orgId={ctx.org.id} dept={d} departments={opts.departments} employees={opts.employees} />}
                        {ctx.canGovern && (
                          <ConfirmAction
                            action={deleteDepartment}
                            fields={{ organization_id: ctx.org.id, id: d.id }}
                            destructive
                            title={`Xóa phòng ban "${d.name}"?`}
                            description="Nhân sự, nguồn lực và phát hiện thuộc phòng ban này sẽ được giữ lại nhưng không còn gắn phòng ban."
                            confirmLabel="Xóa"
                            trigger={<Button variant="ghost" size="icon" aria-label={`Xóa ${d.name}`}><Trash2 /></Button>}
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

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Nhân sự</CardTitle>
              <CardDescription>Responsibility · {emps?.length ?? 0} người</CardDescription>
            </div>
            {ctx.canWrite && <EmployeeDialog orgId={ctx.org.id} departments={opts.departments} />}
          </CardHeader>
          <CardContent className="px-0">
            {!emps?.length ? (
              <div className="px-4">
                <EmptyState icon={Users} title="Chưa có nhân sự" description="Thêm những người chịu trách nhiệm cho nguồn lực, phát hiện và khuyến nghị." />
              </div>
            ) : (
              <Table>
                <THead>
                  <TR><TH>Họ tên</TH><TH>Phòng ban</TH><TH>Tình trạng</TH><TH className="text-right">Phụ trách</TH><TH /></TR>
                </THead>
                <TBody>
                  {emps.map((e) => (
                    <TR key={e.id}>
                      <TD>
                        <span className="font-medium">{e.full_name}</span>
                        {e.resource_id && (
                          <Link href={`/${slug}/resources/${e.resource_id}`}>
                            <Badge tone="violet" className="ml-1.5"><Star className="size-3" /> Chủ chốt</Badge>
                          </Link>
                        )}
                        <p className="text-xs text-muted-foreground">{e.title}</p>
                      </TD>
                      <TD className="text-sm">{e.department?.name ?? "—"}</TD>
                      <TD><StatusBadge map={employmentStatus} value={e.employment_status} /></TD>
                      <TD className="text-right">
                        <span title="Số nguồn lực người này phụ trách">{byOwner.get(e.id) ?? 0}</span>
                      </TD>
                      <TD className="whitespace-nowrap text-right">
                        {ctx.canWrite && !e.resource_id && (
                          <InlineAction
                            action={registerEmployeeAsResource}
                            fields={{ organization_id: ctx.org.id, id: e.id }}
                            variant="ghost"
                            size="sm"
                            title="Đăng ký là nhân sự chủ chốt (nguồn lực chiến lược)"
                          >
                            <Star /> <span className="hidden sm:inline">Chủ chốt</span>
                          </InlineAction>
                        )}
                        {ctx.canWrite && <EmployeeDialog orgId={ctx.org.id} emp={e} departments={opts.departments} />}
                        {ctx.canGovern && (
                          <ConfirmAction
                            action={deleteEmployee}
                            fields={{ organization_id: ctx.org.id, id: e.id }}
                            destructive
                            title={`Xóa ${e.full_name}?`}
                            description="Các nguồn lực, phát hiện và khuyến nghị người này phụ trách sẽ trở thành chưa có người phụ trách. Nên đổi tình trạng thành 'Đã nghỉ việc' nếu muốn giữ lịch sử."
                            confirmLabel="Xóa"
                            trigger={<Button variant="ghost" size="icon" aria-label={`Xóa ${e.full_name}`}><Trash2 /></Button>}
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
    </>
  );
}
