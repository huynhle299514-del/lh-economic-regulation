import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Network } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { pickResources } from "@/lib/options";
import { EmptyState, PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { dependencyTypes, label } from "@/lib/labels";
import { DependencyGraph } from "@/features/resources/graph";
import { DependencyDialog } from "@/features/resources/forms";

export const metadata: Metadata = { title: "Bản đồ phụ thuộc" };

export default async function GraphPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: res }, { data: deps }, pick] = await Promise.all([
    supabase
      .from("resources")
      .select("id, code, name, category, importance_level, status, resource_categories(flow_stage)")
      .eq("organization_id", ctx.org.id)
      .is("archived_at", null)
      .order("code"),
    supabase.from("resource_dependencies").select("*").eq("organization_id", ctx.org.id),
    pickResources(supabase, ctx.org.id),
  ]);
  const resources = (res ?? []).map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    category: r.category,
    stage: r.resource_categories?.flow_stage ?? "operations",
    importance: r.importance_level,
    status: r.status,
  }));
  const ids = new Set(resources.map((r) => r.id));
  const edges = (deps ?? [])
    .filter((d) => ids.has(d.from_resource_id) && ids.has(d.to_resource_id))
    .map((d) => ({
      id: d.id,
      from: d.from_resource_id,
      to: d.to_resource_id,
      type: d.dependency_type,
      strength: d.strength,
      single: d.is_single_point,
      typeLabel: label(dependencyTypes, d.dependency_type).vi,
    }));
  const byId = new Map(resources.map((r) => [r.id, r]));

  return (
    <>
      <Link href={`/${slug}/resources`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="size-4" /> Danh sách nguồn lực
      </Link>
      <PageHeader
        title="Bản đồ phụ thuộc nguồn lực"
        en="Dependency Mapping"
        description="Mũi tên đi từ nguồn lực đến thứ nó phụ thuộc vào. Đường đỏ là điểm lỗi đơn. Bấm vào một nút để xem chi tiết."
        actions={ctx.canWrite && <DependencyDialog orgId={ctx.org.id} resources={pick} />}
      />
      {resources.length === 0 ? (
        <EmptyState icon={Network} title="Chưa có nguồn lực để vẽ bản đồ" description="Đăng ký nguồn lực trước, sau đó ghi nhận quan hệ phụ thuộc." />
      ) : (
        <>
          <div className="hidden md:block">
            <DependencyGraph slug={slug} resources={resources} edges={edges} />
          </div>
          <Card className="md:hidden">
            <CardContent className="grid gap-2 pt-4">
              <p className="text-xs text-muted-foreground">Trên màn hình nhỏ, bản đồ hiển thị dạng danh sách.</p>
              {edges.length === 0 && <p className="text-sm text-muted-foreground">Chưa có quan hệ phụ thuộc.</p>}
              {edges.map((e) => (
                <div key={e.id} className="rounded-md border p-2 text-sm">
                  <Link className="font-medium hover:underline" href={`/${slug}/resources/${e.from}`}>{byId.get(e.from)?.name}</Link>
                  <span className="block text-xs text-muted-foreground">{e.typeLabel} →</span>
                  <Link className="font-medium hover:underline" href={`/${slug}/resources/${e.to}`}>{byId.get(e.to)?.name}</Link>
                  {e.single && <Badge tone="red" className="ml-2">Điểm lỗi đơn</Badge>}
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}
