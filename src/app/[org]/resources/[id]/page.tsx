import type { Metadata } from "next";
import Link from "next/link";
import { LinkedBusinessData } from "@/features/economic/governance";
import { notFound } from "next/navigation";
import { ArrowLeft, Archive, ArchiveRestore, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions, pickResources } from "@/lib/options";
import { CodeLink, DetailRow, LevelDots, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { assertion, dependencyTypes, findingStatus, label, resourceStatus, verification } from "@/lib/labels";
import { fmtDateTime } from "@/lib/format";
import { DependencyDialog, ResourceFormDialog } from "@/features/resources/forms";
import { deleteResource, removeDependency, setResourceArchived } from "@/features/resources/actions";

export const metadata: Metadata = { title: "Chi tiết nguồn lực" };

export default async function ResourceDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("resources")
    .select(
      "*, owner:employees!resources_organization_id_owner_employee_id_fkey(id, full_name, title), department:departments(name), category_info:resource_categories(label_vi, label_en)",
    )
    .eq("organization_id", ctx.org.id)
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();

  const [opts, all, outDeps, inDeps, findings, evidence, risk] = await Promise.all([
    loadOptions(supabase, ctx.org.id),
    pickResources(supabase, ctx.org.id),
    supabase
      .from("resource_dependencies")
      .select("*, to:resources!resource_dependencies_organization_id_to_resource_id_fkey(id, code, name, status)")
      .eq("from_resource_id", id),
    supabase
      .from("resource_dependencies")
      .select("*, from:resources!resource_dependencies_organization_id_from_resource_id_fkey(id, code, name, status)")
      .eq("to_resource_id", id),
    supabase
      .from("finding_resources")
      .select("finding:findings(id, code, title, status, assertion_type, severity, kind)")
      .eq("resource_id", id),
    supabase
      .from("evidence_resources")
      .select("evidence:evidence(id, code, title, verification_status, collected_at)")
      .eq("resource_id", id),
    supabase.from("v_resource_risk").select("*").eq("id", id).maybeSingle(),
  ]);

  const fields = { organization_id: ctx.org.id, id: r.id };
  const archived = !!r.archived_at;

  return (
    <>
      <Link href={`/${slug}/resources`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="size-4" /> Danh sách nguồn lực
      </Link>
      <PageHeader
        title={r.name}
        en={r.code}
        description={r.description ?? undefined}
        actions={
          ctx.canWrite && (
            <>
              <ResourceFormDialog orgId={ctx.org.id} resource={r} categories={opts.categories} employees={opts.employees} departments={opts.departments} />
              <InlineAction action={setResourceArchived} fields={{ ...fields, archive: archived ? "0" : "1" }}>
                {archived ? <><ArchiveRestore /> Khôi phục</> : <><Archive /> Lưu trữ</>}
              </InlineAction>
              {ctx.canGovern && (
                <ConfirmAction
                  action={deleteResource}
                  fields={fields}
                  destructive
                  title={`Xóa ${r.code}?`}
                  description="Chỉ xóa được khi nguồn lực chưa liên kết với bằng chứng hoặc phát hiện. Nếu đã liên kết, hãy lưu trữ. Không thể hoàn tác."
                  confirmLabel="Xóa vĩnh viễn"
                  trigger={<Button variant="ghost" size="sm" className="text-destructive"><Trash2 /> Xóa</Button>}
                />
              )}
            </>
          )
        }
      />
      {archived && <p className="mb-4 rounded-md border bg-muted px-3 py-2 text-sm">Nguồn lực này đã được lưu trữ ngày {fmtDateTime(r.archived_at)}.</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Thông tin</CardTitle></CardHeader>
          <CardContent>
            <dl className="divide-y">
              <DetailRow label="Nhóm">{r.category_info?.label_vi} <span className="text-xs text-muted-foreground">({r.category_info?.label_en})</span></DetailRow>
              <DetailRow label="Trạng thái"><StatusBadge map={resourceStatus} value={r.status} showEn /></DetailRow>
              <DetailRow label="Người phụ trách">{r.owner ? `${r.owner.full_name}${r.owner.title ? " — " + r.owner.title : ""}` : <span className="text-amber-700">Chưa có người phụ trách</span>}</DetailRow>
              <DetailRow label="Phòng ban">{r.department?.name}</DetailRow>
              <DetailRow label="Quan trọng"><LevelDots value={r.importance_level} /> {r.importance_level}/5</DetailRow>
              <DetailRow label="Phụ thuộc"><LevelDots value={r.dependency_level} /> {r.dependency_level}/5</DetailRow>
              <DetailRow label="Khó thay thế"><LevelDots value={r.replacement_difficulty} /> {r.replacement_difficulty}/5</DetailRow>
              <DetailRow label="Điểm phơi nhiễm">
                {risk.data?.exposure_score ?? "—"}<span className="text-xs text-muted-foreground"> / 125 (quan trọng × phụ thuộc × khó thay thế)</span>
              </DetailRow>
              <DetailRow label="Vị trí">{r.location}</DetailRow>
              <DetailRow label="Ghi chú">{r.notes}</DetailRow>
              <DetailRow label="Cập nhật">{fmtDateTime(r.updated_at)}</DetailRow>
            </dl>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:col-span-2">
          <LinkedBusinessData slug={slug} orgId={ctx.org.id} resourceId={r.id} />
          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Bản đồ phụ thuộc</CardTitle>
                <CardDescription>Dependency mapping</CardDescription>
              </div>
              {ctx.canWrite && <DependencyDialog orgId={ctx.org.id} fromId={r.id} resources={all} />}
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <DepList
                title={`${r.name} phụ thuộc vào`}
                empty="Chưa ghi nhận."
                items={(outDeps.data ?? []).map((d) => ({ dep: d, other: d.to }))}
                slug={slug}
                orgId={ctx.org.id}
                canWrite={ctx.canWrite}
              />
              <DepList
                title={`Những gì phụ thuộc vào ${r.name}`}
                empty="Chưa có nguồn lực nào phụ thuộc vào đây."
                items={(inDeps.data ?? []).map((d) => ({ dep: d, other: d.from }))}
                slug={slug}
                orgId={ctx.org.id}
                canWrite={ctx.canWrite}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rủi ro & phát hiện liên quan</CardTitle>
              <CardDescription>Identified risks — các phát hiện có ảnh hưởng đến nguồn lực này</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {(findings.data ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Chưa có phát hiện. <Link className="text-primary hover:underline" href={`/${slug}/findings/new?resource=${r.id}`}>Ghi nhận rủi ro mới</Link>
                </p>
              )}
              {(findings.data ?? []).map(({ finding: f }) =>
                f ? (
                  <div key={f.id} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
                    <CodeLink href={`/${slug}/findings/${f.id}`} code={f.code} />
                    <span className="min-w-0 flex-1">{f.title}</span>
                    <StatusBadge map={assertion} value={f.assertion_type} />
                    <StatusBadge map={findingStatus} value={f.status} />
                    <Badge tone={f.severity >= 4 ? "red" : "neutral"}>Mức {f.severity}</Badge>
                  </div>
                ) : null,
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bằng chứng liên quan</CardTitle>
              <CardDescription>Supporting evidence</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {(evidence.data ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Chưa có bằng chứng. <Link className="text-primary hover:underline" href={`/${slug}/evidence/new?resource=${r.id}`}>Thêm bằng chứng</Link>
                </p>
              )}
              {(evidence.data ?? []).map(({ evidence: e }) =>
                e ? (
                  <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
                    <CodeLink href={`/${slug}/evidence/${e.id}`} code={e.code} />
                    <span className="min-w-0 flex-1">{e.title}</span>
                    <StatusBadge map={verification} value={e.verification_status} />
                  </div>
                ) : null,
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

type DepItem = {
  dep: { id: string; dependency_type: string; strength: number; is_single_point: boolean; description: string | null };
  other: { id: string; code: string; name: string; status: string } | null;
};

function DepList({ title, empty, items, slug, orgId, canWrite }: { title: string; empty: string; items: DepItem[]; slug: string; orgId: string; canWrite: boolean }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{title}</p>
      {items.length === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
      <ul className="grid gap-1.5">
        {items.map(({ dep, other }) =>
          other ? (
            <li key={dep.id} className="rounded-md border p-2 text-sm">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <span className="text-xs text-muted-foreground">{label(dependencyTypes, dep.dependency_type).vi} · mức {dep.strength}/5</span>
                  <Link href={`/${slug}/resources/${other.id}`} className="block font-medium hover:underline">
                    <span className="mr-1 font-mono text-xs text-muted-foreground">{other.code}</span>
                    {other.name}
                  </Link>
                  {dep.is_single_point && <Badge tone="red" className="mt-1">Điểm lỗi đơn</Badge>}
                  {dep.description && <p className="mt-1 text-xs text-muted-foreground">{dep.description}</p>}
                </div>
                {canWrite && (
                  <InlineAction action={removeDependency} fields={{ organization_id: orgId, id: dep.id }} variant="ghost" size="icon" title="Xóa phụ thuộc">
                    <X />
                  </InlineAction>
                )}
              </div>
            </li>
          ) : null,
        )}
      </ul>
    </div>
  );
}
