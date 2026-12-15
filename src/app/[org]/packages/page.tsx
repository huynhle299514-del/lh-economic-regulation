import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/economic";
import { projectStage } from "@/lib/labels";
import { requireConsultancy } from "@/features/consulting/data";
import { PackageDialog } from "@/features/consulting/forms";

export const metadata: Metadata = { title: "Gói dịch vụ" };

export default async function PackagesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  requireConsultancy(ctx);
  const supabase = await createClient();
  const [{ data: rows, error }, { data: projects }] = await Promise.all([
    supabase.from("service_packages").select("*").eq("organization_id", ctx.org.id).order("sort"),
    supabase.from("projects").select("service_package_id, status").eq("consultancy_org_id", ctx.org.id),
  ]);
  if (error) throw error;
  return (
    <>
      <PageHeader
        title="Gói dịch vụ"
        en="Service Packages"
        description="Năm gói dịch vụ của LH Services. Chủ sở hữu và Quản trị cấu hình tên, mô tả, thời lượng, giá cơ sở, quy trình kiểm toán và danh sách sản phẩm bàn giao mẫu. Thay đổi áp dụng cho dự án tạo sau."
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(rows ?? []).map((p) => {
          const templates = (p.deliverable_templates as { title: string; stage?: string }[]) ?? [];
          const ps = (projects ?? []).filter((x) => x.service_package_id === p.id);
          return (
            <Card key={p.id} role="group" aria-label={p.name} className={p.active ? undefined : "opacity-70"}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone="navy" className="mb-1 font-mono">{p.code}</Badge>
                    <CardTitle>{p.name}</CardTitle>
                    {p.name_en && <CardDescription>{p.name_en}</CardDescription>}
                  </div>
                  {ctx.isManager && <PackageDialog orgId={ctx.org.id} row={p} />}
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm">
                {p.description && <p className="text-muted-foreground">{p.description}</p>}
                <div className="flex flex-wrap gap-1.5">
                  <Badge>{p.default_duration_days} ngày</Badge>
                  {p.includes_audit && <Badge tone="blue">Kiểm toán 10 bước</Badge>}
                  {!p.active && <Badge tone="amber">Ngừng cung cấp</Badge>}
                  <Badge>{ps.filter((x) => x.status === "active" || x.status === "on_hold").length} dự án mở · {ps.length} tổng</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Giá cơ sở: {p.base_price == null ? "báo giá theo dự án" : <Money value={p.base_price} />}</p>
                <div>
                  <p className="mb-1 text-xs font-medium">Sản phẩm bàn giao mẫu</p>
                  <ol className="list-decimal pl-5 text-xs">
                    {templates.map((t, i) => <li key={i}>{t.title} <span className="text-muted-foreground">· {projectStage[t.stage ?? "diagnosis"]?.vi}</span></li>)}
                  </ol>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
