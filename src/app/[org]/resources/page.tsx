import type { Metadata } from "next";
import Link from "next/link";
import { Network, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { CodeLink, EmptyState, LevelDots, PageHeader, StatusBadge } from "@/components/common";
import { ConcentrationPanel } from "@/features/economic/governance";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { principles, resourceStatus } from "@/lib/labels";
import { ResourceFormDialog } from "@/features/resources/forms";

export const metadata: Metadata = { title: "Nguồn lực chiến lược" };

type SP = { q?: string; category?: string; status?: string; department?: string; archived?: string };

export default async function ResourcesPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<SP> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const opts = await loadOptions(supabase, ctx.org.id);

  let q = supabase
    .from("resources")
    .select("*, owner:employees!resources_organization_id_owner_employee_id_fkey(full_name), department:departments(name)")
    .eq("organization_id", ctx.org.id)
    .order("importance_level", { ascending: false })
    .order("code");
  q = sp.archived === "1" ? q.not("archived_at", "is", null) : q.is("archived_at", null);
  if (sp.category) q = q.eq("category", sp.category);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.department) q = q.eq("department_id", sp.department);
  if (sp.q) q = q.ilike("name", `%${sp.q.replace(/[%_]/g, "")}%`);
  const [{ data: resources, error }, { data: risk }] = await Promise.all([
    q,
    supabase.from("v_resource_risk").select("*").eq("organization_id", ctx.org.id),
  ]);
  if (error) throw error;
  const riskMap = new Map((risk ?? []).map((r) => [r.id, r]));
  const filtered = Object.values(sp).some(Boolean);
  const p = principles[13];

  return (
    <>
      <PageHeader
        title="Nguồn lực chiến lược"
        en="Strategic Resource Governance"
        description={
          <>
            <span className="font-medium">Nguyên lý {p.code} · {p.han}.</span> {p.question}
          </>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/${slug}/resources/graph`}>
                <Network /> Bản đồ phụ thuộc
              </Link>
            </Button>
            {ctx.canWrite && (
              <ResourceFormDialog orgId={ctx.org.id} categories={opts.categories} employees={opts.employees} departments={opts.departments} />
            )}
          </>
        }
      />

      <ConcentrationPanel slug={slug} orgId={ctx.org.id} demo={ctx.org.is_demo} />

      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_repeat(3,minmax(0,12rem))_auto_auto]" role="search">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input name="q" placeholder="Tìm theo tên…" defaultValue={sp.q} className="pl-8" aria-label="Tìm nguồn lực" />
        </div>
        <Select name="category" defaultValue={sp.category ?? ""} aria-label="Nhóm">
          <option value="">Tất cả nhóm</option>
          {opts.categories.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </Select>
        <Select name="status" defaultValue={sp.status ?? ""} aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {Object.entries(resourceStatus).map(([k, v]) => (
            <option key={k} value={k}>{v.vi}</option>
          ))}
        </Select>
        <Select name="department" defaultValue={sp.department ?? ""} aria-label="Phòng ban">
          <option value="">Mọi phòng ban</option>
          {opts.departments.map((d) => (
            <option key={d.value} value={d.value}>{d.label}</option>
          ))}
        </Select>
        <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <input type="checkbox" name="archived" value="1" defaultChecked={sp.archived === "1"} /> Đã lưu trữ
        </label>
        <Button type="submit" variant="secondary">Lọc</Button>
      </form>

      {!resources?.length ? (
        <EmptyState
          icon={Network}
          title={filtered ? "Không có nguồn lực phù hợp bộ lọc" : "Chưa có nguồn lực nào"}
          description={
            filtered
              ? "Thử bỏ bớt điều kiện lọc."
              : "Bắt đầu bằng 5–10 nguồn lực mà nếu mất đi, doanh nghiệp sẽ gặp khó khăn: nhà cung cấp chính, khách hàng lớn, người nắm việc quan trọng, file dữ liệu cốt lõi…"
          }
          action={
            !filtered && ctx.canWrite ? (
              <ResourceFormDialog orgId={ctx.org.id} categories={opts.categories} employees={opts.employees} departments={opts.departments} />
            ) : filtered ? (
              <Button variant="outline" asChild><Link href={`/${slug}/resources`}>Xóa bộ lọc</Link></Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Mã</TH>
                <TH>Nguồn lực</TH>
                <TH>Nhóm</TH>
                <TH>Trạng thái</TH>
                <TH>Quan trọng</TH>
                <TH>Phụ thuộc</TH>
                <TH>Khó thay thế</TH>
                <TH>Phụ trách</TH>
                <TH className="text-right">Rủi ro mở</TH>
              </TR>
            </THead>
            <TBody>
              {resources.map((r) => {
                const rk = riskMap.get(r.id);
                return (
                  <TR key={r.id}>
                    <TD><CodeLink href={`/${slug}/resources/${r.id}`} code={r.code} /></TD>
                    <TD className="min-w-56">
                      <Link href={`/${slug}/resources/${r.id}`} className="font-medium hover:underline">{r.name}</Link>
                      {!!rk?.single_point_dependents && (
                        <Badge tone="red" className="ml-2">Điểm lỗi đơn</Badge>
                      )}
                      <p className="text-xs text-muted-foreground">{r.department?.name ?? ""}</p>
                    </TD>
                    <TD className="text-xs">{opts.categoryMap[r.category]?.label_vi ?? r.category}</TD>
                    <TD><StatusBadge map={resourceStatus} value={r.status} /></TD>
                    <TD><LevelDots value={r.importance_level} label="Quan trọng" /></TD>
                    <TD><LevelDots value={r.dependency_level} label="Phụ thuộc" /></TD>
                    <TD><LevelDots value={r.replacement_difficulty} label="Khó thay thế" /></TD>
                    <TD className="text-xs">{r.owner?.full_name ?? <span className="text-amber-700">Chưa có</span>}</TD>
                    <TD className="text-right">{rk?.open_findings ? <Badge tone="amber">{rk.open_findings}</Badge> : <span className="text-muted-foreground">0</span>}</TD>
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
